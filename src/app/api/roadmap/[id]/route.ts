import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const statuses = ["planned", "in_progress", "completed"];

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
  const { id } = await context.params;
  const body = await request.json() as { title?: string; description?: string; status?: string; syncFeedback?: boolean };
  const { data: roadmapItem } = await supabase.from("roadmap_items").select("id,project_id").eq("id", id).maybeSingle();
  if (!roadmapItem) return NextResponse.json({ error: "Roadmap 项目不存在或无权访问" }, { status: 404 });
  const update: Record<string, string> = {};
  if (body.title !== undefined) {
    const title = body.title.trim();
    if (!title || title.length > 160) return NextResponse.json({ error: "标题不能为空且不能超过 160 个字符" }, { status: 400 });
    update.title = title;
  }
  if (body.description !== undefined) {
    if (body.description.length > 5000) return NextResponse.json({ error: "描述不能超过 5000 个字符" }, { status: 400 });
    update.description = body.description.trim();
  }
  if (body.status !== undefined) {
    if (!statuses.includes(body.status)) return NextResponse.json({ error: "无效的 Roadmap 状态" }, { status: 400 });
    update.status = body.status;
  }
  if (!Object.keys(update).length) return NextResponse.json({ error: "没有可更新的内容" }, { status: 400 });
  const { error } = await supabase.from("roadmap_items").update(update).eq("id", id);
  if (error) return NextResponse.json({ error: "更新 Roadmap 项目失败" }, { status: 400 });
  if (body.syncFeedback && body.status) {
    const { data: groups } = await supabase.from("feedback_groups").select("id").eq("project_id", roadmapItem.project_id).eq("roadmap_item_id", id);
    for (const group of groups || []) {
      const { error: groupError } = await supabase.from("feedback_groups").update({ status: body.status }).eq("id", group.id);
      if (groupError) return NextResponse.json({ error: "同步一级反馈状态失败" }, { status: 400 });
      const { error: childError } = await supabase.from("feedback_items").update({ status: body.status }).eq("group_id", group.id);
      if (childError) return NextResponse.json({ error: "同步二级反馈状态失败" }, { status: 400 });
    }
    const { data: independentFeedback } = await supabase.from("feedback_items").select("id").eq("project_id", roadmapItem.project_id).eq("roadmap_item_id", id).is("group_id", null);
    if (independentFeedback?.length) {
      const { error: feedbackError } = await supabase.from("feedback_items").update({ status: body.status }).in("id", independentFeedback.map((item) => item.id));
      if (feedbackError) return NextResponse.json({ error: "同步独立反馈状态失败" }, { status: 400 });
    }
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
  const { id } = await context.params;
  const { error } = await supabase.from("roadmap_items").delete().eq("id", id);
  if (error) return NextResponse.json({ error: "删除 Roadmap 项目失败" }, { status: 400 });
  return NextResponse.json({ ok: true });
}
