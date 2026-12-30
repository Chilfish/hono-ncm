# hono-ncm

网易云音乐 API 的 Hono 实现。只实现用到的接口，逆向逻辑全部来自 [Binaryify/NeteaseCloudMusicApi](https://github.com/Binaryify/NeteaseCloudMusicApi)，这里用 [Hono](https://hono.dev/) 重写了一遍。

运行在 Cloudflare Workers 上，也可以跑在 Node 与 Bun。源码不依赖任何 Node 内置模块，加密算法是纯 JavaScript 实现。

## Features

- **平台无关** — 只用 Web 标准（`fetch`、`crypto.getRandomValues`、`TextEncoder`），`src/` 里没有 `node:*` 运行时导入，`bun run check:platform` 会拦住违规写法。
- **纯 JS 加密** — weapi / eapi / linuxapi 与 RSA 公钥加密基于 `@noble/ciphers`、`@noble/hashes` 和 BigInt 实现，不依赖 OpenSSL 或 Node 的 cipher。
- **Hono 路由** — 路由文件即应用片段，通过 `app.route()` 挂载；handler 直接写在路由定义后，保留路径与查询参数的类型推导。
- **查询参数校验** — `@hono/zod-validator` 统一返回 `{ code: 400, message }`，错误信息带字段名。
- **统一错误结构** — 上游业务码与 HTTP 状态分开保留；错误响应带 `requestId`，与 `X-Request-Id` 和服务端结构化日志一致，见 [docs/reference/api.md](./docs/reference/api.md)。
- **响应缓存** — GET 响应按「方法 + 完整 URL」缓存在内存中，含 `Set-Cookie` 的响应不缓存。

## Requirements

| Tool | Version |
|---|---|
| Bun | 1.4.4+ |
| Node.js | 20+ |
| Wrangler | 4.x（部署与本地开发） |

## Install

```bash
bun install
```

## Quick start

```bash
bun run dev          # wrangler dev，跑在本地 workerd
curl 'http://localhost:8787/playlist/track/all?id=24381616&limit=2'
```

用 Node 运行（不使用 workerd）：

```bash
bun run dev:node
```

## Commands

| Command | Description |
|---|---|
| `bun run dev` | `wrangler dev`，本地 workerd |
| `bun run dev:node` | 用 Bun 直接跑 `src/server.ts` |
| `bun run deploy` | `wrangler deploy` |
| `bun run build` | `wrangler deploy --dry-run`，产物落到 `dist/` |
| `bun run typecheck` | `tsc --noEmit` |
| `bun run lint` | ESLint with fixes |
| `bun run lint:check` | ESLint without fixes |
| `bun run test` | Run the test suite once |
| `bun run test:coverage` | Run tests with v8 coverage |
| `bun run check` | Full gate（类型 + lint + 测试 + 平台检查 + 构建 + 文档） |
| `bun run check:platform` | 检查 `src/` 里没有 Node 内置模块的运行时导入 |
| `bun run check:docs` | 检查文档链接、索引登记与脚本名 |

## Configuration

配置通过环境变量或 Worker 变量提供，见 [wrangler.jsonc](./wrangler.jsonc)：

| Variable | Default | Description |
|---|---|---|
| `NCM_COOKIE` | 空 | 登录态 Cookie，优先级高于请求头里的 Cookie |
| `CACHE_TTL` | `43200` | 响应缓存秒数，`0` 关闭 |
| `ANON_TOKEN_TTL` | `60` | 访客 token 的内存缓存秒数 |
| `PORT` | `3000` | 仅 Node 入口使用 |

## Layout

```
src/
  index.ts            Worker 入口，默认导出 app
  server.ts           Node / Bun 入口，通过 @hono/node-server 启动
  app.ts              应用装配：中间件、错误处理、路由挂载、文档端点
  config.ts           环境变量读取
  types.ts            Bindings 与上下文类型
  lib/                请求层与加密，全部平台无关
  middleware/         缓存、错误、校验
  routes/             按资源拆分的 Hono 子应用
  schemas/            Zod schema，同时用于校验与 OpenAPI 生成
  openapi/            llms.txt 内容
tests/
  unit/               纯函数与模块，不依赖 IO
  component/          路由与中间件，用 fetch 桩替换上游
  testkit/            测试装配与桩
scripts/              门禁脚本
docs/                 项目文档，索引见 docs/README.md
```

## Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/` | 重定向到 `/api` |
| `GET` | `/api` | 健康检查 |
| `GET` | `/user/anon-token` | 注册匿名账号并下发 Cookie |
| `GET` | `/user/record?uid=&type=` | 播放记录，`type=1` 为最近一周，附带 `summary` 统计 |
| `GET` | `/user/record/trends?uid=` | 最近一周与全部时间的统计对比 |
| `GET` | `/user/playlist?uid=&limit=&offset=` | 用户创建与收藏的歌单 |
| `GET` | `/playlist/detail?id=` | 歌单基本信息 |
| `GET` | `/playlist/track/all?id=&limit=&offset=&s=` | 歌单内全部歌曲，附带歌单基本信息 |
| `GET` | `/song/detail?ids=` | 批量获取歌曲详情 |
| `GET` | `/song/lyric?id=` | 获取歌词 |
| `GET` | `/openapi.json` | OpenAPI 3.1 规范 |
| `GET` | `/doc` | Swagger UI 交互文档 |
| `GET` | `/llms.txt` | 面向 Agent 的入口，按 [llmstxt.org](https://llmstxt.org/) 规范手写 |

完整参数与响应结构见 [docs/reference/api.md](./docs/reference/api.md)。

## Documentation

- [docs/README.md](./docs/README.md) — 文档索引与阅读时机
- [docs/guide/getting-started.md](./docs/guide/getting-started.md) — 本地开发、部署与配置
- [docs/engineering/architecture.md](./docs/engineering/architecture.md) — 分层、依赖方向、平台约束
- [docs/engineering/code-style.md](./docs/engineering/code-style.md) — naming、imports、errors
- [docs/engineering/testing.md](./docs/engineering/testing.md) — 测试分层与覆盖率
- [docs/reference/api.md](./docs/reference/api.md) — 接口与响应契约

## Credentials

代码不内置任何账号。需要登录态时用 `NCM_COOKIE` 环境变量提供，不要提交到仓库：

```bash
wrangler secret put NCM_COOKIE
```

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md). Report security issues through [SECURITY.md](./SECURITY.md).

## License

[MIT](./LICENSE)
