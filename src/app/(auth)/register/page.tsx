"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setSuccess("");
    if (password !== confirmPassword) { setError("两次输入的密码不一致。"); return; }
    setLoading(true);
    const origin = window.location.origin;
    const { data, error: signUpError } = await createClient().auth.signUp({
      email, password, options: { emailRedirectTo: `${origin}/auth/callback?next=/dashboard` },
    });
    if (signUpError) {
      console.error("Supabase sign-up error:", signUpError);
      setError(`注册失败：${signUpError.message}`);
      setLoading(false);
      return;
    }
    if (data.session) { router.push("/dashboard"); router.refresh(); return; }
    setSuccess("注册成功！请查收邮箱并点击确认链接，然后再登录。"); setLoading(false);
  }

  return <main className="auth-page"><div className="auth-wrap">
    <div className="auth-header"><Link className="brand" href="/"><span className="brand-mark">F</span>FeedbackHub</Link><h1>创建账号</h1><p>几分钟内建立你的反馈整理空间。</p></div>
    <form className="auth-card" onSubmit={handleSubmit}>
      {error && <p className="form-error">{error}</p>}
      {success && <p className="form-success">{success}</p>}
      <div className="field"><label htmlFor="email">邮箱</label><input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></div>
      <div className="field"><label htmlFor="password">密码</label><input id="password" type="password" autoComplete="new-password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="至少 6 位字符" /></div>
      <div className="field"><label htmlFor="confirm-password">确认密码</label><input id="confirm-password" type="password" autoComplete="new-password" required minLength={6} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="再次输入密码" /></div>
      <button className="button full" type="submit" disabled={loading}>{loading ? "创建中…" : "创建账号"}</button>
    </form>
    <div className="auth-footer">已经有账号？ <Link href="/login">直接登录</Link></div>
  </div></main>;
}
