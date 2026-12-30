# 歌单接口返回 500 且日志里没有原因

- 日期：2026-12-31
- 影响范围：`GET /playlist/track/all`，下游音乐页面依赖这个接口；具体影响时长未知
- 持续时间：未知
- 严重程度：中

## 现象

Cloudflare Workers 记录了一条错误事件：

```
GET https://ncmm.chilfish.top/playlist/track/all?id=2648568306&limit=20 -> 500
wallTimeMs: 403, cpuTimeMs: 1
outcome: ok
```

事件里只有请求 URL 和状态码，没有异常信息或堆栈。`outcome` 是 `ok`，Worker 本身没有被当成异常终止。

## 时间线

| 时间 | 事件 |
|---|---|
| 2026-12-31 | 从 Cloudflare Worker 错误事件发现该请求返回 500，事件里没有原因 |
| 2026-12-31 | 排查代码，定位到错误处理与业务码回退问题，补充日志后修复 |

## 根因

直接原因有两个候选，都在 `/playlist/track/all` 的处理链路上：

1. 上游业务码被当成 HTTP 状态。上游返回 `code: 200` 但没有 `playlist` 时，`errorFromResponse` 把 `200` 写进 `NcmError.status`，`errorHandler` 把非 4xx / 5xx 的状态兜底成 500。
2. 上游歌单详情缺少 `trackIds` 时直接调用 `.slice()`，抛出 `TypeError`，被兜底成 500。

根本原因是可观测性缺口：`app.onError(errorHandler)` 把异常转换成正常响应返回，但没有把错误信息写进日志。Worker 正常返回，Cloudflare 侧只留下请求级事件，因此线上 500 无法定位到具体原因。

## 修复

- `src/middleware/request-context.ts`：分配请求 id（优先 `cf-ray`），写 `X-Request-Id` 响应头，输出 JSON 访问日志。
- `src/middleware/error.ts`：`errorHandler` 输出包含 `requestId`、路径、状态码、错误信息与堆栈的 JSON 错误日志；错误响应体带上 `requestId`。日志不记录 Cookie。
- `src/lib/errors.ts`：`NcmError.status` 只接受 4xx / 5xx；`errorFromResponse` 对非法状态回退 502，并忽略成功业务码 `200`。
- `src/routes/playlist.ts`：业务失败按 404 / 502 回退；缺少 `trackIds` 时抛出说明明确的 502；歌曲查询失败使用歌曲接口的 `message`。
- 同时补齐下游需要的丰富数据：`/playlist/detail`、`/user/playlist`、`/user/record/trends`、`/song/detail`、`/song/lyric`，以及 `playlist`、`summary`、封面多尺寸字段。

## 验证

- `bun run typecheck`、`bun run lint:check`、`bun run test`（97 个用例）、`bun run check:platform`、`bun run check:docs`、`bun run build` 通过。
- 新增用例覆盖：业务码 `200` 缺歌单返回 404、缺 `trackIds` 返回 502、错误响应带 `requestId`、错误日志包含堆栈、缓存命中时仍带 `X-Request-Id`。
- 线上那次 500 的真实上游响应未抓取，具体命中哪一个直接原因未验证；部署后可在 Workers Logs 按 `requestId` 复查。

## 后续

- [ ] 部署后确认 Workers Logs 里能按 `requestId` 搜到 `request.error`，并用线上请求验证一次。
- [ ] 评估为上游非 200 响应与业务异常增加告警。
