# CI 与门禁

## 门禁组合

`bun run check` 依次执行：

| 步骤 | 命令 | 作用 |
|---|---|---|
| 类型 | `bun run typecheck` | `tsc --noEmit` |
| 风格 | `bun run lint:check` | ESLint，不修复 |
| 测试 | `bun run test:coverage` | Vitest + v8 覆盖率 |
| 平台 | `bun run check:platform` | 拦截 `src/` 里的 `node:*` 运行时导入 |
| 构建 | `bun run build` | `wrangler deploy --dry-run` |
| 文档 | `bun run check:docs` | 链接、索引登记、脚本名 |

任何一步失败就是红的，不使用 `continue-on-error`。

## 为什么单独有平台检查

Workers 的 `node:crypto` 不实现 `createCipheriv`，`node:fs` 完全不存在。这类错误在本地 Node 上跑得很正常，只有部署后才暴露。`check:platform` 逐行扫描 `src/`，把运行时导入拦在本地。

类型导入（`import type ... from 'node:x'`）不含运行时依赖，允许保留。

## 工作流

| 文件 | 触发 | 内容 |
|---|---|---|
| `.github/workflows/ci.yml` | push 到 main、PR | 门禁全流程 + 检查产物里没有 `node:` 引用 + 上传覆盖率 |
| `.github/workflows/deploy.yml` | push 到 main、手动触发 | 类型检查与测试后，用 `cloudflare/wrangler-action` 部署 |

部署需要的仓库 Secret：`CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`，配置方式见 [github-cli](./github-cli.md#在-ci-里跑-wrangler)。

## CI 约定

- 最小权限：`permissions: contents: read`。
- 同一 ref 的新运行取消旧运行：CI 用 `cancel-in-progress: true`；部署用 `false`，避免中断正在进行的发布。
- 锁文件：`bun install --frozen-lockfile`，清单与 `bun.lock` 不一致立刻失败。
- 版本一致：`packageManager`、CI 的 `bun-version`、README 里写的版本三者相同。
- 部署不在 PR 上跑，只在 main 与手动触发时执行。

## 排障

| 报错 | 原因 | 处理 |
|---|---|---|
| `lockfile had changes` | `bun.lock` 过期 | 本地 `bun install` 后提交锁文件 |
| `check-platform failed` | 源码里出现 `node:*` 运行时导入 | 换成 Web 标准 API 或纯 JS 依赖 |
| `check-docs` 报未登记 | 新文档没进索引 | 在 `docs/README.md` 加一行 |
| 只有 CI 里 lint 失败 | 本地跑的是 `lint` 会自动修复 | 提交前跑 `lint:check` |
| `wrangler` 报 compatibility 日期问题 | `compatibility_date` 早于所需特性 | 调大 `wrangler.jsonc` 的日期 |
| 部署 job 报鉴权失败 | 缺 `CLOUDFLARE_API_TOKEN` 或权限不足 | 重新创建 Token，权限选 `Edit Cloudflare Workers` |
