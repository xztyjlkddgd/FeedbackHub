import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const columns = [{ status: "planned", label: "计划中", hint: "我们正在研究和规划" }, { status: "in_progress", label: "开发中", hint: "团队正在努力实现" }, { status: "completed", label: "已完成", hint: "已经上线或完成" }];

export default async function PublicRoadmapPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug: rawSlug } = await params;
  let slug = rawSlug;
  try { slug = decodeURIComponent(rawSlug); } catch { /* keep original slug */ }
  const supabase = await createClient();
  const { data: project } = await supabase.from("projects").select("id,name,public_slug").eq("public_slug", slug).eq("public_enabled", true).maybeSingle();
  if (!project) notFound();
  const { data: items } = await supabase.from("roadmap_items").select("id,title,description,status,sort_order,created_at").eq("project_id", project.id).order("sort_order", { ascending: true }).order("created_at", { ascending: true });
  return <main className="roadmap-public-page"><header className="public-topbar"><Link className="brand" href="/"><span className="brand-mark">F</span>FeedbackHub</Link><nav className="public-nav"><Link href={`/f/${project.public_slug}`}>提交反馈</Link></nav></header><section className="roadmap-public-hero"><div className="public-kicker">{project.name}</div><h1>产品 Roadmap</h1><p>这是我们正在计划、开发和完成的事情。你的反馈会帮助我们决定下一步。</p></section><section className="roadmap-columns">{columns.map((column) => { const columnItems = items?.filter((item) => item.status === column.status) || []; return <section className="roadmap-column" key={column.status}><div className="roadmap-column-heading"><div><h2>{column.label}</h2><p>{column.hint}</p></div><span className="count-badge">{columnItems.length}</span></div>{columnItems.length === 0 ? <div className="roadmap-empty">暂无项目</div> : columnItems.map((item) => <article className="roadmap-card" key={item.id}><h3>{item.title}</h3>{item.description && <p>{item.description}</p>}</article>)}</section>; })}</section><p className="public-footnote">Powered by FeedbackHub</p></main>;
}
