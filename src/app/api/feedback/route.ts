import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { analyzeFeedback } from "@/lib/ai/feedback-analysis";
import { findDuplicateCandidate } from "@/lib/ai/feedback-analysis";

export async function POST(request: Request) {
  const supabase = await createClient();
  const body = await request.json() as { projectSlug?: string; title?: string; description?: string; email?: string; type?: string };
  const title = body.title?.trim();
  const description = body.description?.trim();
  if (!body.projectSlug || !title || !description) return NextResponse.json({ error: "请完整填写标题和描述" }, { status: 400 });
  if (title.length < 3 || title.length > 160) return NextResponse.json({ error: "标题长度应为 3～160 个字符" }, { status: 400 });
  if (description.length < 5 || description.length > 10000) return NextResponse.json({ error: "描述长度应为 5～10000 个字符" }, { status: 400 });

  const { data: project, error: projectError } = await supabase.from("projects").select("id").eq("public_slug", body.projectSlug).eq("public_enabled", true).maybeSingle();
  if (projectError || !project) return NextResponse.json({ error: "反馈链接无效或已关闭" }, { status: 404 });

  const admin = createAdminClient();
  const { data: history } = admin
    ? await admin.from("feedback_items").select("id,title,description,group_id").eq("project_id", project.id).order("created_at", { ascending: false }).limit(50)
    : { data: [] };

  let analysis = null;
  let aiStatus = "unavailable";
  try {
    analysis = await analyzeFeedback({ title, description, type: body.type });
    if (analysis) aiStatus = "completed";
  } catch (error) {
    console.error("Feedback AI analysis failed", error);
    aiStatus = "failed";
  }

  const { data: feedback, error } = await supabase.from("feedback_items").insert({
    project_id: project.id,
    title,
    description,
    submitter_email: body.email?.trim() || null,
    type: analysis?.type || body.type || "other",
    priority: analysis?.priority || null,
    ai_summary: analysis?.summary || null,
    ai_suggestion: analysis?.suggestion || null,
    ai_sentiment: analysis?.sentiment || null,
    ai_impact: analysis?.impact || null,
    ai_tags: analysis?.tags || [],
  }).select("id").single();
  if (error) return NextResponse.json({ error: "保存反馈失败，请稍后重试" }, { status: 400 });

  let duplicateStatus = "unavailable";
  if (admin && history && history.length > 0) {
    try {
      const candidate = await findDuplicateCandidate({ title, description }, history);
      duplicateStatus = candidate ? "candidate_found" : "no_candidate";
      if (candidate) {
        await admin.from("feedback_items").update({
          duplicate_candidate_id: candidate.candidateId,
          duplicate_confidence: candidate.confidence,
        }).eq("id", feedback.id);
      }
    } catch (error) {
      console.error("Feedback duplicate detection failed", error);
      duplicateStatus = "failed";
    }
  }
  return NextResponse.json({ feedbackId: feedback.id, aiStatus, duplicateStatus });
}
