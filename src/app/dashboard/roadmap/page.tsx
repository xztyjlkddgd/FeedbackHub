import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { RoadmapManager } from "./roadmap-manager";

export default async function RoadmapDashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: projects } = await supabase.from("projects").select("id,name,public_slug").order("created_at", { ascending: false });
  const project = projects?.[0];
  if (!project) redirect("/dashboard");
  const [{ data: items }, { data: groups }, { data: feedback }] = await Promise.all([
    supabase.from("roadmap_items").select("id,title,description,status,sort_order,created_at,updated_at").eq("project_id", project.id).order("sort_order", { ascending: true }).order("created_at", { ascending: true }),
    supabase.from("feedback_groups").select("id,title,roadmap_item_id").eq("project_id", project.id).not("roadmap_item_id", "is", null),
    supabase.from("feedback_items").select("id,title,roadmap_item_id").eq("project_id", project.id).is("group_id", null).not("roadmap_item_id", "is", null),
  ]);
  const linkedItems: Record<string, { kind: "group" | "feedback"; id: string; title: string }> = {};
  for (const group of groups || []) if (group.roadmap_item_id) linkedItems[group.roadmap_item_id] = { kind: "group", id: group.id, title: group.title };
  for (const item of feedback || []) if (item.roadmap_item_id && !linkedItems[item.roadmap_item_id]) linkedItems[item.roadmap_item_id] = { kind: "feedback", id: item.id, title: item.title };
  return <main className="shell"><header className="topbar"><Link className="brand" href="/"><span className="brand-mark">F</span>FeedbackHub</Link><nav className="nav"><Link href="/dashboard/feedback">反馈总览</Link><Link href="/dashboard">返回后台</Link></nav></header><section className="dashboard dashboard-main"><div className="dashboard-heading"><div><div className="eyebrow">产品进度</div><h1>公开 Roadmap</h1><p>把正在计划和开发中的方向，对客户清楚地展示出来。</p></div><Link className="button" href={`/roadmap/${project.public_slug}`} target="_blank">打开公开 Roadmap ↗</Link></div><div className="project-bar panel"><div><span className="muted-label">当前项目</span><strong>{project.name}</strong></div><Link href={`/roadmap/${project.public_slug}`} target="_blank" className="public-link">/roadmap/{project.public_slug}</Link></div><RoadmapManager projectId={project.id} initialItems={items || []} linkedItems={linkedItems} /></section></main>;
}
