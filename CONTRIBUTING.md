# Contributing

开 PR 前先读 [docs/README.md](./docs/README.md) 和 [AGENTS.md](./AGENTS.md)。

## 开发流程

```bash
bun install
bun run check        # 类型 + lint + 测试 + 平台检查 + 构建 + 文档
```

## 分支与提交

- 从 `main` 拉短分支：`feat/<scope>`、`fix/<scope>`、`docs/<scope>`。
- Conventional Commits：`type(scope): 简短中文摘要`。
- `pre-commit` 跑 `eslint --fix`；`pre-push` 跑类型检查与测试。

## 代码要求

- `src/` 里不出现 `node:*` 运行时导入。
- 不写 Controller 函数，handler 直接跟在路由定义后。
- 不用 `any`。
- 新逻辑要有测试；修 bug 先写重现用例。
- 不顺手改无关代码，不夹带重构。

## 文档要求

以下改动先更新文档：

- 公开契约变化（接口路径、参数、响应、错误码）
- 部署方式或构建流程变化
- 事故修复（记录到 `docs/postmortem/`）

其余改动在 `docs/development-log/` 补一条。

## Pull Request

- 标题遵循提交信息格式。
- 描述包含动机、行为变化、验证方式。
- 契约变化同步更新 `docs/reference/api.md`。
- CI 全绿后再请求评审。

## 报告问题

用 issue 模板。安全问题不要公开报告，见 [SECURITY.md](./SECURITY.md)。
