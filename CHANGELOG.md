# Changelog

本项目的所有重要变更都记录在这里。格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)。

## Unreleased

### Changed

- 框架从 Nitro 换成 Hono，路由通过 `app.route()` 组合，handler 直接写在路由定义后。
- 部署目标从 Vercel 改为 Cloudflare Workers，`wrangler.jsonc` 是唯一部署配置；Node 入口单独放在 `src/server.ts`。
- 加密实现从 `crypto-js` + `node-forge` 换成 `@noble/ciphers` + `@noble/hashes` + BigInt。输出与旧实现逐字节一致，但不再依赖 Node 的 cipher。
- 请求层从 `ofetch` 换成 Web 标准 `fetch`，Cookie 与响应处理不再依赖 Node API。
- 访客 token 从文件缓存改为内存缓存，Workers 没有文件系统。
- 目录结构改为 `src/{lib,middleware,routes}`、`tests/{unit,component,testkit}`、`scripts/`、`docs/`。
- 包管理从 pnpm 换成 Bun，锁文件是 `bun.lock`。
- `typescript` 锁定 6.3.x 以下，因为 `typescript-eslint` 尚不支持 TS 7。

### Added

- 查询参数校验，失败返回带字段名的 400。
- 统一错误结构 `{ code, message }`，业务码与 HTTP 状态分开保留。
- GET 响应内存缓存，含 `Set-Cookie` 的响应不缓存，`X-Cache` 标记命中。
- 门禁脚本：`check:platform`（拦截 Node 运行时导入）、`check:docs`（链接与索引）、`build`（wrangler dry-run）。
- 文档体系：`docs/` 索引、指南、工程规范、接口参考、postmortem 与开发日志。
- 社区文件：`CONTRIBUTING.md`、`SECURITY.md`、`CODE_OF_CONDUCT.md`、issue 与 PR 模板。

### Removed

- Nitro、`ofetch`、`crypto-js`、`node-forge`、`lint-staged`、`simple-git-hooks`、`.vercelignore`。
- `routes/` 与 `utils/` 目录，内容并入 `src/`。
