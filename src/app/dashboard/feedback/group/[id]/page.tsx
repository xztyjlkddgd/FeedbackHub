import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { GroupControls } from "./group-controls";

const statusLabels: Record<string, string> = { new: "新反馈", reviewing: "待确认", planned: "已规划", in_progress: "开发中", completed: "已完成", closed: "已关闭" };
const priorityLabels: Record<string, string> = { low: "低", medium: "中", high: "高", urgent: "紧急" };
const typeLabels: Record<string, string> = { bug: "Bug", feature_request: "功能建议", question: "使用问题", other: "其他" };

export default async function FeedbackGroupDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: group } = await supabase.from("feedback_groups").select("id,title,description,status,priority,ai_tags,roadmap_item_id,project_id,projects(name)").eq("id", id).maybeSingle();
  if (!group) notFound();
  const [{ data: children }, { data: roadmapItems }] = await Promise.all([
    supabase.from("feedback_items").select("id,title,description,type,status,priority,created_at,submitter_email").eq("group_id", id).order("created_at", { ascending: true }),
    supabase.from("roadmap_items").select("id,title,status").eq("project_id", group.project_id).order("sort_order", { ascending: true }).order("created_at", { ascending: true }),
  ]);
  const roadmapTitle = roadmapItems?.find((item) => item.id === group.roadmap_item_id)?.title;
  const projectRelation = group.projects as unknown as { name?: string } | { name?: string }[] | null;
  const projectName = Array.isArray(projectRelation) ? projectRelation[0]?.name : projectRelation?.name;
  return <main className="shell"><header className="topbar"><Link className="brand" href="/"><span className="brand-mark">F</span>FeedbackHub</Link><nav className="nav"><Link href="/dashboard/feedback">反馈总览</Link><Link href="/dashboard">返回后台</Link></nav></header><section className="detail-layout"><div className="detail-main"><Link className="back-link" href="/dashboard/feedback">← 反馈总览</Link><div className="detail-title-row"><div><div className="eyebrow">一级反馈 · {projectName || "项目反馈"}</div><h1>{group.title}</h1><div className="detail-meta"><span>{statusLabels[group.status] || group.status}</span><span>{children?.length || 0} 条二级反馈</span></div></div><GroupControls groupId={group.id} title={group.title} status={group.status} priority={group.priority} roadmapItems={roadmapItems || []} /></div><article className="group-summary-card"><div className="group-summary-heading"><span className="ai-badge">AI</span><div><h2>需求概括</h2><p>这是根据客户原始反馈归纳出的一级反馈目录。</p></div></div><p>{group.description || "暂无需求概括"}</p>{group.ai_tags?.length > 0 && <div className="tag-list">{group.ai_tags.map((tag: string) => <span className="tag" key={tag}>#{tag}</span>)}</div>}</article><section className="panel child-feedback-panel"><div className="panel-heading"><div><h2>二级反馈</h2><p>以下均为客户实际提交的原始反馈。</p></div><span className="count-badge">{children?.length || 0} 条</span></div>{children?.length ? <div className="feedback-list">{children.map((item) => <Link className="feedback-row" href={`/dashboard/feedback/${item.id}`} key={item.id}><div className="feedback-row-main"><div className="feedback-title">{item.title}</div><div className="feedback-meta"><span>{typeLabels[item.type] || "其他"}</span><span>{statusLabels[item.status] || item.status}</span></div></div><div className="feedback-row-side">{item.priority && <span className={`priority priority-${item.priority}`}>{priorityLabels[item.priority] || item.priority}</span>}<span className="row-arrow">→</span></div></Link>)}</div> : <div className="empty-state">还没有归入该一级反馈的原始反馈。</div>}</section></div><aside className="detail-aside"><div className="panel aside-card"><span className="info-label">当前状态</span><strong>{statusLabels[group.status] || group.status}</strong><span className="info-label">优先级</span><strong>{priorityLabels[group.priority || ""] || "未设置"}</strong><span className="info-label">Roadmap</span><strong>{roadmapTitle || "暂未关联"}</strong><span className="info-label">二级反馈</span><strong>{children?.length || 0} 条</strong></div></aside></section></main>;
}
