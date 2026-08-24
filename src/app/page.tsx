import Link from "next/link";

export default function HomePage() {
  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand" href="/">
          <span className="brand-mark">F</span>
          FeedbackHub
        </Link>
        <nav className="nav">
          <Link href="/login">登录</Link>
          <Link className="button" href="/register">免费开始</Link>
        </nav>
      </header>

      <section className="hero">
        <div className="eyebrow">为小型 SaaS 团队而生</div>
        <h1>把散落的客户反馈，变成清晰的产品方向。</h1>
        <p>用一个公开链接收集反馈，再由 AI 自动提炼摘要、分类和优先级，让团队更快发现真正值得解决的问题。</p>
        <div className="hero-actions">
          <Link className="button" href="/register">创建你的空间</Link>
          <Link className="button secondary" href="/login">已有账号？登录</Link>
        </div>
      </section>

      <section className="feature-grid">
        <article className="feature-card"><div className="feature-icon">收</div><h3>一个链接收集反馈</h3><p>客户无需注册，打开链接就能提交 Bug、功能建议或使用问题。</p></article>
        <article className="feature-card"><div className="feature-icon">AI</div><h3>AI 自动整理重点</h3><p>从原始描述中提取摘要、类型、标签和处理建议，减少重复整理。</p></article>
        <article className="feature-card"><div className="feature-icon">路</div><h3>让进度对客户可见</h3><p>后续将通过公开 Roadmap 展示处理进度，减少来回沟通。</p></article>
      </section>
    </main>
  );
}
