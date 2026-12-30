# Changelog

本项目的所有重要变更都记录在这里。格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)。

## Unreleased

### 下游调用方注意

- 错误响应体新增 `requestId`，所有响应新增 `X-Request-Id` 响应头。原有 `code`、`message` 字段不变，可直接用于报障时对照服务端日志。
- 未登录或上游业务失败时的 HTTP 状态有修正：上游返回成功业务码 `200` 但缺少数据时不再返回 500，`/playlist/track/all` 按 404 回退，歌单详情缺少 `trackIds` 返回 502。
- 新增 `GET /playlist/detail?id=`、`GET /user/playlist?uid=`、`GET /user/record/trends?uid=`、`GET /song/detail?ids=`、`GET /song/lyric?id=`；`/playlist/track/all` 的 `data` 新增 `playlist` 元信息；`/user/record` 的 `data` 新增 `summary` 聚合统计。都是新增字段，不影响现有字段的解析。
- 歌曲专辑封面与歌单封面统一为 https，并新增 `picUrlSmall` / `picUrlMedium` / `picUrlLarge`（歌单为 `coverImgUrlSmall` / `coverImgUrlMedium` / `coverImgUrlLarge`）字段。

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
- 统一错误结构 `{ code, message, requestId }`，业务码与 HTTP 状态分开保留；所有响应带 `X-Request-Id` 响应头。
- 结构化访问日志与错误日志（`request.completed` / `request.error`，JSON 输出），可在 Cloudflare Workers Logs 里按 `requestId`、`path`、`message` 检索。
- `GET /playlist/detail?id=`：返回歌单名称、封面、简介、播放量、标签、创建者等元信息。
- `GET /user/playlist?uid=&limit=&offset=`：返回用户创建与收藏的歌单摘要。
- `GET /user/record/trends?uid=`：同时返回最近一周与全部时间的聚合统计。
- `GET /song/detail?ids=`：批量获取歌曲详情，最多 500 个 id。
- `GET /song/lyric?id=`：获取原文、翻译、罗马音歌词与歌词贡献者。
- `/playlist/track/all` 响应附带 `playlist` 元信息；`/user/record` 响应附带 `summary` 统计（总播放次数、估算收听时长、热门歌手与专辑前 5）。
- 歌曲与歌单封面统一为 https，并补齐 `small` / `medium` / `large` 多尺寸地址。
- 请求上下文中间件：优先复用 `cf-ray` 作为请求 id，其他运行时生成 UUID。
- GET 响应内存缓存，含 `Set-Cookie` 的响应不缓存，`X-Cache` 标记 `HIT` / `MISS` / `REFRESH`；请求头 `Cache-Control: no-cache` 可强制回源并刷新当前 isolate 缓存。
- 门禁脚本：`check:platform`（拦截 Node 运行时导入）、`check:docs`（链接与索引）、`build`（wrangler dry-run）。
- 文档体系：`docs/` 索引、指南、工程规范、接口参考、postmortem 与开发日志。
- 社区文件：`CONTRIBUTING.md`、`SECURITY.md`、`CODE_OF_CONDUCT.md`、issue 与 PR 模板。

### Fixed

- 上游返回业务码 `200` 但缺少 `playlist` / `songs` 时曾被当成非法 HTTP 状态，最终返回 500；现在 `NcmError.status` 只接受 4xx / 5xx，业务失败按 404 或 502 回退，错误体里的 `code` 不再出现成功码 `200`。
- `/playlist/track/all` 在歌单详情缺少 `trackIds` 时抛出 `TypeError` 并返回 500；现在返回 502 并说明缺少 `trackIds`。
- `/playlist/track/all` 歌曲查询失败时误用歌单详情 `message` 的问题，改为使用歌曲接口的 `message`。
- `errorHandler` 捕获异常后不记录任何日志，线上 500 只能看到请求 URL；现在输出包含 `requestId`、路径、状态码、错误信息与堆栈的 JSON 日志。

### Removed

- Nitro、`ofetch`、`crypto-js`、`node-forge`、`lint-staged`、`simple-git-hooks`、`.vercelignore`。
- `routes/` 与 `utils/` 目录，内容并入 `src/`。
