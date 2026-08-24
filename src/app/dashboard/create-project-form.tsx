"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export function CreateProjectForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setLoading(true);
    const response = await fetch("/api/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
    const data = await response.json();
    if (!response.ok) { setError(data.error || "创建失败"); setLoading(false); return; }
    router.refresh();
  }
  return <form className="inline-form" onSubmit={submit}><input value={name} onChange={(event) => setName(event.target.value)} placeholder="例如：我的 SaaS 产品" required maxLength={80} /><button className="button" disabled={loading}>{loading ? "创建中…" : "创建项目"}</button>{error && <span className="inline-error">{error}</span>}</form>;
}
