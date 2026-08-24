import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function slugify(value: string) {
  const base = value.toLowerCase().trim().replace(/[^a-z0-9\u4e00-\u9fff]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  return base || "feedback-project";
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
  const body = await request.json() as { name?: string };
  const name = body.name?.trim();
  if (!name || name.length > 80) return NextResponse.json({ error: "项目名称不能为空且不能超过 80 个字符" }, { status: 400 });

  let { data: workspace } = await supabase.from("workspaces").select("id").eq("owner_id", user.id).limit(1).maybeSingle();
  if (!workspace) {
    const created = await supabase.from("workspaces").insert({ owner_id: user.id, name: "我的团队" }).select("id").single();
    if (created.error) return NextResponse.json({ error: created.error.message }, { status: 400 });
    workspace = created.data;
  }

  // Keep public URLs ASCII-only so copying and sharing links is reliable across browsers.
  const slug = `feedback-${crypto.randomUUID().slice(0, 8)}`;
  const { data: project, error } = await supabase.from("projects").insert({ workspace_id: workspace.id, name, public_slug: slug }).select("id,name,public_slug,public_enabled").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ project });
}
