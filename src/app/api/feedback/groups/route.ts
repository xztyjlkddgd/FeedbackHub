import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { summarizeFeedbackGroup } from "@/lib/ai/feedback-analysis";

const actions = ["independent", "merge_existing", "merge_new"] as const;

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
  const body = await request.json() as { action?: string; feedbackId?: string; groupId?: string; candidateId?: string };
  if (!body.feedbackId || !actions.includes(body.action as never)) return NextResponse.json({ error: "无效的反馈处理操作" }, { status: 400 });

  const { data: feedback } = await supabase.from("feedback_items").select("id,title,description,project_id,priority,group_id").eq("id", body.feedbackId).maybeSingle();
  if (!feedback) return NextResponse.json({ error: "反馈不存在或无权访问" }, { status: 404 });

  if (body.action === "independent") {
    const { error } = await supabase.from("feedback_items").update({ duplicate_decision: "independent", status: "reviewing" }).eq("id", feedback.id);
    if (error) return NextResponse.json({ error: "标记独立反馈失败" }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "merge_existing") {
    if (!body.groupId) return NextResponse.json({ error: "请选择一级反馈" }, { status: 400 });
    const { data: group } = await supabase.from("feedback_groups").select("id,project_id,status").eq("id", body.groupId).maybeSingle();
    if (!group || group.project_id !== feedback.project_id) return NextResponse.json({ error: "一级反馈不存在或不属于当前项目" }, { status: 400 });
    const groupStatus = group.status === "new" ? "reviewing" : group.status;
    const { error: groupError } = group.status === groupStatus ? { error: null } : await supabase.from("feedback_groups").update({ status: groupStatus }).eq("id", group.id);
    if (groupError) return NextResponse.json({ error: "更新一级反馈状态失败" }, { status: 400 });
    if (group.status !== groupStatus) {
      const { error: childStatusError } = await supabase.from("feedback_items").update({ status: groupStatus }).eq("group_id", group.id);
      if (childStatusError) return NextResponse.json({ error: "同步一级反馈下的原始反馈状态失败" }, { status: 400 });
    }
    const { error } = await supabase.from("feedback_items").update({ group_id: group.id, duplicate_decision: "merged_to_group", status: groupStatus }).eq("id", feedback.id);
    if (error) return NextResponse.json({ error: "合并反馈失败" }, { status: 400 });
    return NextResponse.json({ ok: true, groupId: group.id });
  }

  if (!body.candidateId) return NextResponse.json({ error: "请选择要合并的历史反馈" }, { status: 400 });
  const { data: candidate } = await supabase.from("feedback_items").select("id,title,description,project_id,group_id,priority").eq("id", body.candidateId).maybeSingle();
  if (!candidate || candidate.project_id !== feedback.project_id) return NextResponse.json({ error: "历史反馈不存在或不属于当前项目" }, { status: 400 });
  if (candidate.group_id) return NextResponse.json({ error: "该历史反馈已经属于一级反馈，请改用‘合并到已有一级反馈’" }, { status: 400 });

  let summary = null;
  try {
    summary = await summarizeFeedbackGroup([
      { id: feedback.id, title: feedback.title, description: feedback.description },
      { id: candidate.id, title: candidate.title, description: candidate.description },
    ]);
  } catch (error) {
    console.error("Feedback group summary failed", error);
  }
  const fallbackTitle = feedback.title.length <= candidate.title.length ? feedback.title : candidate.title;
  const fallbackDescription = `${feedback.description}\n\n${candidate.description}`.slice(0, 5000);
  const { data: group, error: groupError } = await supabase.from("feedback_groups").insert({
    project_id: feedback.project_id,
    title: summary?.title || fallbackTitle,
    description: summary?.description || fallbackDescription,
    status: "reviewing",
    priority: feedback.priority || candidate.priority || null,
    ai_tags: summary?.tags || [],
  }).select("id,title,description,status,priority,ai_tags,roadmap_item_id").single();
  if (groupError || !group) return NextResponse.json({ error: "创建一级反馈失败" }, { status: 400 });

  const { error: feedbackError } = await supabase.from("feedback_items").update({ group_id: group.id, duplicate_decision: "merged_new_group", status: "reviewing" }).in("id", [feedback.id, candidate.id]);
  if (feedbackError) return NextResponse.json({ error: "归入一级反馈失败" }, { status: 400 });
  return NextResponse.json({ ok: true, group });
}
