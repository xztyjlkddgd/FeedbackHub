import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PendingActions } from "./pending-actions";

const typeLabels: Record<string, string> = { bug: "Bug", feature_request: "功能建议", question: "使用问题", other: "其他" };

export default async function PendingFeedbackPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: projects } = await supabase.from("projects").select("id,name").order("created_at", { ascending: false });
  const project = projects?.[0];
  if (!project) redirect("/dashboard");
  const { data: feedback } = await supabase.from("feedback_items").select("id,title,description,type,created_at,duplicate_candidate_id,duplicate_confidence,duplicate_decision").eq("project_id", project.id).eq("status", "new").order("created_at", { ascending: false });
  const candidateIds = feedback?.map((item) => item.duplicate_candidate_id).filter((id): id is string => Boolean(id)) || [];
  const { data: candidates } = candidateIds.length ? await supabase.from("feedback_items").select("id,title,description,group_id").in("id", candidateIds) : { data: [] };
  const candidateMap = new Map((candidates || []).map((item) => [item.id, item]));
  const groupIds = (candidates || []).map((item) => item.group_id).filter((id): id is string => Boolean(id));
  const { data: groups } = groupIds.length ? await supabase.from("feedback_groups").select("id,title,status").in("id", groupIds) : { data: [] };
  const groupMap = new Map((groups || []).map((item) => [item.id, item]));
  return <main className="shell"><header className="topbar"><Link className="brand" href="/"><span className="brand-mark">F</span>FeedbackHub</Link><nav className="nav"><Link href="/dashboard/feedback">反馈总览</Link><Link href="/dashboard">返回后台</Link></nav></header><section className="dashboard dashboard-main"><div className="dashboard-heading"><div><div className="eyebrow">工作台</div><h1>待处理反馈</h1><p>{project.name} 中所有状态为“新反馈”的原始客户反馈。</p></div><Link className="button secondary" href="/dashboard/feedback">查看全部反馈</Link></div>{feedback?.length ? <div className="pending-list">{feedback.map((item) => { const candidate = item.duplicate_candidate_id ? candidateMap.get(item.duplicate_candidate_id) : null; const group = candidate?.group_id ? groupMap.get(candidate.group_id) : null; return <article className="panel pending-card" key={item.id}><div className="pending-card-heading"><div><span className="pending-label">新反馈</span><h2>{item.title}</h2><div className="feedback-meta"><span>{typeLabels[item.type] || "其他"}</span><span>{new Date(item.created_at).toLocaleString("zh-CN")}</span></div></div><Link className="text-link" href={`/dashboard/feedback/${item.id}`}>查看原始反馈 →</Link></div><p className="pending-description">{item.description}</p>{candidate ? <div className="duplicate-candidate"><div className="duplicate-heading"><strong>可能重复的历史反馈</strong><span className="confidence-badge">置信度 {Math.round((item.duplicate_confidence || 0) * 100)}%</span></div><Link href={`/dashboard/feedback/${candidate.id}`} className="candidate-content"><strong>{candidate.title}</strong><span>{candidate.description}</span></Link>{group ? <p className="candidate-group">该历史反馈已经属于一级反馈：<Link href={`/dashboard/feedback/group/${group.id}`}>{group.title}</Link></p> : <p className="candidate-group">该历史反馈目前还没有归入一级反馈。</p>}<PendingActions feedbackId={item.id} candidateId={candidate.id} groupId={group?.id} /></div> : <div className="no-candidate"><strong>暂未发现重复候选</strong><p>AI 未找到明确相似的历史反馈，仍请团队决定是否独立处理。</p><PendingActions feedbackId={item.id} /></div>}</article>; })}</div> : <div className="panel empty-state"><strong>没有待处理反馈</strong><br />新提交的反馈会先出现在这里，等待去重和归纳。</div>}</section></main>;
}
