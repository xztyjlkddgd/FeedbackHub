"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RoadmapItemOption, RoadmapSyncChoice, RoadmapSyncDialog } from "../roadmap-sync-dialog";

const statusOptions = [{ value: "new", label: "新反馈" }, { value: "reviewing", label: "待确认" }, { value: "planned", label: "已规划" }, { value: "in_progress", label: "开发中" }, { value: "completed", label: "已完成" }, { value: "closed", label: "已关闭" }];
const priorityOptions = [{ value: "", label: "未设置" }, { value: "low", label: "低" }, { value: "medium", label: "中" }, { value: "high", label: "高" }, { value: "urgent", label: "紧急" }];
const typeOptions = [{ value: "bug", label: "Bug" }, { value: "feature_request", label: "功能请求" }, { value: "question", label: "使用问题" }, { value: "other", label: "其他" }];
const roadmapStatuses = ["planned", "in_progress", "completed"];

export function FeedbackControls({ feedbackId, title, status, priority, type, roadmapItems, grouped = false, analyzeOnly = false }: { feedbackId: string; title: string; status: string; priority: string | null; type: string; roadmapItems: RoadmapItemOption[]; grouped?: boolean; analyzeOnly?: boolean }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [pendingStatus, setPendingStatus] = useState<string | null>(null);

  async function patch(body: Record<string, unknown>) {
    setLoading(true); setMessage("");
    const response = await fetch(`/api/feedback/${feedbackId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!response.ok) { const data = await response.json(); setMessage(data.error || "更新失败"); }
    setLoading(false);
    if (response.ok) router.refresh();
  }

  async function update(field: string, value: string | null) { await patch({ [field]: value }); }
  async function analyze() {
    setLoading(true); setMessage("");
    const response = await fetch(`/api/feedback/${feedbackId}`, { method: "POST" });
    const data = await response.json();
    if (!response.ok) setMessage(data.error || "分析失败"); else setMessage("AI 分析已更新");
    setLoading(false); router.refresh();
  }
  function handleStatusChange(nextStatus: string) {
    if (nextStatus === status) return;
    if (grouped) void update("status", nextStatus);
    else if (roadmapStatuses.includes(nextStatus)) setPendingStatus(nextStatus);
    else void update("status", nextStatus);
  }
  async function confirmStatus(choice: RoadmapSyncChoice) {
    if (!pendingStatus) return;
    const nextStatus = pendingStatus;
    setPendingStatus(null);
    await patch({ status: nextStatus, roadmapAction: choice });
  }

  if (analyzeOnly) return <div className="control-stack"><button className="button" onClick={analyze} disabled={loading}>{loading ? "分析中…" : "重新分析"}</button>{message && <small className="control-message">{message}</small>}</div>;
  return <><div className="control-stack"><button className="button secondary" onClick={analyze} disabled={loading}>{loading ? "分析中…" : "重新 AI 分析"}</button><div className="control-row"><select value={status} onChange={(event) => handleStatusChange(event.target.value)} disabled={loading}>{statusOptions.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}</select><select value={priority || ""} onChange={(event) => void update("priority", event.target.value)} disabled={loading}>{priorityOptions.map((item) => <option value={item.value} key={item.value}>{item.label}优先级</option>)}</select><select value={type} onChange={(event) => void update("type", event.target.value)} disabled={loading}>{typeOptions.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}</select></div>{grouped && <small className="control-message">状态由一级反馈统一管理</small>}{message && <small className="control-message">{message}</small>}</div><RoadmapSyncDialog open={Boolean(pendingStatus)} status={pendingStatus || "planned"} suggestedTitle={title} roadmapItems={roadmapItems} onCancel={() => setPendingStatus(null)} onConfirm={(choice) => void confirmStatus(choice)} /></>;
}
