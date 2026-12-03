# 目录职责

PostgreSQL 16。`migrations/` 放版本化 SQL，`seeds/` 放脱敏开发数据。不在应用启动时改表。

本地库：

```sh
npm run db:up
```

复制 `backend/.env.development.example` 为 `backend/.env.development` 后执行迁移：

```sh
npm run db:migrate
```

服务器仅使用 `backend/.env.production`，执行 `npm run db:migrate:production`；不能用 Dev 迁移命令操作生产库。

脚本按文件名顺序执行 `db/migrations/*.sql`，并在 `schema_migrations` 记录已执行版本。已有 Better Auth 四张表，以及单题添加使用的 `cards`、`card_review_states`。`user_settings` 和 `review_logs` 尚未建立。

## Prisma 数据访问

`backend/prisma/schema.prisma` 映射已有表与字段，不改变表名或数据。Prisma Client 只负责业务数据访问，Better Auth 保持现有适配方式；连接池统一由 DatabaseModule 管理。

**唯一结构迁移入口仍是 `npm run db:migrate`。** 不运行 `prisma migrate`、`db push` 或重置数据库。已有 `schema_migrations` 就是迁移基线，无需建立第二套迁移历史。SQL 中的检查约束和函数继续保留，Prisma 模型不能完整替代这些约束。

结构变更顺序：新增 SQL 迁移 → 更新 Prisma 模型映射 → 在开发库应用迁移 → `npm run prisma:generate -w backend` → 验证。生成代码位于 `backend/app/generated/prisma`，不提交；dev、typecheck、test、build 会自动生成。生成客户端不需要数据库连接。

Prisma 用关系数组映射温习状态的复合归属外键；数据库的 `card_id` 主键仍保证每题最多一个状态，不新增冗余唯一约束。
