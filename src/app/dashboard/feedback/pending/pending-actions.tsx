"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function PendingActions({ feedbackId, candidateId, groupId }: { feedbackId: string; candidateId?: string; groupId?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  async function run(action: string) {
    setLoading(true); setMessage("");
    const response = action === "reviewing"
      ? await fetch(`/api/feedback/${feedbackId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "reviewing" }) })
      : await fetch("/api/feedback/groups", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, feedbackId, candidateId, groupId }) });
    if (!response.ok) { const data = await response.json(); setMessage(data.error || "处理失败"); setLoading(false); return; }
    router.refresh(); setLoading(false);
  }
  return <div className="pending-actions"><div className="pending-action-row"><button className="button secondary small-button" disabled={loading} onClick={() => void run("independent")}>保持独立反馈</button>{groupId ? <button className="button small-button" disabled={loading} onClick={() => void run("merge_existing")}>合并到已有一级反馈</button> : candidateId ? <button className="button small-button" disabled={loading} onClick={() => void run("merge_new")}>与指定反馈合并生成新的一级反馈</button> : null}<button className="text-button" disabled={loading} onClick={() => void run("reviewing")}>标记为待确认</button></div>{message && <small className="control-message">{message}</small>}</div>;
}
