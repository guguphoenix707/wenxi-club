# 结构与边界

- frontend/index.html：SPA 的 HTML 入口与基础元信息。
- frontend/src/main.tsx：React 挂载入口。
- frontend/src/router.tsx：React Router 的集中路由映射与错误边界。
- frontend/src/pages：今日总览、温习、添加题目、导入、统计、登录页面，以及错误、404 页面。登录页独立于应用壳。
- frontend/src/components：导航与展示组件。`components/ui` 是 shadcn 源文件，不改外观；产品主题写在 `components/common`，包装 `components/ui`。
- frontend/src/styles：全局设计变量与基础样式。
- frontend/src/features：业务模块，按实际功能逐步实现。
- frontend/src/lib/api：前端 HTTP 边界。
- backend/app/http：Nest 应用启动、依赖标记和统一错误响应。
- backend/app/common：健康检查。
- backend/app/cards：题目 Controller、Service、Repository、DTO、规范化及模块内依赖装配。
- backend/app/api：响应信封和第三方错误改写，不承载路由。
- backend/app/auth：AuthModule 负责认证依赖装配，包含 Better Auth 配置、Fastify 上的 `/api/auth`、会话守卫、邮箱验证码注册、微信资料映射与会话策略。
- backend/app/mail：事务邮件。五项腾讯云 SES 配置齐全时发信，否则本地写日志。
- backend/app/service：跨模块业务编排约定；题目编排位于 cards。
- backend/app/repository：公共用户数据访问；题目数据访问位于 cards。
- backend/app/database：DatabaseModule 统一管理连接池和 Prisma 生命周期。
- backend/prisma/schema.prisma：数据库模型映射，生成代码不提交；结构迁移仍由 db/ 管理。
- backend/app/contracts：公共契约约定；题目 DTO 与响应模型位于 cards/contracts。
- backend/app/ai：内部模型能力。
- backend/tests：服务测试。
- db：迁移与种子数据。
- eval：AI 评估。
- scripts：本地开发进程管理。

采用 npm workspaces，根目录维护唯一 package-lock.json。应用使用 Vite + React Router SPA，不依赖 Next.js、vinext、Sites 托管元数据或 Cloudflare 构建插件。产品介绍页以后独立在构建时生成静态 HTML。前后端通过 HTTP 隔离，不为占位模块引入 shared 包或模型 SDK。业务数据使用 Prisma，结构变更统一通过 SQL 迁移。

开发与本地预览由 Vite 代理 `/api`；生产环境托管 frontend/dist，由 Web 服务器代理 API 并配置页面路径回退，独立运行 Node.js 后端。

根 src/index.ts 是初始化前的 IDE 示例，保留但不参与当前构建，可在确认后删除。

环境仅分 Dev 与生产，分别使用 `.env.development` / `.env.production`（前端私有覆盖用对应 `.local`）。本地、测试与预览归 Dev；服务器归生产。Dev CI 与 Production 发布流水线分开，生产仅在默认分支验证通过后发布。具体命令见根 README。
