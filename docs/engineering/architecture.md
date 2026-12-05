# 架构

## 目标

这是个只覆盖少量接口的网易云音乐 API 代理。默认形状是 **一个 Worker 入口、零 Node 运行时依赖、平台无关**，需要时再扩展。

## 分层

```
src/index.ts         Worker 入口，默认导出 app
src/server.ts        Node / Bun 入口，只用于本地与 Node 部署
src/app.ts           装配层：中间件、错误处理、路由挂载
src/routes/*.ts      按资源拆分的子应用
src/middleware/      缓存、错误、校验
src/lib/             请求层与加密
src/config.ts        环境变量读取
src/types.ts         Bindings 与上下文类型
```

依赖方向单向：

```
index.ts / server.ts  ->  app.ts  ->  routes  ->  lib
                              \->  middleware
```

- `lib/` 不导入 `routes/`、`middleware/`、`app.ts`。
- `middleware/` 不导入 `routes/`。
- `app.ts` 是唯一把路由挂到具体路径的地方。

## 入口边界

| 文件 | 被谁使用 | 约束 |
|---|---|---|
| `src/index.ts` | Cloudflare Workers | 只做导出，不能有副作用 |
| `src/server.ts` | Node / Bun | 可以用 `node:*` 与 `process` |

`@hono/node-server` 只在 `server.ts` 里导入，因此不会进入 Worker 产物。`src/index.ts` 里不能 `import` 任何 `node:*`。

## 平台无关

构建目标是 Workers，因此：

- 源码只用 Web 标准：`fetch`、`crypto.getRandomValues`、`TextEncoder`、`btoa` / `atob`。
- 加密不用 Node 内置 cipher：`createCipheriv` 在 workerd 里不可用。实现见 [platform.md](./platform.md)。
- 类型层面可以引用 `node:*` 类型（`import type`），运行时不行。`bun run check:platform` 会拦住运行时导入。
- 本地 `bun run dev` 用 workerd，能跑通就基本等于线上可跑。

## 响应边界

- `routes/` 只负责「校验参数 → 请求上游 → 整理响应」，不做缓存与错误格式化。
- 缓存与错误处理在 `middleware/`，通过 `app.use()` 与 `app.onError()` 统一挂载。
- 上游响应结构在 `lib/request.ts` 收敛成 `NcmResponse<T>`，见 [api.md](../reference/api.md)。

## 扩展

| 需求 | 做法 |
|---|---|
| 加一组接口 | 新建 `src/routes/<resource>.ts`，在 `app.ts` 里 `app.route()` 挂载 |
| 加一个上游加密方式 | 在 `lib/crypto.ts` 新增函数，在 `lib/request.ts` 的 `switch` 里加分支 |
| 换缓存后端 | 只改 `middleware/cache.ts`，例如接入 Workers KV |
| 加新的部署目标 | 新增入口文件，保持 `app.ts` 不变 |
