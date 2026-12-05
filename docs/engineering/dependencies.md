# 依赖策略

## 原则

运行时依赖越少越好，并且每个都要能在 workerd 里跑。判断标准见 [platform.md](./platform.md#依赖选择)。

## 当前依赖

| 依赖 | 用途 | 为什么不用替代 |
|---|---|---|
| `hono` | 路由与中间件 | 目标框架 |
| `@hono/zod-validator` | 查询参数校验 | 与 Hono 的类型推导配合 |
| `zod` | schema 校验 | 上行依赖 |
| `@noble/ciphers` | AES-128-CBC / ECB | workerd 没有 `createCipheriv` |
| `@noble/hashes` | MD5 | workerd 的 `createHash` 支持不全 |
| `@hono/node-server` | Node 入口 | 只被 `src/server.ts` 引用，不进 Worker 产物 |

不用 `crypto-js` + `node-forge` 的原因：前者依赖 Node 的字符编码 API，后者体积大且依赖 Node 的 `crypto` 与 `Buffer` 语义。`@noble/*` 是纯 TypeScript，零依赖。

## 锁文件

- 唯一锁文件是 `bun.lock`，由 `bun install` 生成。
- 版本变更后必须提交锁文件，CI 用 `--frozen-lockfile`。
- `typescript` 暂时锁在 6.x：`typescript-eslint` 还不支持 TS 7，装了会让 lint 直接报错。

## 升级流程

1. 改 `package.json` 的版本范围。
2. `bun install` 更新锁文件。
3. `bun run check` 全绿。
4. 依赖与平台相关时（加密、运行时 API），额外跑一次 `bun run dev` 手动验证真实接口。

## 新增依赖的检查项

- 是否在运行时 `import 'node:*'`？看包里的 `dist` 或 `package.json#exports`。
- 是否依赖 native addon？Workers 不支持。
- 是否可以用现有依赖或几十行代码代替？
- 体积是否值得？当前 Worker 产物 gzip 约 151 KiB。
