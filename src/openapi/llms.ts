/**
 * `/llms.txt` 的内容，按 llmstxt.org 的规范手写。
 * 结构固定为：H1 标题 → `>` 摘要 → 可选的 `Base URL:` 行 → 自由段落 → H2 分节的文件列表。
 * 只放 Agent 需要的最少信息，细节靠链接指向 `/openapi.json` 与仓库文档。
 */
export const llmsTxt = `# hono-ncm

> 网易云音乐 API 的 Hono 实现。只实现实际用到的接口，运行在 Cloudflare Workers 上，源码不依赖任何 Node 内置模块。

Base URL: /

这个服务是上游 \`music.163.com\` 的代理：接收请求、补齐 Cookie、按网易云要求加密参数、把上游 JSON 原样返回。它不保存用户身份，也不做鉴权。

## 使用要点

- 所有接口都是 \`GET\`，成功返回 \`{ "status": number, "data": {...} }\`，\`data\` 内是上游字段。
- 失败返回 \`{ "code": number, "message": string, "requestId"?: string }\`。\`code\` 优先取上游业务码，参数校验失败固定为 400，上游请求失败为 502。\`requestId\` 同时出现在响应头 \`X-Request-Id\`，可用于对照服务端日志排查。
- 分页参数是 \`limit\` 与 \`offset\`；\`limit\` 缺省时返回全部。
- 歌曲与歌单的封面地址已统一为 https，并附带 \`small\` / \`medium\` / \`large\` 三种尺寸字段（如 \`al.picUrlMedium\`、\`coverImgUrlLarge\`）。
- 所有 \`GET\` 响应按「方法 + 完整 URL」缓存 12 小时（\`CACHE_TTL\` 控制），响应头 \`X-Cache\` 标记 \`HIT\` / \`MISS\` / \`REFRESH\`。请求头带 \`Cache-Control: no-cache\` 可强制回源并刷新当前 isolate 缓存。含 \`Set-Cookie\` 的响应不缓存。
- 需要登录态的数据要先拿 Cookie：调 \`/user/anon-token\`，保留响应里的 \`Set-Cookie\`，后续请求带上。
- 服务端配置了 \`NCM_COOKIE\` 时，环境变量优先于请求头里的 Cookie。

## API

- [OpenAPI 规范](/openapi.json): 机器可读的完整接口定义，OpenAPI 3.1
- [Swagger UI](/doc): 可交互的接口文档，可在浏览器里直接试请求

## 接口

- [播放记录](/user/record?uid=32953014): \`GET /user/record?uid=&type=\`，\`type=1\` 为最近一周，附带 \`summary\` 聚合统计（总播放次数、估算时长、热门歌手与专辑）
- [播放趋势](/user/record/trends?uid=32953014): \`GET /user/record/trends?uid=\`，同时返回最近一周与全部时间的统计，便于对比
- [用户歌单](/user/playlist?uid=32953014): \`GET /user/playlist?uid=&limit=&offset=\`，返回用户创建与收藏的歌单
- [歌单信息](/playlist/detail?id=2648568306): \`GET /playlist/detail?id=\`，返回封面、简介、播放量、标签等元信息
- [歌单全部歌曲](/playlist/track/all?id=24381616&limit=2): \`GET /playlist/track/all?id=&limit=&offset=&s=\`，响应附带歌单元信息 \`playlist\`
- [歌曲详情](/song/detail?ids=186016): \`GET /song/detail?ids=\`，逗号分隔的歌曲 id，最多 500 个
- [歌词](/song/lyric?id=186016): \`GET /song/lyric?id=\`，返回原文、翻译与罗马音歌词
- [访问者令牌](/user/anon-token): \`GET /user/anon-token\`，注册匿名账号并下发 Cookie
- [健康检查](/api): \`GET /api\`，返回 \`{ "message": "hello world" }\`

## 项目文档

以下链接指向源码仓库，不在本服务的域名下。

- [README](https://github.com/Chilfish/hono-ncm/blob/main/README.md): 安装、命令、目录结构
- [接口参考](https://github.com/Chilfish/hono-ncm/blob/main/docs/reference/api.md): 每个接口的参数、响应与错误码
- [快速开始](https://github.com/Chilfish/hono-ncm/blob/main/docs/guide/getting-started.md): 本地开发、部署、环境变量
- [架构](https://github.com/Chilfish/hono-ncm/blob/main/docs/engineering/architecture.md): 分层与依赖方向
- [平台约束](https://github.com/Chilfish/hono-ncm/blob/main/docs/engineering/platform.md): Workers 运行时限制与加密实现
`
