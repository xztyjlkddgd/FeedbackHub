# FeedbackHub

面向小型 SaaS 团队的 AI 客户反馈整理平台。

## 当前版本

`v0.4.0-feedback-hierarchy-sync`

当前包含：账号认证、项目创建、公开反馈链接、反馈收集、AI 分析、反馈层级处理、反馈总览、待处理工作台、后台反馈管理和公开 Roadmap 双向状态同步。

## 配置和运行

### 1. 配置 Supabase

复制 `.env.example` 为 `.env.local`，填写 Supabase URL、anon key 和 OpenAI 兼容接口配置。然后在 Supabase Authentication → URL Configuration 中加入：

```text
http://localhost:3000/auth/callback
```

### 2. 执行数据库脚本

在 Supabase SQL Editor 中按顺序执行：

1. `supabase/migrations/001_feedback_mvp.sql`
2. `supabase/migrations/002_roadmap_mvp.sql`
3. `supabase/migrations/003_feedback_hierarchy_sync.sql`

### 3. 启动项目

```text
pnpm install --ignore-scripts
pnpm dev
```

浏览器打开 `http://localhost:3000`。

## Roadmap 测试流程

1. 登录后打开 `/dashboard`。
2. 点击“管理 Roadmap”。
3. 新增以下三条项目：

   - 支持批量导出订单 — 计划中
   - 优化移动端体验 — 开发中
   - 新增团队邀请功能 — 已完成

4. 点击“打开公开 Roadmap”。
5. 确认三条项目分别出现在“计划中”“开发中”“已完成”三列。
6. 返回后台，修改项目标题或说明，刷新公开 Roadmap，确认内容同步。
7. 修改状态，确认项目移动到对应列。
8. 删除一条项目，确认公开页面同步消失。
9. 打开公开反馈页，点击“查看 Roadmap”，确认能进入公开 Roadmap。
10. 在无痕窗口打开公开 Roadmap，确认无需登录即可查看。

## 反馈和 AI 测试

1. 在公开反馈页提交一条反馈。
2. 返回后台查看反馈详情。
3. 确认 AI 摘要、分类、优先级、标签和建议能够显示。
4. 修改反馈状态、类型或优先级，刷新后确认保存。

## v0.4.0 层级和同步测试

1. 确认服务端配置了 `SUPABASE_SERVICE_ROLE_KEY`，并提交两条语义相似的反馈。
2. 打开 `/dashboard/feedback/pending`，选择“与指定反馈合并生成新的一级反馈”。
3. 确认两条反馈都显示在新的一级反馈下，一级标题和需求概括由 AI 生成。
4. 再提交第三条相似反馈，选择“合并到已有一级反馈”。
5. 对另一条新反馈选择“保持独立反馈”，确认它保留为独立反馈。
6. 点击首页“反馈总数”和“待处理”，确认分别进入 `/dashboard/feedback` 和 `/dashboard/feedback/pending`。
7. 在反馈总览测试状态、类别筛选，并确认一级摘要不计入反馈总数。
8. 修改一级反馈状态，确认所有二级反馈状态同步，且不会重新 AI 分析。
9. 在反馈或一级反馈详情页测试关联已有 Roadmap、创建 Roadmap 和不关联。
10. 在 Roadmap 管理页修改关联项目状态，分别测试同步反馈和不同步反馈。
11. 无痕窗口打开公开 Roadmap，确认未登录用户不能进入后台。

## 注意事项

- 必须按顺序执行 `001_feedback_mvp.sql`、`002_roadmap_mvp.sql`、`003_feedback_hierarchy_sync.sql`。
- `SUPABASE_SERVICE_ROLE_KEY` 只能放在服务端环境变量中，用于自动查重读取当前项目历史反馈，不能暴露到客户端。
- `anon key` 可以放在 `.env.local`，但不要使用或暴露 `service_role` key。
- 如果使用其他 OpenAI 兼容服务，只需替换 `OPENAI_API_BASE_URL` 和 `OPENAI_MODEL`。

## 给后续 agent 的入口

请先阅读：

- `docs/PROJECT_MEMORY.md`
- `docs/CHANGELOG.md`
- `docs/versions/v0.3.0-public-roadmap.md`
- `docs/versions/v0.4.0-feedback-hierarchy-sync.md`
