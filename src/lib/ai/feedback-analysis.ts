export type FeedbackAnalysis = {
  summary: string;
  type: "bug" | "feature_request" | "question" | "other";
  priority: "low" | "medium" | "high" | "urgent";
  sentiment: "positive" | "neutral" | "slightly_negative" | "negative";
  impact: "low" | "medium" | "high";
  tags: string[];
  suggestion: string;
};

export type DuplicateCandidate = {
  candidateId: string;
  confidence: number;
  reason: string;
};

export type FeedbackGroupSummary = {
  title: string;
  description: string;
  tags: string[];
};

type FeedbackReference = { id: string; title: string; description: string };

function extractJson(content: string) {
  const cleaned = content.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  return JSON.parse(start >= 0 && end >= start ? cleaned.slice(start, end + 1) : cleaned);
}

function normalize(value: unknown): FeedbackAnalysis {
  const data = (value ?? {}) as Partial<FeedbackAnalysis>;
  const types = ["bug", "feature_request", "question", "other"] as const;
  const priorities = ["low", "medium", "high", "urgent"] as const;
  const sentiments = ["positive", "neutral", "slightly_negative", "negative"] as const;
  const impacts = ["low", "medium", "high"] as const;
  return {
    summary: typeof data.summary === "string" ? data.summary.slice(0, 500) : "暂时无法生成摘要",
    type: types.includes(data.type as never) ? data.type as FeedbackAnalysis["type"] : "other",
    priority: priorities.includes(data.priority as never) ? data.priority as FeedbackAnalysis["priority"] : "medium",
    sentiment: sentiments.includes(data.sentiment as never) ? data.sentiment as FeedbackAnalysis["sentiment"] : "neutral",
    impact: impacts.includes(data.impact as never) ? data.impact as FeedbackAnalysis["impact"] : "medium",
    tags: Array.isArray(data.tags) ? data.tags.filter((tag): tag is string => typeof tag === "string").slice(0, 6) : [],
    suggestion: typeof data.suggestion === "string" ? data.suggestion.slice(0, 800) : "建议由团队成员进一步确认。",
  };
}

async function requestJson(system: string, user: string) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  const baseUrl = (process.env.OPENAI_API_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
    }),
  });
  if (!response.ok) throw new Error(`AI request failed: ${response.status}`);
  const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) throw new Error("AI returned empty content");
  return extractJson(content);
}

export async function analyzeFeedback(input: { title: string; description: string; type?: string }) {
  const value = await requestJson(
    "你是 SaaS 产品反馈分析助手。只输出 JSON，不要输出 Markdown。",
    `请分析下面这条客户反馈，输出符合指定枚举值的 JSON：
标题：${input.title}
描述：${input.description}
用户选择的类型：${input.type || "other"}

JSON 字段：summary（中文摘要）、type（bug/feature_request/question/other）、priority（low/medium/high/urgent）、sentiment（positive/neutral/slightly_negative/negative）、impact（low/medium/high）、tags（最多 6 个中文标签数组）、suggestion（给产品团队的处理建议）。`,
  );
  return value ? normalize(value) : null;
}

export async function findDuplicateCandidate(input: { title: string; description: string }, history: FeedbackReference[]) {
  if (!history.length) return null;
  const value = await requestJson(
    "你是 SaaS 客户反馈去重助手。只输出 JSON，不要输出 Markdown。请基于语义和需求目标判断，不要只比较标题文字。",
    `判断新反馈是否与历史反馈表达相同或高度相似的客户需求。只能从候选列表中选择 candidateId，不能自行生成 ID。

新反馈：
标题：${input.title}
描述：${input.description}

历史候选：
${history.map((item) => `ID: ${item.id}\n标题: ${item.title}\n描述: ${item.description}`).join("\n\n")}

输出 JSON：{"isDuplicate": true/false, "candidateId": "候选 ID 或 null", "confidence": 0 到 1 的数字, "reason": "不超过 120 字的中文原因"}。只有明确表达同一需求时才判定为 true。`,
  );
  if (!value || typeof value !== "object") return null;
  const data = value as { isDuplicate?: boolean; candidateId?: string | null; confidence?: number; reason?: string };
  const candidate = history.find((item) => item.id === data.candidateId);
  if (!data.isDuplicate || !candidate) return null;
  return {
    candidateId: candidate.id,
    confidence: Math.min(1, Math.max(0, Number(data.confidence) || 0)),
    reason: typeof data.reason === "string" ? data.reason.slice(0, 120) : "语义上可能表达相同需求。",
  } satisfies DuplicateCandidate;
}

export async function summarizeFeedbackGroup(items: FeedbackReference[]) {
  if (!items.length) return null;
  const value = await requestJson(
    "你是 SaaS 产品经理。请把多条客户反馈归纳为一个一级反馈目录，只输出 JSON，不要输出 Markdown。",
    `请根据以下原始客户反馈，生成一个便于产品团队管理的一级反馈摘要。

${items.map((item, index) => `反馈 ${index + 1}\n标题：${item.title}\n描述：${item.description}`).join("\n\n")}

输出 JSON：title（不超过 80 字的中文需求标题）、description（不超过 500 字的中文需求概括，说明共同需求和价值）、tags（最多 6 个中文标签数组）。`,
  );
  if (!value || typeof value !== "object") return null;
  const data = value as { title?: string; description?: string; tags?: unknown };
  return {
    title: typeof data.title === "string" && data.title.trim() ? data.title.trim().slice(0, 160) : items[0].title,
    description: typeof data.description === "string" ? data.description.trim().slice(0, 5000) : items.map((item) => item.description).join("\n\n").slice(0, 5000),
    tags: Array.isArray(data.tags) ? data.tags.filter((tag): tag is string => typeof tag === "string").slice(0, 6) : [],
  } satisfies FeedbackGroupSummary;
}
