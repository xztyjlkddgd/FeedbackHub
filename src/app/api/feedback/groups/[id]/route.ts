import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const statuses = ["new", "reviewing", "planned", "in_progress", "completed", "closed"];
const roadmapStatuses = ["planned", "in_progress", "completed"];
type RoadmapAction = { mode?: "none" | "existing" | "new"; roadmapItemId?: string; title?: string; description?: string; status?: string };

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
  const { id } = await context.params;
  const body = await request.json() as { status?: string; priority?: string; roadmapAction?: RoadmapAction };
  const { data: group } = await supabase.from("feedback_groups").select("id,project_id,roadmap_item_id").eq("id", id).maybeSingle();
  if (!group) return NextResponse.json({ error: "一级反馈不存在或无权访问" }, { status: 404 });

  const update: Record<string, string | null> = {};
  if (body.status !== undefined) {
    if (!statuses.includes(body.status)) return NextResponse.json({ error: "无效的一级反馈状态" }, { status: 400 });
    update.status = body.status;
  }
  if (body.priority !== undefined) {
    if (body.priority && !["low", "medium", "high", "urgent"].includes(body.priority)) return NextResponse.json({ error: "无效的优先级" }, { status: 400 });
    update.priority = body.priority || null;
  }

  const action = body.roadmapAction;
  if (action && action.mode && action.mode !== "none") {
    const roadmapStatus = action.status || body.status;
    if (!roadmapStatus || !roadmapStatuses.includes(roadmapStatus)) return NextResponse.json({ error: "无效的 Roadmap 状态" }, { status: 400 });
    if (action.mode === "existing") {
      if (!action.roadmapItemId) return NextResponse.json({ error: "请选择 Roadmap 项目" }, { status: 400 });
      const { data: roadmapItem } = await supabase.from("roadmap_items").select("id").eq("id", action.roadmapItemId).eq("project_id", group.project_id).maybeSingle();
      if (!roadmapItem) return NextResponse.json({ error: "Roadmap 项目不存在或不属于当前项目" }, { status: 400 });
      const { error: roadmapStatusError } = await supabase.from("roadmap_items").update({ status: roadmapStatus }).eq("id", action.roadmapItemId);
      if (roadmapStatusError) return NextResponse.json({ error: "同步 Roadmap 状态失败" }, { status: 400 });
      update.roadmap_item_id = action.roadmapItemId;
    } else {
      const title = action.title?.trim();
      const description = action.description?.trim() || "由一级反馈创建的产品方向。";
      if (!title || title.length > 160 || description.length > 5000) return NextResponse.json({ error: "Roadmap 标题或描述长度不合法" }, { status: 400 });
      const { data: lastItem } = await supabase.from("roadmap_items").select("sort_order").eq("project_id", group.project_id).order("sort_order", { ascending: false }).limit(1).maybeSingle();
      const { data: roadmapItem, error: roadmapError } = await supabase.from("roadmap_items").insert({
        project_id: group.project_id, title, description, status: roadmapStatus, sort_order: (lastItem?.sort_order ?? -1) + 1,
      }).select("id").single();
      if (roadmapError || !roadmapItem) return NextResponse.json({ error: "创建 Roadmap 项目失败" }, { status: 400 });
      update.roadmap_item_id = roadmapItem.id;
    }
  }

  if (!Object.keys(update).length) return NextResponse.json({ error: "没有可更新的内容" }, { status: 400 });
  if (update.status) {
    const { error: childError } = await supabase.from("feedback_items").update({ status: update.status }).eq("group_id", id);
    if (childError) return NextResponse.json({ error: "同步二级反馈状态失败" }, { status: 400 });
  }
  const { error } = await supabase.from("feedback_groups").update(update).eq("id", id);
  if (error) return NextResponse.json({ error: "更新一级反馈失败" }, { status: 400 });
  return NextResponse.json({ ok: true });
}
