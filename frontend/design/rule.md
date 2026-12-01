# 前端编码约定

- 使用 TypeScript strict；避免 any、无解释的类型断言和忽略类型错误。类型描述真实数据与状态，不为了抽象增加复杂泛型。React 用具名导入，例如 `import { useState, type ComponentProps } from 'react'`。不写 `import * as React`。
- 页面负责组合与路由，复用组件负责展示，接口模块负责网络调用；不在页面内堆叠鉴权、数据转换和模型调用。
- 路由映射集中在 src/router，可按业务增加子路由，页面放在 src/pages
- CSS 全局文件维护设计变量与基础样式；组件局部样式优先 CSS Modules。沿用现有视觉，不引入默认组件库主题。谁渲染那块结构，样式就放在那个组件里。父组件不写后代选择器改子组件内部，也不给子组件加原型里没有的尺寸限制。标签按文字在页面里的角色选：不照搬原型标签，条目名称不是新章节就不用标题标签。
- 不修改 `components/ui` 源文件，避免和 shadcn 上游难以区分。改默认样式：新增 CSS 再引入，或在 `components/common/` 包装 `components/ui/`。页面引用 `common`，不直接改 `ui`。`styles/shadcn.css` 只做 token 映射。
- `components/common` 的类名以品牌前缀 `bread-` 开头，原则上不靠 shadcn 的 `data-slot` 写样式。根类是 `bread-` 加组件名，如 `.bread-button`、`.bread-input`；零件接在后面，如 `.bread-input-label`。
- 外部 `className` 只拼接，用已有的 `cn`，不在 JS 里按变体拼类名：`className={cn('bread-button', className)}`。条件类名写成 `cn({ 'bread-button-active': active }, className)`。变体和尺寸放在 `data-variant`、`data-size`，样式写成 `.bread-button[data-variant="default"]`。尺寸统一用 `components/common/size.ts` 的 `Size`：`xs`、`s`、`m`、`l`、`xl`。还没有样式的档位先不补。
- 有明确业务收益时才引入三方包。已有依赖能完成的事，不再引入第二个库。
- 异步界面明确处理加载、失败、空态；支持键盘操作、可访问标签和响应式布局。请求进行中的界面用 `SpinnerContainer`，`loading` 用请求库的 `isPending`。页面不写 `busy`、`pending` 或 `ready` 去禁用输入、改按钮文案。
- 不在浏览器调用需要私密密钥的模型 API。接口成功时直接使用 `data`，不在前端按字段写 `typeof` 复述；用到缺失字段时让调用处报错。不默默修正后端业务数据。
- 错误文案由后端放在 `err.message`。前端不按 `code` 另备文案表，`code` 原样放在 `ApiError` 上，调用方自行匹配。读不到 `message` 时用 `src/constants/error-messages.ts` 里的兜底句。通知里的错误提示也放在这个常量文件。
- `src/lib/api` 的 `requestJson` 是唯一的响应入口。`code` 为 0 时返回 `data`。业务失败 reject `ApiError`。超时 reject `TimeoutError`，其他网络失败 reject `NetworkError`。这三种失败由 `requestJson` 弹出错误通知，页面不必再显示同一句。业务方法直接返回要消费的数据，不判断成功标记。`requestJson` 默认 POST，并带 cookie 和 `Content-Type: application/json`。读接口传 `method: 'GET'`。具体方法不传 header，也不重复写 POST 和凭证。
- 避免重复定义稳定接口；仅抽取真实共享的内容，优先组合，不强制继承。
- 完成后运行 lint、typecheck 和 build；交互变更补充必要的实际验证，不为纯文档或目录占位编写形式化测试。
