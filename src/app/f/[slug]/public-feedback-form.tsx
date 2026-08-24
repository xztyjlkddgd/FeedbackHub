"use client";

import { FormEvent, useState } from "react";

export function PublicFeedbackForm({ projectSlug }: { projectSlug: string }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [email, setEmail] = useState("");
  const [type, setType] = useState("feature_request");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setLoading(true);
    const response = await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectSlug, title, description, email, type }) });
    const data = await response.json();
    if (!response.ok) { setError(data.error || "提交失败，请稍后再试"); setLoading(false); return; }
    setDone(true); setLoading(false);
  }
  if (done) return <div className="success-card"><div className="success-icon">✓</div><h2>感谢你的反馈</h2><p>我们已经收到，会尽快整理并评估。</p><button className="button secondary" onClick={() => { setDone(false); setTitle(""); setDescription(""); }}>继续提交</button></div>;
  return <form className="public-form" onSubmit={submit}>{error && <p className="form-error">{error}</p>}<div className="field"><label htmlFor="feedback-title">一句话概括</label><input id="feedback-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="例如：希望支持批量导出" minLength={3} maxLength={160} required /></div><div className="field"><label htmlFor="feedback-description">详细描述</label><textarea id="feedback-description" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="请告诉我们你遇到了什么，以及它为什么重要。" minLength={5} maxLength={10000} required /></div><div className="form-two-col"><div className="field"><label htmlFor="feedback-type">反馈类型</label><select id="feedback-type" value={type} onChange={(event) => setType(event.target.value)}><option value="feature_request">功能建议</option><option value="bug">Bug 问题</option><option value="question">使用问题</option><option value="other">其他</option></select></div><div className="field"><label htmlFor="feedback-email">邮箱（可选）</label><input id="feedback-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="方便我们回复你" /></div></div><button className="button full" type="submit" disabled={loading}>{loading ? "提交并分析中…" : "提交反馈"}</button></form>;
}
