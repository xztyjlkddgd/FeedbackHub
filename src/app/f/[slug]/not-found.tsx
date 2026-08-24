import Link from "next/link";

export default function PublicFeedbackNotFound() {
  return <main className="public-page"><header className="public-topbar"><Link className="brand" href="/"><span className="brand-mark">F</span>FeedbackHub</Link><span className="powered-by">客户反馈</span></header><section className="public-card public-error-card"><div className="error-code">404</div><h1>这个反馈链接暂时不可用</h1><p className="public-intro">可能是链接复制不完整、项目已关闭，或者你还没有在当前 Supabase 项目中执行数据库脚本。</p><Link className="button" href="/">返回首页</Link></section></main>;
}
