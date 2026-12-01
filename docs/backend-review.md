# 后端结构审查

参考 `/Users/xin/WebstormProjects/class/backend`，采用明确模块依赖、具名 Service、显式数据选择和返回转换。此处只记录最终状态。

## 模块和存储

- 根模块组合 Database、Auth、Common、Cards。数据库模块唯一负责连接池和 Prisma 的生命周期。
- 题目 Controller、Service、Repository、DTO 和转换位于 cards；token 归属各自模块。CardsModule 的动态入口保留配置数据库与测试替身能力，Service 由 Nest 直接实例化。
- 普通数据访问使用 Prisma；锁的原生 SQL 隔离在 database/key-lock。仅识别已知题目标题唯一约束，其他数据库错误不伪装成重复题目。
- SQL 仍是唯一数据库迁移入口，Prisma Migrate 与 CASL 暂缓。

## 参数与响应

- DTO 统一完成字段转换、默认值和校验；只有一次全局参数校验。显式携带 DTO 元数据兼容 tsx 与编译运行。
- 参数校验统一返回 400/40000，保留校验器提供的具体文案，无提示时兜底“请求参数不正确”；不按字段名分支。业务失败仍由业务层声明。
- 删除纯类型别名 create-card.ts，Service 直接使用 CreateCardDto；删除 normalizeCreateCard。列表仅保留筛选文字与跨字段偏移量处理。
- Swagger 使用具名响应 DTO 继承公共成功信封，各响应只声明 data 类型。Controller 直接使用 ApiOkResponse({ type })，删除 successResponseSchema 与 ApiSuccessResponse；错误信封统一声明。
- 文档位于 /api/docs 和 /api/docs-json，包含 Cookie 鉴权及必要的 Better Auth 手工路由说明。

## 认证与 HTTP

- 不启用 Cookie 会话缓存；SessionService 直接检查 Better Auth 返回的 user.status，不重复查询用户表。
- getSession 返回的续期/清除 Cookie 由 Guard 转发。仅认证 401/403 转为未登录，其他异常上抛。
- AuthHttp 与业务接口共用异常转换，已声明的业务错误保留文案和状态，未知异常仅在服务端记录内部信息。
- OTP 验证与消费分开，正确验证码在注册事务内消费，失败回滚可重试；错误尝试在邮箱锁内持久化。
- createKeyLock 封装 PostgreSQL advisory lock，不是自研锁算法。独立连接池避免持锁等待耗尽业务连接池。
- 路由存在性和 405/Allow 使用 Fastify 匹配参数与通配路径；不自行实现业务路由分发。

验证覆盖数据库事务、会话续期/撤销、锁竞争和释放、校验单次执行、错误映射和文档结构。未覆盖真实微信回调、SES 投递、负载性能；未新增停用管理入口。
