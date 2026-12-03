# 温习社 · 生产工程

参考原型 `/Users/xin/Documents/wenxi-house` 初始化的独立生产工程骨架，使用 React / TypeScript + Node.js；npm workspaces 统一依赖。

## 架构决策

- 应用：Vite + React Router SPA，承载今日总览、添加题目、温习、统计等应用内功能。
- 产品介绍页：单独在构建时生成静态 HTML，部署到公开地址。
- 后端：独立 Node.js API，统一承载业务，供 Web 和未来小程序使用。

产品介绍页的搜索收录需求由介绍页自身解决，不因此将应用内页面改为 Next.js。

当前应用已使用 Vite + React Router，路由映射集中在 `frontend/src/router.tsx`。产品介绍页尚未实现。

## 开始开发

需要 Node.js 24（可执行 `nvm use`）。

```sh
npm ci
npm run dev
```

前端 http://localhost:3000，后端 http://127.0.0.1:3001。默认配置无需环境文件即可启动健康检查和 `/login` 页。邮箱登录需要 PostgreSQL，参考 `backend/.env.development.example`。微信为可选，凭据成对配置后登录页才展示。本地库：`npm run db:up`，迁移：`npm run db:migrate`。开发与本地预览时，Vite 将同源 `/api` 请求转发到后端。`BETTER_AUTH_URL` 必须是浏览器源 `http://localhost:3000`。

```sh
npm run check
npm run build
# 本地预览构建结果，需要另行启动后端
npm run start:backend
npm run preview
```

`npm run dev:frontend`、`npm run dev:backend` 可单独启动服务。`npm start` 是本地预览的兼容入口，不用于生产部署。

生产环境托管 `frontend/dist` 静态资源，并单独运行 Node.js 后端；由 Web 服务器将 `/api` 请求转发至后端，将应用页面路径回退到 `index.html`。配置示例见 [frontend/README.md](frontend/README.md)。

## 当前范围

已实现五个业务页面入口、独立 `/login`（邮箱密码登录与验证码注册，微信可选）、单题添加、响应式导航、错误/加载/404 边界、API 健康检查、Better Auth 会话、鉴权四表和卡片表迁移、配置校验、进程退出处理、类型检查和基础服务测试。温习、导入、统计页面仍待接入；未复制原型模拟记录。现有业务页不加登录拦截，也没有登出按钮。

单题添加会写入当前用户的 `cards` 与 `card_review_states`。温习算法、题目的查询修改删除、导入、统计、AI、支付和上线配置尚未实现。验证码在配齐腾讯云 SES 后发送，本地未配置时写日志。微信开放平台通常不接受 `localhost` 回调域，没有已登记域名时不能完成真实扫码。本工程是生产开发起点，不代表已经可上线运营。

结构见 [docs/project-structure.md](docs/project-structure.md)，长期约定见 [docs/contracts.md](docs/contracts.md)，协作约定见 [AGENTS.md](AGENTS.md)。

## Dev 与生产

仅有两套应用环境：本地开发、测试和本地预览使用 Dev（`NODE_ENV=development`）；发布到服务器使用生产（`NODE_ENV=production`）。前端对应 Vite 的 `development` / `production` mode；构建优化由构建工具负责。

| 用途 | Dev | 生产 |
| --- | --- | --- |
| 后端配置 | `backend/.env.development` | `backend/.env.production` |
| 前端配置（可选） | `frontend/.env.development.local` | `frontend/.env.production.local` |
| 构建 | `npm run build` | `npm run build:production` |
| 启动编译后的 API | `npm run start:backend` | `npm run start:production` |
| 数据库迁移 | `npm run db:migrate` | `npm run db:migrate:production` |
| 流水线 | `.github/workflows/ci.yml`（Dev CI） | `.github/workflows/production.yml`（Production） |
| Swagger | 开放 | 不生成、不注册路由 |

分别从同目录的 `.env.development.example`、`.env.production.example` 复制配置。真实配置不提交；生产命令要求生产文件存在，不回退读取 Dev 或旧 `.env`。前端生产请求使用同源 `/api`，凭证只放后端。

Dev CI 对推送、PR 和手动触发执行迁移、检查与 Dev 构建。只有默认分支的推送或手动 Dev CI 成功后，Production 流水线才发布对应的已验证提交；PR 和其他分支不发布。两套流水线分别使用 GitHub Environments `dev`、`production`。SSH 配置放在 `production` Environment Secrets（兼容现有仓库 Secrets）；生产构建单独安装构建所需依赖。

服务器初始化使用 `deploy/bootstrap.sh`，生成独立生产配置。升级旧服务器时，发布脚本将已有 `backend/.env` 迁为 `.env.production`，保留凭证，并更新 systemd 服务。同步代码不会覆盖服务器生产配置，也不会上传本地真实配置。运行环境的数据库、邮件和第三方凭证分别配置，不在两个环境间复制。
