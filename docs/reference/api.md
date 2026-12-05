# 接口参考

所有接口都是 `GET`，返回 JSON。上游业务码放在 `data.code`，HTTP 状态与实际结果一致。

## 通用响应结构

成功：

```json
{ "status": 200, "data": { "code": 200, "...": "上游原样返回的字段" } }
```

失败：

```json
{ "code": 400, "message": "参数校验失败：uid 不能为空" }
```

- `code` 优先取上游业务码，缺失时等于 HTTP 状态。
- 参数校验失败固定返回 400，`message` 里的字段名指向出错的参数。
- 上游请求失败返回 502。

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

响应：上游 `weapi/v1/play/record` 的原样结果，只做了透传。

`data.code` 常见取值：

| code | 含义 |
|---|---|
| `200` | 成功，`weekData` / `allData` 有数据 |
| `-2` | 需要登录态，响应里没有 `weekData` / `allData` |

没有登录态时这个接口会返回 `{"status":200,"data":{"code":-2}}`。调用方要判空：

```ts
if (!data || !Array.isArray(data.weekData))
  return []
```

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
{ "status": 200, "data": { "code": 200, "songs": [] } }
```

歌单不存在时返回 404，歌曲查询失败时返回上游给出的状态。

## 文档端点

| Path | Content-Type | 说明 |
|---|---|---|
| `/openapi.json` | `application/json` | OpenAPI 3.1 规范，由 `@hono/zod-openapi` 从路由与 Zod schema 生成 |
| `/doc` | `text/html` | Swagger UI，读 `/openapi.json` |
| `/llms.txt` | `text/markdown` | 面向 Agent 的入口，按 [llmstxt.org](https://llmstxt.org/) 规范手写 |

`/openapi.json` 每次请求都从路由注册表现算，返回内容由代码决定，不会漂移。`/llms.txt` 是代码里的静态字符串，改动后需要重新部署才生效。

## 缓存

所有 `GET` 响应按「方法 + 完整 URL」缓存，默认 12 小时，由 `CACHE_TTL` 控制。响应头 `X-Cache` 标记 `HIT` 或 `MISS`。

含 `Set-Cookie` 的响应（如 `/user/anon-token`）不缓存。

## 认证

接口本身不做鉴权。需要登录态的操作读取优先顺序：

1. `NCM_COOKIE` 环境变量
2. 请求头里的 Cookie
3. 自动补充的访客 token

都没有时按访客身份请求，上游对部分接口会返回 `-460` 或空数据。
