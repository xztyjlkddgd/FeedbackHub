"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true); setError("");
    const { error: signInError } = await createClient().auth.signInWithPassword({ email, password });
    if (signInError) { setError("登录失败，请检查邮箱和密码是否正确。"); setLoading(false); return; }
    router.push("/dashboard"); router.refresh();
  }

  return <main className="auth-page"><div className="auth-wrap">
    <div className="auth-header"><Link className="brand" href="/"><span className="brand-mark">F</span>FeedbackHub</Link><h1>欢迎回来</h1><p>登录后开始整理你的客户反馈。</p></div>
    <form className="auth-card" onSubmit={handleSubmit}>
      {error && <p className="form-error">{error}</p>}
      <div className="field"><label htmlFor="email">邮箱</label><input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></div>
      <div className="field"><label htmlFor="password">密码</label><input id="password" type="password" autoComplete="current-password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="至少 6 位字符" /></div>
      <button className="button full" type="submit" disabled={loading}>{loading ? "登录中…" : "登录"}</button>
    </form>
    <div className="auth-footer">还没有账号？ <Link href="/register">创建账号</Link></div>
  </div></main>;
}
