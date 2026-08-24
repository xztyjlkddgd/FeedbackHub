import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const statuses = [{ value: "", label: "全部状态" }, { value: "new", label: "新反馈" }, { value: "reviewing", label: "待确认" }, { value: "planned", label: "已规划" }, { value: "in_progress", label: "开发中" }, { value: "completed", label: "已完成" }, { value: "closed", label: "已关闭" }];
const types = [{ value: "", label: "全部类别" }, { value: "feature_request", label: "功能建议" }, { value: "bug", label: "Bug 问题" }, { value: "question", label: "使用问题" }, { value: "other", label: "其他" }];
const statusLabels: Record<string, string> = { new: "新反馈", reviewing: "待确认", planned: "已规划", in_progress: "开发中", completed: "已完成", closed: "已关闭" };
const typeLabels: Record<string, string> = { bug: "Bug", feature_request: "功能建议", question: "使用问题", other: "其他" };

export default async function FeedbackOverviewPage({ searchParams }: { searchParams: Promise<{ status?: string; type?: string }> }) {
  const query = await searchParams;
  const status = query.status || "";
  const type = query.type || "";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: projects } = await supabase.from("projects").select("id,name").order("created_at", { ascending: false });
  const project = projects?.[0];
  if (!project) redirect("/dashboard");
  const [{ data: groups }, { data: groupedFeedback }, { data: independentFeedback }] = await Promise.all([
    supabase.from("feedback_groups").select("id,title,description,status,priority,ai_tags,roadmap_item_id,created_at").eq("project_id", project.id).order("created_at", { ascending: false }),
    supabase.from("feedback_items").select("id,title,type,status,priority,group_id,created_at").eq("project_id", project.id).not("group_id", "is", null).order("created_at", { ascending: false }),
    (() => { let request = supabase.from("feedback_items").select("id,title,type,status,priority,created_at").eq("project_id", project.id).is("group_id", null).order("created_at", { ascending: false }); if (status) request = request.eq("status", status); if (type) request = request.eq("type", type); return request; })(),
  ]);
  const childMap = new Map<string, typeof groupedFeedback>();
  for (const item of groupedFeedback || []) { if (type && item.type !== type) continue; const list = childMap.get(item.group_id!) || []; list.push(item); childMap.set(item.group_id!, list); }
  const visibleGroups = (groups || []).filter((group) => (!status || group.status === status) && (!type || (childMap.get(group.id)?.length || 0) > 0));
  const totalVisible = visibleGroups.reduce((sum, group) => sum + (childMap.get(group.id)?.length || 0), 0) + (independentFeedback?.length || 0);
  return <main className="shell"><header className="topbar"><Link className="brand" href="/"><span className="brand-mark">F</span>FeedbackHub</Link><nav className="nav"><Link href="/dashboard/feedback/pending">待处理</Link><Link href="/dashboard/roadmap">Roadmap</Link><Link href="/dashboard">返回后台</Link></nav></header><section className="dashboard dashboard-main"><div className="dashboard-heading"><div><div className="eyebrow">反馈工作台</div><h1>反馈总览</h1><p>{project.name} 的一级反馈、二级反馈和独立反馈。</p></div><Link className="button secondary" href="/dashboard/feedback/pending">打开待处理</Link></div><form className="filter-bar" method="get"><select name="status" defaultValue={status}>{statuses.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}</select><select name="type" defaultValue={type}>{types.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}</select><button className="button" type="submit">筛选</button>{(status || type) && <Link className="text-link" href="/dashboard/feedback">清除筛选</Link>}</form><div className="overview-summary">当前显示 {totalVisible} 条原始反馈 · 一级反馈摘要不计入总数</div><div className="overview-sections"><section><div className="section-heading"><div><h2>一级反馈</h2><p>AI 将相似的原始反馈归纳到这里。</p></div><span className="count-badge">{visibleGroups.length} 个</span></div>{visibleGroups.length ? <div className="group-list">{visibleGroups.map((group) => { const children = childMap.get(group.id) || []; return <article className="panel overview-group" key={group.id}><div className="overview-group-heading"><div><span className="hierarchy-badge">一级反馈</span><h3><Link href={`/dashboard/feedback/group/${group.id}`}>{group.title}</Link></h3><p>{group.description}</p></div><div className="overview-group-side"><span className="count-badge">{children.length} 条二级反馈</span><span className="status-pill">{statusLabels[group.status] || group.status}</span></div></div><div className="nested-feedback-list">{children.map((item) => <Link className="nested-feedback-row" href={`/dashboard/feedback/${item.id}`} key={item.id}><span>{item.title}</span><small>{typeLabels[item.type] || "其他"} · {statusLabels[item.status] || item.status}</small></Link>)}</div></article>; })}</div> : <div className="panel empty-state">暂无符合条件的一级反馈。</div>}</section><section><div className="section-heading"><div><h2>独立反馈</h2><p>还没有归入一级反馈的原始客户反馈。</p></div><span className="count-badge">{independentFeedback?.length || 0} 条</span></div>{independentFeedback?.length ? <div className="panel feedback-panel">{independentFeedback.map((item) => <Link className="feedback-row" href={`/dashboard/feedback/${item.id}`} key={item.id}><div className="feedback-row-main"><div className="feedback-title"><span className="hierarchy-badge">独立</span> {item.title}</div><div className="feedback-meta"><span>{typeLabels[item.type] || "其他"}</span><span>{statusLabels[item.status] || item.status}</span></div></div><div className="feedback-row-side">{item.priority && <span className={`priority priority-${item.priority}`}>{item.priority}</span>}<span className="row-arrow">→</span></div></Link>)}</div> : <div className="panel empty-state">暂无符合条件的独立反馈。</div>}</section></div></section></main>;
}
