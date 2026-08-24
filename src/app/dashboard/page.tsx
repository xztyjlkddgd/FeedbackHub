import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { LogoutButton } from "./logout-button";
import { CreateProjectForm } from "./create-project-form";

const statusLabels: Record<string, string> = { new: "新反馈", reviewing: "待确认", planned: "已规划", in_progress: "开发中", completed: "已完成", closed: "已关闭" };
const typeLabels: Record<string, string> = { bug: "Bug", feature_request: "功能建议", question: "使用问题", other: "其他" };

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: projects } = await supabase.from("projects").select("id,name,public_slug,public_enabled,created_at").order("created_at", { ascending: false });
  const project = projects?.[0];
  const [{ data: feedback }, totalResult, pendingResult, analyzedResult] = await Promise.all([
    project ? supabase.from("feedback_items").select("id,title,type,status,priority,group_id,ai_summary,ai_tags,created_at").eq("project_id", project.id).order("created_at", { ascending: false }).limit(20) : Promise.resolve({ data: [] }),
    project ? supabase.from("feedback_items").select("id", { count: "exact", head: true }).eq("project_id", project.id) : Promise.resolve({ count: 0 }),
    project ? supabase.from("feedback_items").select("id", { count: "exact", head: true }).eq("project_id", project.id).eq("status", "new") : Promise.resolve({ count: 0 }),
    project ? supabase.from("feedback_items").select("id", { count: "exact", head: true }).eq("project_id", project.id).not("ai_summary", "is", null) : Promise.resolve({ count: 0 }),
  ]);
  const total = totalResult.count ?? 0;
  const pending = pendingResult.count ?? 0;
  const analyzed = analyzedResult.count ?? 0;

  return <main className="shell"><header className="topbar"><Link className="brand" href="/"><span className="brand-mark">F</span>FeedbackHub</Link><nav className="nav"><span className="user-chip">{user.email}</span>{project && <><Link href="/dashboard/feedback">反馈总览</Link><Link href="/dashboard/feedback/pending">待处理</Link><Link href="/dashboard/roadmap">Roadmap</Link></>}<LogoutButton /></nav></header><section className="dashboard dashboard-main"><div className="dashboard-heading"><div><div className="eyebrow">反馈工作台</div><h1>把客户声音整理成行动。</h1><p>收集、分析并跟进最值得解决的问题。</p></div>{project && <div className="dashboard-actions"><Link className="button secondary" href="/dashboard/feedback">反馈总览</Link><Link className="button" href={`/f/${project.public_slug}`} target="_blank">打开公开反馈页 ↗</Link></div>}</div>{!project ? <div className="panel onboarding-panel"><div className="feature-icon">1</div><h2>先创建你的产品项目</h2><p>创建后会自动生成一个公开反馈链接，你可以把它发给客户。</p><CreateProjectForm /></div> : <><div className="project-bar panel"><div><span className="muted-label">当前项目</span><strong>{project.name}</strong></div><div className="project-links"><Link href={`/roadmap/${project.public_slug}`} target="_blank" className="public-link">打开公开Roadmap页</Link></div></div><div className="stats"><Link className="panel stat stat-link" href="/dashboard/feedback"><div className="stat-label">反馈总数</div><div className="stat-value">{total}</div><div className="stat-hint">查看反馈总览 →</div></Link><Link className="panel stat stat-link" href="/dashboard/feedback/pending"><div className="stat-label">待处理</div><div className="stat-value">{pending}</div><div className="stat-hint">处理新反馈 →</div></Link><div className="panel stat"><div className="stat-label">已完成 AI 分析</div><div className="stat-value">{analyzed}</div></div></div><div className="panel feedback-panel"><div className="panel-heading"><div><h2>最近反馈</h2><p>先看最新进入的客户声音。</p></div><Link className="count-badge" href="/dashboard/feedback">{total} 条</Link></div>{feedback && feedback.length > 0 ? <div className="feedback-list">{feedback.map((item) => <Link className="feedback-row" href={`/dashboard/feedback/${item.id}`} key={item.id}><div className="feedback-row-main"><div className="feedback-title">{item.group_id && <span className="hierarchy-badge">二级</span>} {item.title}</div><div className="feedback-meta"><span>{typeLabels[item.type] || "其他"}</span><span>{statusLabels[item.status] || item.status}</span>{item.ai_tags?.slice(0, 2).map((tag: string) => <span key={tag}>#{tag}</span>)}</div></div><div className="feedback-row-side">{item.priority && <span className={`priority priority-${item.priority}`}>{item.priority}</span>}<span className="row-arrow">→</span></div></Link>)}</div> : <div className="empty-state"><strong>还没有反馈</strong><br />复制公开反馈链接，邀请客户提交第一条反馈。</div>}</div></>}</section></main>;
}
