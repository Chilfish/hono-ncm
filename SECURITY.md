# Security policy

## 支持范围

只有最新部署版本接收安全修复。

## 报告漏洞

通过 GitHub Security Advisories 私下报告：

<https://github.com/Chilfish/hono-ncm/security/advisories/new>

不要开公开 issue，也不要在 PR 里披露利用细节。

报告请包含：

- 受影响的版本或提交
- 复现步骤或最小复现仓库
- 影响与可能的利用路径
- 建议的修复方向（可选）

## 本项目特有的敏感点

- `NCM_COOKIE` 是账号凭据，只能通过 `wrangler secret put` 配置，不能进仓库或日志。
- 匿名 token 是上游下发的临时凭据，不要写进文档示例或测试快照。
- 加密常量是公开的逆向成果，不是密钥；泄露它们不构成安全问题。
- 缓存层会跨请求复用响应，改动时必须确认「含 `Set-Cookie` 的响应不缓存」这条不变。

## 响应

- 收到报告后先复现并评估影响。
- 以补丁版本修复，并在 CHANGELOG 说明范围。
- 修复后把事故记录到 [postmortem](./docs/postmortem/README.md)。
