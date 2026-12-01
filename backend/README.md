# 后端

Node.js 24 + TypeScript ESM，HTTP 使用 NestJS 12 和 Fastify。dev 使用 tsx，build 使用 tsc 输出 dist，生产启动运行编译后的 JS。

根目录 `npm run dev:backend`；默认绑定 127.0.0.1:3001。复制 `.env.example` 为 `.env` 配置。容器运行时设置 `HOST=0.0.0.0`。

已实现：

- `GET /api/health`
- 配置齐全时的 Better Auth 邮箱注册/登录（`/api/auth/*`）
- 可选的微信网站登录
- `POST /api/cards`：当前会话用户添加一道卡片，并写入新卡的温习状态

登录需要 PostgreSQL，以及 `BETTER_AUTH_URL` 指向浏览器源。微信凭据可选。缺核心配置时健康检查仍可用，`/api/auth/*` 和 `POST /api/cards` 返回 503，code 为 40100。进程启动不执行迁移。验证码邮件在腾讯云 SES 五项配置齐全时发送；本地未配置时写日志。生产环境未配齐则发信失败。
