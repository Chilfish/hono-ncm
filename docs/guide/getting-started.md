# 快速开始

## 环境要求

| 工具 | 版本 | 用途 |
|---|---|---|
| Bun | 1.4.4+ | 安装依赖、跑脚本 |
| Node.js | 20+ | 仅 `dev:node` 与 Node 部署时使用 |
| Wrangler | 4.x | 本地 workerd 与部署 |

Bun 版本锁定在 `package.json#packageManager`，CI 使用同一版本。

## 安装

```bash
git clone git@github.com:Chilfish/hono-ncm.git
cd hono-ncm
bun install
```

`bun install` 会执行 `prepare: lefthook install` 安装 Git 钩子。

## 本地开发

默认走 `wrangler dev`，运行环境是本地的 workerd，和线上一致：

```bash
bun run dev
curl 'http://localhost:8787/api'
```

如果只想用 Bun 直接跑，不启动 workerd：

```bash
bun run dev:node
```

两者的差别在于 Workerd 会严格校验运行时 API，能用 `wrangler dev` 跑通的代码基本可以确定线上可用。

## 环境变量

本地开发把变量写进 `.dev.vars`（已在 `.gitignore` 中）：

```ini
NCM_COOKIE=MUSIC_U=xxxxx
CACHE_TTL=43200
```

生产环境用 Worker 变量或 secret：

```bash
wrangler secret put NCM_COOKIE
```

| 变量 | 默认值 | 说明 |
|---|---|---|
| `NCM_COOKIE` | 空 | 登录态 Cookie，优先级高于请求头 |
| `CACHE_TTL` | `43200` | 响应缓存秒数，`0` 关闭 |
| `ANON_TOKEN_TTL` | `60` | 访客 token 内存缓存秒数 |

## 部署

```bash
bun run deploy
```

`wrangler.jsonc` 里的 `name`、`main`、`compatibility_date` 是部署的唯一配置来源。
构建检查用 `bun run build`，它执行 `wrangler deploy --dry-run` 并把产物写到 `dist/`。

## 第一次验证

```bash
bun run check
```

它依次执行类型检查、lint、测试覆盖率、平台检查、构建和文档检查。全绿说明脚手架可用。

## 下一步

- 日常命令与加接口： [usage.md](./usage.md)
- 分层与目录约定： [architecture.md](../engineering/architecture.md)
- Workers 运行时限制： [platform.md](../engineering/platform.md)
