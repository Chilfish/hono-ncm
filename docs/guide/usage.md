# 日常使用

## 常用命令

| 命令 | 用途 |
|---|---|
| `bun run dev` | `wrangler dev`，本地 workerd |
| `bun run dev:node` | Bun 直接跑 `src/server.ts` |
| `bun run deploy` | 部署到 Cloudflare |
| `bun run build` | dry-run 构建，产物在 `dist/` |
| `bun run typecheck` | `tsc --noEmit` |
| `bun run lint` | `eslint . --fix` |
| `bun run lint:check` | 只检查，不修复（CI） |
| `bun run test` | 跑全部测试 |
| `bun run test:coverage` | 带 v8 覆盖率 |
| `bun run check` | 完整门禁 |
| `bun run check:platform` | 检查 `src/` 里没有 Node 内置模块的运行时导入 |
| `bun run check:docs` | 检查文档链接与索引 |

## 新增一个接口

以歌单标签为例：

1. 在 `src/routes/playlist.ts` 里链式补一条路由，handler 直接写在路径定义后。
2. 用 `zValidator('query', schema, validationHook)` 校验参数。
3. 用 `src/lib/request.ts` 的 `createRequest()` 请求上游，`crypto` 选 `weapi` / `eapi` / `linuxapi` / `api`。
4. 在 `tests/component/routes/playlist.test.ts` 补用例，用 `stubFetch()` 替换 `fetch`。
5. 更新 [reference/api.md](../reference/api.md)。

```ts
.get(
  '/tags',
  zValidator('query', z.object({ id: z.string().min(1) }), validationHook),
  async (c) => {
    const config = readConfig(c.env)
    const { id } = c.req.valid('query')
    const result = await createRequest(
      'https://music.163.com/api/playlist/tags',
      { method: 'POST', crypto: 'api', cookie: readCookie(c.req.header('cookie'), config), body: { id } },
      config,
    )
    return c.json(result)
  },
)
```

## 排查

| 现象 | 处理 |
|---|---|
| `does not provide an export named` | `src/` 里出现了 Node 内置模块的运行时导入，跑 `bun run check:platform` 定位 |
| 上游返回 `-460` 或空数据 | 加密常量或参数顺序被改动，对照 `tests/unit/lib/crypto.test.ts` 的向量 |
| 总是拿到访客视角的数据 | 没配置 `NCM_COOKIE`，或请求头里的 Cookie 被环境变量覆盖 |
| `check-docs` 报未登记文档 | 在 `docs/README.md` 的索引里加一行 |
| `wrangler dev` 端口被占用 | `bunx wrangler dev --port <其他端口>` |

## 提交

`pre-commit` 对暂存文件跑 `eslint --fix`，`pre-push` 跑类型检查和测试。提交信息格式见 [git-workflow](../engineering/git-workflow.md)：

```bash
git commit -m "feat(playlist): add tag listing"
```
