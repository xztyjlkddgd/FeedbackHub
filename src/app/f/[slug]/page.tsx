import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PublicFeedbackForm } from "./public-feedback-form";

export default async function PublicFeedbackPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug: rawSlug } = await params;
  let slug = rawSlug;
  try { slug = decodeURIComponent(rawSlug); } catch { /* keep the original slug for the lookup */ }
  const supabase = await createClient();
  const { data: project, error } = await supabase.from("projects").select("name,public_slug").eq("public_slug", slug).eq("public_enabled", true).maybeSingle();
  if (error) console.error("Public feedback project lookup failed", { code: error.code, message: error.message });
  if (!project) notFound();
  return <main className="public-page"><header className="public-topbar"><Link className="brand" href="/"><span className="brand-mark">F</span>FeedbackHub</Link><nav className="public-nav"><Link href={`/roadmap/${project.public_slug}`}>查看 Roadmap</Link></nav></header><section className="public-card"><div className="public-kicker">{project.name}</div><h1>你希望我们改进什么？</h1><p className="public-intro">你的反馈会直接送到产品团队，帮助我们把时间花在最重要的问题上。</p><PublicFeedbackForm projectSlug={project.public_slug} /></section><p className="public-footnote">Powered by FeedbackHub</p></main>;
}
