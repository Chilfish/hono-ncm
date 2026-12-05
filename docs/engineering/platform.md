# 平台约束

目标运行时是 Cloudflare Workers（workerd）。它实现了 Web 标准，但对 Node 内置模块只提供子集，这一页记录与本项目相关的部分。

## node:crypto 的限制

| API | workerd | 处理方式 |
|---|---|---|
| `createHash` | 部分支持 | 不用，改用 `@noble/hashes` |
| `createCipheriv` | **不支持** | 改用 `@noble/ciphers` 的 AES |
| `publicEncrypt` | **不支持** | 用 BigInt 实现模幂 |
| `getRandomValues` | 支持（Web 标准） | 直接用全局 `crypto` |

`node:fs` 在 Workers 上完全没有，因此访客 token 只做内存缓存。

## 加密实现

`src/lib/crypto.ts` 全部是纯 JavaScript：

| 能力 | 实现 |
|---|---|
| AES-128-CBC / ECB，PKCS#7 | `@noble/ciphers` 的 `cbc()` 与 `ecb()` |
| MD5 | `@noble/hashes/legacy` 的 `md5()` |
| base64 | `btoa` / `atob` 加手写的字节转换 |
| RSA 公钥加密 | 解析 PEM 的 DER 结构取出模数与指数，再做 BigInt 模幂 |

`createCipheriv` 默认会做 PKCS#7 填充，`@noble/ciphers` 也一样，所以两者输出逐字节相同。

RSA 部分是 **无填充** 加密：把明文左补 `0x00` 到 128 字节，再按大整数做 `m^e mod n`。指数固定为 65537，因此模幂只需要 17 轮乘法。这段实现由 `tests/unit/lib/crypto.test.ts` 的向量锁住，向量来自上游 Node 实现的输出。

## 缓存策略

`middleware/cache.ts` 用进程内 `Map`：

- 键是「方法 + 完整 URL」，不同参数的请求天然隔离。
- 只缓存 `GET` 且状态 200 的响应。
- 含 `Set-Cookie` 的响应不缓存，避免把登录态复制给其他请求。
- 上限 500 条，超过就整体清空。

Workers 的 isolate 之间不共享内存，因此命中率取决于流量分布。需要跨 isolate 共享时，把这一层换成 Workers KV 或 Cache API，调用方不用改。

## 依赖选择

判断一个依赖能不能用，看两条：

1. 它是否在运行时 `import` 了 `node:*`（`bun run check:platform` 只能查本项目源码，查不到依赖）。
2. 它是否依赖 Node 的 cipher / filesystem / native addon。

`@noble/*` 是纯 TypeScript、零依赖、无 Node 内置模块的实现，所以是这里唯一引入的加密依赖。

## 部署检查清单

- `wrangler.jsonc` 的 `compatibility_date` 不要早于引入 `nodejs_compat` 的日期。
- `bun run build` 成功，且产物里没有 `node:` 引用；可以 `grep -o 'node:[a-z]*' dist/index.js` 确认。
- `bun run dev` 下至少手动请求一次 `/api` 和一个真实接口。
- 需要登录态的接口，确认 `NCM_COOKIE` 已通过 `wrangler secret put` 配置。
