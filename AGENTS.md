# AGENTS.md

仓库级硬约束。细节在 [docs/README.md](./docs/README.md)；冲突时以代码和本文件为准，并顺手修正文档。

## 语言

面向用户的文案（README、docs、提交信息的摘要）用中文；源代码标识符、类型名、上游字段名保持英文。写作文规则见 [docs/engineering/writing-style.md](./docs/engineering/writing-style.md)。

## 技术栈

- 包管理：**Bun**（`bun.lock`，CI 用 `--frozen-lockfile`）
- 运行时：**Cloudflare Workers**（workerd），本地用 `wrangler dev`
- 框架：**Hono**
- 测试：**Vitest**，v8 覆盖率
- 风格：**@antfu/eslint-config**（含 formatters），不用 Prettier
- Git 钩子：**lefthook**（`lefthook.yml`）

## 每项任务都必须满足

1. `src/` 里不允许出现 `node:*` 的运行时导入；类型导入用 `import type`。
2. 不引入依赖 Node cipher / fs / native addon 的包。
3. handler 直接写在路由定义后，不写 Controller 函数。
4. 环境变量只在 `src/config.ts` 的 `readConfig()` 里读取，其他模块不碰 `process.env`。
5. 新增或修改接口时，schema 写在 `src/schemas/`，路由用 `createRoute()` 定义，让 `/openapi.json` 自动同步。
6. 新逻辑必须有测试；修 bug 先写能重现的用例。
7. 公开契约变化（路径、参数、响应、错误码）先更新 `docs/reference/api.md`，并检查 `src/openapi/llms.ts` 是否需要同步。
8. `lint:check`、`typecheck`、`test`、`check:platform`、`check:docs` 必须通过。
9. 依赖版本变化后提交 `bun.lock`。
10. `typescript` 保持 6.x，`typescript-eslint` 尚不支持 TS 7。

## 常用命令

```bash
bun install
bun run dev            # wrangler dev
bun run typecheck
bun run lint:check
bun run test
bun run check:platform
bun run build
bun run check          # 完整门禁
bun run check:docs
```

## 目录

| 路径 | 职责 |
|---|---|
| `src/index.ts` | Worker 入口，唯一默认导出 |
| `src/server.ts` | Node / Bun 入口，只用 `@hono/node-server` |
| `src/app.ts` | 装配：中间件、错误处理、路由挂载 |
| `src/lib/` | 请求层与加密，必须平台无关 |
| `src/middleware/` | 缓存、错误、校验 |
| `src/routes/` | 按资源拆分的子应用 |
| `src/schemas/` | Zod schema，同时用于校验与 OpenAPI 生成 |
| `src/openapi/` | `llms.txt` 内容 |
| `tests/` | 测试，镜像 `src/` |
| `scripts/` | 门禁脚本 |
| `docs/` | 项目文档，索引在 `docs/README.md` |
