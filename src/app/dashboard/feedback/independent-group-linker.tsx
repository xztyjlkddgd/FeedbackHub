"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type GroupOption = { id: string; title: string; status: string };

export function IndependentGroupLinker({ feedbackId, groups }: { feedbackId: string; groups: GroupOption[] }) {
  const router = useRouter();
  const [groupId, setGroupId] = useState(groups[0]?.id || "");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  async function merge() {
    if (!groupId || !window.confirm("确定将这条独立反馈归入所选一级反馈吗？")) return;
    setLoading(true); setMessage("");
    const response = await fetch("/api/feedback/groups", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "merge_existing", feedbackId, groupId }) });
    if (!response.ok) { const data = await response.json(); setMessage(data.error || "合并失败"); setLoading(false); return; }
    router.refresh(); setLoading(false);
  }
  return <section className="independent-group-linker"><div><span className="info-label">反馈归类</span><h2>手动归入一级反馈</h2><p>这条反馈当前是独立反馈，可以手动归入已有的一级反馈。</p></div>{groups.length ? <div className="independent-group-form"><select value={groupId} onChange={(event) => setGroupId(event.target.value)} disabled={loading}>{groups.map((group) => <option value={group.id} key={group.id}>{group.title}</option>)}</select><button className="button secondary" onClick={() => void merge()} disabled={loading || !groupId}>{loading ? "合并中…" : "归入一级反馈"}</button></div> : <p className="control-message">当前还没有可归入的一级反馈。</p>}{message && <small className="form-error">{message}</small>}</section>;
}
