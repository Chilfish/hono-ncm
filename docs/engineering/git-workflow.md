# Git 工作流

## 分支

- `main` 是唯一长期分支，随时可部署。
- 功能与修复用短分支：`feat/<scope>`、`fix/<scope>`。
- 合并前 rebase 到最新 `main`，保持历史线性。

## 提交信息

Conventional Commits：

```
type(scope): 简短中文摘要
```

常用 type：

| type | 用途 |
|---|---|
| `feat` | 新功能 |
| `fix` | 修 bug |
| `refactor` | 不改行为的重构 |
| `docs` | 文档 |
| `test` | 测试 |
| `build` | 构建 / 依赖 |
| `ci` | 流水线 |
| `chore` | 杂项 |

- 一个逻辑单元一个提交，不攒到最后。
- 大改动按模块或文件拆成 3–4 个提交。
- 不写「修复 bug」这种无法定位的摘要，说出对象与行为。

## Git 钩子（lefthook）

配置在 `lefthook.yml`，由 `bun install` 的 `prepare: lefthook install` 安装。

| 钩子 | 行为 |
|---|---|
| pre-commit | 对暂存文件跑 `eslint --fix`，修复结果写回索引 |
| pre-push | 跑 `typecheck` 与 `test` |

- 不鼓励 `--no-verify`；确需跳过时在 PR 里说明原因。
- 完整门禁（覆盖率、构建、平台与文档检查）在 CI 里跑，钩子只做快速反馈。

## Pull Request

- 标题遵循提交信息格式。
- 描述包含：动机、行为变化、如何验证。
- 契约变化同时更新 `docs/reference/api.md`。
- diff 超过 10 个文件或 200 行时，说明原因或拆分提交。
