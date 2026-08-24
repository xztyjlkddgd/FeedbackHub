import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { analyzeFeedback } from "@/lib/ai/feedback-analysis";

const statuses = ["new", "reviewing", "planned", "in_progress", "completed", "closed"];
const roadmapStatuses = ["planned", "in_progress", "completed"];
type RoadmapAction = { mode?: "none" | "existing" | "new"; roadmapItemId?: string; title?: string; description?: string; status?: string };

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
  const { id } = await context.params;
  const body = await request.json() as { status?: string; priority?: string; type?: string; roadmapAction?: RoadmapAction };
  const { data: feedback } = await supabase.from("feedback_items").select("id,title,project_id,group_id,roadmap_item_id").eq("id", id).maybeSingle();
  if (!feedback) return NextResponse.json({ error: "反馈不存在或无权访问" }, { status: 404 });

  const update: Record<string, string | null> = {};
  if (body.status !== undefined) {
    if (!statuses.includes(body.status)) return NextResponse.json({ error: "无效的反馈状态" }, { status: 400 });
    update.status = body.status;
  }
  if (body.priority !== undefined) {
    if (body.priority && !["low", "medium", "high", "urgent"].includes(body.priority)) return NextResponse.json({ error: "无效的优先级" }, { status: 400 });
    update.priority = body.priority || null;
  }
  if (body.type !== undefined) {
    if (!["bug", "feature_request", "question", "other"].includes(body.type)) return NextResponse.json({ error: "无效的反馈类型" }, { status: 400 });
    update.type = body.type;
  }

  const action = body.roadmapAction;
  if (action && action.mode && action.mode !== "none") {
    if (feedback.group_id) return NextResponse.json({ error: "二级反馈请在一级反馈详情页关联 Roadmap" }, { status: 400 });
    const roadmapStatus = action.status || body.status;
    if (!roadmapStatus || !roadmapStatuses.includes(roadmapStatus)) return NextResponse.json({ error: "无效的 Roadmap 状态" }, { status: 400 });
    if (action.mode === "existing") {
      if (!action.roadmapItemId) return NextResponse.json({ error: "请选择 Roadmap 项目" }, { status: 400 });
      const { data: roadmapItem } = await supabase.from("roadmap_items").select("id").eq("id", action.roadmapItemId).eq("project_id", feedback.project_id).maybeSingle();
      if (!roadmapItem) return NextResponse.json({ error: "Roadmap 项目不存在或不属于当前项目" }, { status: 400 });
      const { error: roadmapStatusError } = await supabase.from("roadmap_items").update({ status: roadmapStatus }).eq("id", action.roadmapItemId);
      if (roadmapStatusError) return NextResponse.json({ error: "同步 Roadmap 状态失败" }, { status: 400 });
      update.roadmap_item_id = action.roadmapItemId;
    } else {
      const title = action.title?.trim() || feedback.title;
      const description = action.description?.trim() || "由客户反馈创建的产品方向。";
      if (title.length < 2 || title.length > 160 || description.length > 5000) return NextResponse.json({ error: "Roadmap 标题或描述长度不合法" }, { status: 400 });
      const { data: lastItem } = await supabase.from("roadmap_items").select("sort_order").eq("project_id", feedback.project_id).order("sort_order", { ascending: false }).limit(1).maybeSingle();
      const { data: roadmapItem, error: roadmapError } = await supabase.from("roadmap_items").insert({
        project_id: feedback.project_id, title, description, status: roadmapStatus, sort_order: (lastItem?.sort_order ?? -1) + 1,
      }).select("id").single();
      if (roadmapError || !roadmapItem) return NextResponse.json({ error: "创建 Roadmap 项目失败" }, { status: 400 });
      update.roadmap_item_id = roadmapItem.id;
    }
  }

  if (!Object.keys(update).length) return NextResponse.json({ error: "没有可更新的内容" }, { status: 400 });
  if (feedback.group_id && update.status) {
    const { error: groupError } = await supabase.from("feedback_groups").update({ status: update.status }).eq("id", feedback.group_id);
    if (groupError) return NextResponse.json({ error: "更新一级反馈状态失败" }, { status: 400 });
    const { error: childrenError } = await supabase.from("feedback_items").update({ status: update.status }).eq("group_id", feedback.group_id);
    if (childrenError) return NextResponse.json({ error: "同步二级反馈状态失败" }, { status: 400 });
    delete update.status;
  }
  if (Object.keys(update).length) {
    const { error } = await supabase.from("feedback_items").update(update).eq("id", id);
    if (error) return NextResponse.json({ error: "更新失败" }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
  const { id } = await context.params;
  const { data: feedback } = await supabase.from("feedback_items").select("id,title,description,type").eq("id", id).maybeSingle();
  if (!feedback) return NextResponse.json({ error: "反馈不存在或无权访问" }, { status: 404 });
  try {
    const analysis = await analyzeFeedback(feedback);
    if (!analysis) return NextResponse.json({ error: "尚未配置 AI 接口" }, { status: 400 });
    const { error } = await supabase.from("feedback_items").update({
      type: analysis.type, priority: analysis.priority, ai_summary: analysis.summary,
      ai_suggestion: analysis.suggestion, ai_sentiment: analysis.sentiment,
      ai_impact: analysis.impact, ai_tags: analysis.tags,
    }).eq("id", id);
    if (error) return NextResponse.json({ error: "保存 AI 分析失败" }, { status: 400 });
    return NextResponse.json({ analysis });
  } catch (error) {
    console.error("Manual feedback AI analysis failed", error);
    return NextResponse.json({ error: "AI 分析失败，请检查接口配置" }, { status: 502 });
  }
}
