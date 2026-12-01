# 目录职责

业务数据通过 Prisma 访问，按业务定义 repository 边界，不把 Prisma 类型暴露给前端。客户端由数据库模块创建，与 Better Auth 共用 pg 连接池，退出时先断开 Prisma，再关闭连接池。

列表显式选择必要字段，在 TypeScript 中转换日期和 bigint，不查询答案。分页总数和列表独立查询；并发增删时允许短暂差异。写入卡片和初始温习状态使用同一事务。

Prisma 模型位于 `backend/prisma/schema.prisma`。数据库结构仍由 `db/migrations/*.sql` 单独管理，不使用 Prisma Migrate 或 db push。
