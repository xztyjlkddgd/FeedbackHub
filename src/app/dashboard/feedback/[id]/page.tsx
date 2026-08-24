import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { FeedbackControls } from "./feedback-controls";
import { IndependentGroupLinker } from "../independent-group-linker";

const labels: Record<string, string> = { bug: "Bug", feature_request: "功能请求", question: "使用问题", other: "其他", low: "低", medium: "中", high: "高", urgent: "紧急", positive: "正面", neutral: "中性", slightly_negative: "轻度负面", negative: "负面" };
const statusLabels: Record<string, string> = { new: "新反馈", reviewing: "待确认", planned: "已规划", in_progress: "开发中", completed: "已完成", closed: "已关闭" };

export default async function FeedbackDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: feedback } = await supabase.from("feedback_items").select("id,title,description,submitter_email,type,status,priority,group_id,roadmap_item_id,ai_summary,ai_suggestion,ai_sentiment,ai_impact,ai_tags,created_at,project_id,projects(name)").eq("id", id).maybeSingle();
  if (!feedback) notFound();
  const projectRelation = feedback.projects as unknown as { name?: string } | { name?: string }[] | null;
  const projectName = Array.isArray(projectRelation) ? projectRelation[0]?.name : projectRelation?.name;
  const [{ data: roadmapItems }, { data: group }, { data: availableGroups }] = await Promise.all([
    supabase.from("roadmap_items").select("id,title,status").eq("project_id", feedback.project_id).order("sort_order", { ascending: true }).order("created_at", { ascending: true }),
    feedback.group_id ? supabase.from("feedback_groups").select("id,title,status,roadmap_item_id").eq("id", feedback.group_id).maybeSingle() : Promise.resolve({ data: null }),
    !feedback.group_id ? supabase.from("feedback_groups").select("id,title,status").eq("project_id", feedback.project_id).order("created_at", { ascending: false }) : Promise.resolve({ data: [] }),
  ]);
  const roadmapId = group?.roadmap_item_id || feedback.roadmap_item_id;
  const roadmapTitle = roadmapItems?.find((item) => item.id === roadmapId)?.title;
  return <main className="shell"><header className="topbar"><Link className="brand" href="/"><span className="brand-mark">F</span>FeedbackHub</Link><nav className="nav"><Link href="/dashboard/feedback">反馈总览</Link><Link href="/dashboard">返回后台</Link></nav></header><section className="detail-layout"><div className="detail-main"><Link className="back-link" href={group ? `/dashboard/feedback/group/${group.id}` : "/dashboard/feedback"}>← {group ? "返回一级反馈" : "反馈总览"}</Link><div className="detail-title-row"><div><div className="eyebrow">{group ? "二级反馈" : projectName || "独立反馈"}</div><h1>{feedback.title}</h1><div className="detail-meta"><span>{labels[feedback.type] || "其他"}</span><span>{new Date(feedback.created_at).toLocaleString("zh-CN")}</span>{feedback.submitter_email && <span>{feedback.submitter_email}</span>}</div></div><FeedbackControls feedbackId={feedback.id} title={feedback.title} status={feedback.status} priority={feedback.priority} type={feedback.type} roadmapItems={roadmapItems || []} grouped={Boolean(group)} analyzeOnly={false} /></div>{group && <div className="linked-group-banner"><span className="info-label">所属一级反馈</span><Link href={`/dashboard/feedback/group/${group.id}`}>{group.title}</Link><span>{statusLabels[group.status] || group.status}</span></div>}{!group && <IndependentGroupLinker feedbackId={feedback.id} groups={availableGroups || []} />}<article className="original-feedback"><h2>客户原话</h2><p>{feedback.description}</p></article>{feedback.ai_summary || feedback.ai_suggestion ? <section className="ai-card"><div className="ai-heading"><span className="ai-badge">AI</span><div><h2>AI 分析</h2><p>结果仅供团队参考，可在确认后调整。</p></div></div><div className="ai-grid"><div><span className="info-label">摘要</span><p>{feedback.ai_summary || "暂无"}</p></div><div><span className="info-label">处理建议</span><p>{feedback.ai_suggestion || "暂无"}</p></div><div><span className="info-label">情绪</span><p>{labels[feedback.ai_sentiment || ""] || feedback.ai_sentiment || "暂无"}</p></div><div><span className="info-label">影响范围</span><p>{labels[feedback.ai_impact || ""] || feedback.ai_impact || "暂无"}</p></div></div>{feedback.ai_tags?.length > 0 && <div className="tag-list">{feedback.ai_tags.map((tag: string) => <span className="tag" key={tag}>#{tag}</span>)}</div>}</section> : <section className="ai-card ai-empty"><span className="ai-badge">AI</span><div><h2>还没有 AI 分析</h2><p>请检查 AI 配置，然后点击右侧按钮重新分析。</p></div><FeedbackControls feedbackId={feedback.id} title={feedback.title} status={feedback.status} priority={feedback.priority} type={feedback.type} roadmapItems={roadmapItems || []} grouped={Boolean(group)} analyzeOnly /></section>}</div><aside className="detail-aside"><div className="panel aside-card"><span className="info-label">当前状态</span><strong>{statusLabels[feedback.status] || feedback.status}</strong><span className="info-label">优先级</span><strong>{labels[feedback.priority || ""] || "未设置"}</strong><span className="info-label">Roadmap</span><strong>{roadmapTitle || "暂未关联"}</strong></div></aside></section></main>;
}
