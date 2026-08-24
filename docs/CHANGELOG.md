# 变更记录

## v0.4.0-feedback-hierarchy-sync — 2026-08-23

### 新增

- 新增反馈层级：一级反馈目录、二级原始反馈和独立反馈。
- 新增 AI 语义重复候选识别、置信度展示和人工合并处理。
- 新增反馈总览、待处理页面和一级反馈详情页。
- 首页反馈总数和待处理统计卡片变为可点击入口。
- 一级反馈状态与二级反馈状态同步。
- 反馈和 Roadmap 支持双向状态同步确认，可关联已有或新建 Roadmap 项目。

### 数据库

- 新增 `supabase/migrations/003_feedback_hierarchy_sync.sql`。
- 新增 `feedback_groups` 表和反馈层级、重复候选、Roadmap 关联字段。
- 保留所有既有反馈和 Roadmap 数据，历史反馈默认视为独立反馈。

## v0.3.0-public-roadmap — 2026-08-22

### 新增

- `roadmap_items` 数据表、索引、更新时间触发器和 Row Level Security。
- 后台 Roadmap 管理页：新增、编辑标题、编辑说明、修改状态和删除。
- 公开 Roadmap 页面：计划中、开发中、已完成三列展示。
- 后台首页、后台导航和公开反馈页增加 Roadmap 入口。
- Roadmap 项目在修改后立即同步到公开页面。

### 数据库

- 在已执行 `001_feedback_mvp.sql` 的基础上，再执行 `supabase/migrations/002_roadmap_mvp.sql`。

### 下一版本建议

- `v0.4.0-feedback-roadmap-link`：把多条客户反馈关联到 Roadmap 项目，并显示反馈数量。

## v0.2.1-public-link-diagnostics — 2026-08-22

### 修改

- 增加 `/feedback/[slug]` 到 `/f/[slug]` 的兼容跳转。
- 优化公开链接失效时的错误提示和排查说明。

## v0.2.0-feedback-ai-mvp — 2026-08-22

### 新增

- 反馈收集、AI 分析、后台列表和详情页。

## v0.1.0-auth-mvp — 2026-08-21

### 新增

- 中文首页、邮箱注册、登录、登录态保护和退出登录。
