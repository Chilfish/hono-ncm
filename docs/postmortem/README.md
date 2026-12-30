# Postmortem

事故与可靠性修复的记录。**文档先行**在这里生效：先写复盘，再改代码。

## 索引

| 编号 | 主题 | 日期 |
|---|---|---|
| [2026-12-31](./2026-12-31-playlist-500-no-logs.md) | 歌单接口返回 500 且日志里没有原因 | 2026-12-31 |

## 何时写

- 生产环境返回错误，或返回了空数据而没有被察觉。
- 部署失败，或部署后行为与本地不一致。
- 上游接口变更导致功能失效。

## 常见坑清单

这些问题反复出现，改代码前先对照一遍：

| 坑 | 现象 | 检查点 |
|---|---|---|
| 用了 Node 内置模块 | 本地正常，部署后 `does not provide an export named` | `bun run check:platform` |
| 加密常量被改动 | 上游返回 `-460` 或空数据，不报错 | `tests/unit/lib/crypto.test.ts` 的向量 |
| 缓存了写 Cookie 的响应 | 不同用户拿到同一个登录态 | 缓存层是否跳过 `Set-Cookie` |
| 环境变量覆盖请求 Cookie | 所有请求都变成同一个账号 | `NCM_COOKIE` 的优先级 |
| `compatibility_date` 过早 | 运行时缺少所需 API | `wrangler.jsonc` |
| 访客 token 过期 | 运行一段时间后接口返回空 | `ANON_TOKEN_TTL` 与上游实际有效期 |

模板见 [TEMPLATE.md](./TEMPLATE.md)。
