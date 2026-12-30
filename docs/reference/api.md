# 接口参考

所有接口都是 `GET`，返回 JSON。上游业务码放在 `data.code`，HTTP 状态与实际结果一致。

## 通用响应结构

成功：

```json
{ "status": 200, "data": { "code": 200, "...": "上游原样返回的字段" } }
```

失败：

```json
{
  "code": 400,
  "message": "参数校验失败：uid 不能为空",
  "requestId": "a7227eb29c8e2823"
}
```

- `code` 优先取上游业务码；没有业务码或是成功码 `200` 时等于 HTTP 状态。
- 参数校验失败固定返回 400，`message` 里的字段名指向出错的参数。
- 上游请求失败返回 502；上游返回了业务错误但没有合法的 HTTP 错误状态时，按 404 或 502 回退。
- `requestId` 与响应头 `X-Request-Id` 一致，优先取 Cloudflare 的 `cf-ray`，没有时随机生成。报障时带上它，可以在 Workers Logs 里按 `requestId` 直接检索到对应请求与错误日志。
- 所有响应都带 `X-Request-Id` 响应头。

## `GET /`

302 重定向到 `/api`。

## `GET /api`

健康检查。

```json
{ "message": "hello world" }
```

## `GET /user/anon-token`

注册匿名账号，把上游返回的 Cookie 透传给客户端。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| 无 | | | |

响应：

```json
{
  "status": 200,
  "data": {
    "code": 200,
    "userId": 17812557225,
    "createTime": 1786380660504,
    "cookies": { "MUSIC_A": "...", "__csrf": "..." }
  }
}
```

同时下发 `Set-Cookie`，有效期 30 天。

## `GET /user/record`

播放记录。

| 参数 | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|
| `uid` | string | 是 | | 用户 id |
| `type` | `0` \| `1` | 否 | `0` | `1` 为最近一周，`0` 为所有时间 |

响应：上游 `weapi/v1/play/record` 的原样字段，加上服务端计算的 `summary`。

```json
{
  "status": 200,
  "data": {
    "code": 200,
    "weekData": [],
    "allData": [],
    "summary": {
      "type": "week",
      "songCount": 20,
      "totalPlayCount": 186,
      "totalDurationMs": 12345678,
      "topArtists": [{ "id": 2116, "name": "朴树", "playCount": 42, "songCount": 3 }],
      "topAlbums": [{ "id": 18905, "name": "生如夏花", "picUrl": "https://...", "playCount": 42, "songCount": 3 }]
    }
  }
}
```

- `summary.type` 与请求的 `type` 对应：`week` 统计 `weekData`，`all` 统计 `allData`。
- `totalDurationMs` 按 `dt × playCount` 估算。
- `topArtists` / `topAlbums` 按播放次数降序，各取前 5。

`data.code` 常见取值：

| code | 含义 |
|---|---|
| `200` | 成功，`weekData` / `allData` 有数据 |
| `-2` | 需要登录态，响应里没有 `weekData` / `allData` |

没有登录态时这个接口会返回 `{"status":200,"data":{"code":-2,"summary":{...空统计...}}}`。调用方要判空：

```ts
if (!data || !Array.isArray(data.weekData))
  return []
```

## `GET /playlist/detail`

获取歌单基本信息，不含歌曲列表。

| 参数 | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|
| `id` | string | 是 | | 歌单 id |

响应：

```json
{
  "status": 200,
  "data": {
    "code": 200,
    "playlist": {
      "id": 2648568306,
      "name": "我喜欢的音乐",
      "coverImgUrl": "https://p1.music.126.net/...",
      "coverImgUrlSmall": "https://p1.music.126.net/...?param=128y128",
      "coverImgUrlMedium": "https://p1.music.126.net/...?param=320y320",
      "coverImgUrlLarge": "https://p1.music.126.net/...?param=640y640",
      "description": "收藏",
      "trackCount": 1024,
      "playCount": 15800,
      "subscribedCount": 2,
      "shareCount": 1,
      "updateTime": 1700000000000,
      "createTime": 1600000000000,
      "tags": ["流行"],
      "creator": { "userId": 1, "nickname": "chilfish", "avatarUrl": "https://..." }
    }
  }
}
```

`playlist` 只保留展示需要的元信息；上游缺失的字段会省略。歌单不存在时返回 404。

## `GET /playlist/track/all`

获取歌单内全部歌曲。

| 参数 | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|
| `id` | string | 是 | | 歌单 id |
| `limit` | number | 否 | 不限 | 返回条数上限 |
| `offset` | number | 否 | `0` | 起始位置 |
| `s` | number | 否 | `8` | 传给上游歌单详情的 `s` 参数 |

响应：

```json
{ "status": 200, "data": { "code": 200, "playlist": { "id": 24381616, "name": "..." }, "songs": [] } }
```

`data.playlist` 与 `/playlist/detail` 的字段一致，调用方不用再额外请求一次歌单元信息。

歌单不存在时返回 404，歌曲查询失败时返回上游给出的 4xx / 5xx 状态；上游业务失败但状态不是合法 HTTP 错误状态时按 404 回退，歌单详情缺少 `trackIds` 时返回 502。

## `GET /user/record/trends`

同时取最近一周与全部时间的播放记录，返回两个区间的聚合统计用于对比。上游只提供这两个区间，没有按月数据。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `uid` | string | 是 | 用户 id，必须是数字 |

响应：

```json
{
  "status": 200,
  "data": {
    "code": 200,
    "week": { "type": "week", "songCount": 20, "totalPlayCount": 186, "totalDurationMs": 12345678, "topArtists": [], "topAlbums": [] },
    "all": { "type": "all", "songCount": 320, "totalPlayCount": 5120, "totalDurationMs": 900000000, "topArtists": [], "topAlbums": [] }
  }
}
```

统计字段与 `/user/record` 的 `summary` 一致。

## `GET /user/playlist`

用户创建与收藏的歌单列表。

| 参数 | 类型 | 必填 | 默认 | 说明 |
|---|---|---|---|---|
| `uid` | string | 是 | | 用户 id，必须是数字 |
| `limit` | number | 否 | `100` | 返回数量上限，最大 1000 |
| `offset` | number | 否 | `0` | 起始位置 |

响应：

```json
{ "status": 200, "data": { "code": 200, "more": false, "playlists": [] } }
```

`playlists` 的元素与 `/playlist/detail` 的 `playlist` 字段一致。

## `GET /song/detail`

按歌曲 id 批量查询详情。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ids` | string | 是 | 逗号分隔的正整数，最多 500 个 |

响应：

```json
{ "status": 200, "data": { "code": 200, "songs": [] } }
```

歌曲字段与 `/playlist/track/all` 一致，专辑封面已统一为 https 并补上多尺寸字段。

## `GET /song/lyric`

获取歌词。

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 是 | 歌曲 id，必须是数字 |

响应包含原文歌词 `lrc`、翻译 `tlyric`、罗马音 `romalrc`，以及歌词贡献者 `lyricUser` / `transUser`；没有歌词时上游返回 `noLyric: true`。

## 封面字段

歌曲的 `al` 与歌单摘要的封面字段统一使用 https，并提供三种尺寸：

| 字段 | 尺寸 |
|---|---|
| `picUrl` / `coverImgUrl` | 原图，https |
| `picUrlSmall` / `coverImgUrlSmall` | 128×128 |
| `picUrlMedium` / `coverImgUrlMedium` | 320×320 |
| `picUrlLarge` / `coverImgUrlLarge` | 640×640 |

## 文档端点

| Path | Content-Type | 说明 |
|---|---|---|
| `/openapi.json` | `application/json` | OpenAPI 3.1 规范，由 `@hono/zod-openapi` 从路由与 Zod schema 生成 |
| `/doc` | `text/html` | Swagger UI，读 `/openapi.json` |
| `/llms.txt` | `text/markdown` | 面向 Agent 的入口，按 [llmstxt.org](https://llmstxt.org/) 规范手写 |

`/openapi.json` 每次请求都从路由注册表现算，返回内容由代码决定，不会漂移。`/llms.txt` 是代码里的静态字符串，改动后需要重新部署才生效。

## 可观测性

运行在 Cloudflare Workers 上，`wrangler.jsonc` 开启了 Workers Logs。每个请求输出一行 JSON 访问日志（`event: "request.completed"`），未捕获的错误额外输出一行 JSON 错误日志（`event: "request.error"`，包含 `requestId`、路径、状态码、错误信息与堆栈）。日志不记录 Cookie 等登录态。

在 Cloudflare Dashboard 的 Workers Logs 或 `wrangler tail` 里按 `requestId`、`path`、`message` 搜索即可定位问题。

## 缓存

所有 `GET` 响应按「方法 + 完整 URL」缓存在进程内存中，默认 12 小时，由 `CACHE_TTL` 控制。响应头 `X-Cache` 标记 `HIT`、`MISS` 或 `REFRESH`。

缓存只在单个 Workers isolate 内生效，不同 isolate 与不同节点之间不共享，因此没有跨节点的全局刷新接口：

- 需要让某次请求强制回源并覆盖当前 isolate 的缓存：请求头加 `Cache-Control: no-cache`（或 `X-Cache-Refresh: 1`），响应头会是 `X-Cache: REFRESH`。
- 不需要读写缓存：请求头加 `Cache-Control: no-store`。
- 想清掉所有 isolate 的旧缓存：重新部署（新版本会起新 isolate），或等待 `CACHE_TTL` 过期。

含 `Set-Cookie` 的响应（如 `/user/anon-token`）不缓存。

## 认证

接口本身不做鉴权。需要登录态的操作读取优先顺序：

1. `NCM_COOKIE` 环境变量
2. 请求头里的 Cookie
3. 自动补充的访客 token

都没有时按访客身份请求，上游对部分接口会返回 `-460` 或空数据。
