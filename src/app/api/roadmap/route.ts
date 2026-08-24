import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
  const body = await request.json() as { projectId?: string; title?: string; description?: string; status?: string };
  const title = body.title?.trim();
  const description = body.description?.trim() || "";
  const status = body.status || "planned";
  if (!body.projectId || !title || title.length > 160) return NextResponse.json({ error: "标题不能为空且不能超过 160 个字符" }, { status: 400 });
  if (description.length > 5000) return NextResponse.json({ error: "描述不能超过 5000 个字符" }, { status: 400 });
  if (!["planned", "in_progress", "completed"].includes(status)) return NextResponse.json({ error: "无效的 Roadmap 状态" }, { status: 400 });

  const { data: lastItem } = await supabase.from("roadmap_items").select("sort_order").eq("project_id", body.projectId).order("sort_order", { ascending: false }).limit(1).maybeSingle();
  const { data: item, error } = await supabase.from("roadmap_items").insert({ project_id: body.projectId, title, description, status, sort_order: (lastItem?.sort_order ?? -1) + 1 }).select("id,title,description,status,sort_order,created_at,updated_at").single();
  if (error) return NextResponse.json({ error: "创建 Roadmap 项目失败，请确认数据库脚本已执行" }, { status: 400 });
  return NextResponse.json({ item });
}
