"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RoadmapItemOption, RoadmapSyncChoice, RoadmapSyncDialog } from "../../roadmap-sync-dialog";

const statuses = [{ value: "new", label: "新反馈" }, { value: "reviewing", label: "待确认" }, { value: "planned", label: "已规划" }, { value: "in_progress", label: "开发中" }, { value: "completed", label: "已完成" }, { value: "closed", label: "已关闭" }];
const priorities = [{ value: "", label: "未设置" }, { value: "low", label: "低" }, { value: "medium", label: "中" }, { value: "high", label: "高" }, { value: "urgent", label: "紧急" }];
const roadmapStatuses = ["planned", "in_progress", "completed"];

export function GroupControls({ groupId, title, status, priority, roadmapItems }: { groupId: string; title: string; status: string; priority: string | null; roadmapItems: RoadmapItemOption[] }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [pendingStatus, setPendingStatus] = useState<string | null>(null);
  async function patch(body: Record<string, unknown>) {
    setLoading(true); setMessage("");
    const response = await fetch(`/api/feedback/groups/${groupId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!response.ok) { const data = await response.json(); setMessage(data.error || "更新失败"); }
    setLoading(false); if (response.ok) router.refresh();
  }
  function changeStatus(next: string) { if (next === status) return; if (roadmapStatuses.includes(next)) setPendingStatus(next); else void patch({ status: next }); }
  async function confirm(choice: RoadmapSyncChoice) { if (!pendingStatus) return; const next = pendingStatus; setPendingStatus(null); await patch({ status: next, roadmapAction: choice }); }
  return <><div className="control-stack"><div className="control-row"><select value={status} onChange={(event) => changeStatus(event.target.value)} disabled={loading}>{statuses.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}</select><select value={priority || ""} onChange={(event) => void patch({ priority: event.target.value })} disabled={loading}>{priorities.map((item) => <option value={item.value} key={item.value}>{item.label}优先级</option>)}</select></div>{message && <small className="control-message">{message}</small>}</div><RoadmapSyncDialog open={Boolean(pendingStatus)} status={pendingStatus || "planned"} suggestedTitle={title} roadmapItems={roadmapItems} onCancel={() => setPendingStatus(null)} onConfirm={(choice) => void confirm(choice)} /></>;
}
