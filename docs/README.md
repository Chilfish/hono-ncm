# 文档索引

本目录是项目文档的唯一入口。**新增文档必须登记到下面的表格**，`bun run check:docs` 会校验。

## 三类必须先写文档的改动

只有以下改动要求先写文档，其余改动当天在 [development-log](./development-log/README.md) 补一条即可：

1. 公开契约变化（接口路径、参数、响应结构、错误码）
2. 新增或修改部署方式与构建流程
3. 事故与可靠性修复（记录到 [postmortem](./postmortem/README.md)）

## Guides

| 文档 | 内容 | 何时阅读 |
|---|---|---|
| [guide/getting-started.md](./guide/getting-started.md) | 安装、本地开发、部署、环境变量 | 第一次接触本项目 |
| [guide/usage.md](./guide/usage.md) | 日常开发、加接口、排障 | 日常开发 |

## Engineering rules

| 文档 | 内容 | 何时阅读 |
|---|---|---|
| [engineering/architecture.md](./engineering/architecture.md) | 分层、依赖方向、平台无关约束 | 新增模块或调整目录前 |
| [engineering/code-style.md](./engineering/code-style.md) | naming、import、类型、错误处理 | 每次写代码 |
| [engineering/writing-style.md](./engineering/writing-style.md) | 文档语气、用词、术语、文档即事实 | 写文档、注释或接口文案时 |
| [engineering/testing.md](./engineering/testing.md) | 测试分层、命名、覆盖率 | 加功能或修 bug 时 |
| [engineering/platform.md](./engineering/platform.md) | Workers 运行时限制、加密实现、缓存策略 | 改动 `src/lib/` 或引入依赖前 |
| [engineering/ci.md](./engineering/ci.md) | 门禁结构、缓存、排障 | 修改 workflow 或调试 CI |
| [engineering/dependencies.md](./engineering/dependencies.md) | 依赖策略、锁文件、升级流程 | 增删或升级依赖时 |
| [engineering/git-workflow.md](./engineering/git-workflow.md) | 分支、提交信息、钩子、PR 规则 | 提交前 |
| [engineering/github-cli.md](./engineering/github-cli.md) | `gh` 用法：仓库、部署、Secret、PR | 操作 GitHub 或部署时 |

## Reference

| 文档 | 内容 |
|---|---|
| [reference/api.md](./reference/api.md) | 接口列表、参数、响应结构与错误码 |

## Postmortems

| 文档 | 内容 |
|---|---|
| [postmortem/README.md](./postmortem/README.md) | Postmortem 索引与常见坑清单 |
| [postmortem/2026-12-31-playlist-500-no-logs.md](./postmortem/2026-12-31-playlist-500-no-logs.md) | 歌单接口 500 与日志缺失复盘 |
| [postmortem/TEMPLATE.md](./postmortem/TEMPLATE.md) | 新 postmortem 模板 |

## Development log

| 文档 | 内容 |
|---|---|
| [development-log/README.md](./development-log/README.md) | 按日期记录开发日志的规则 |

## Conventions

- **文档即事实**：路径、命令、参数、字段必须与当前代码一致，过时内容就地修正。
- **文档先行**只适用于上面三类改动，其余改动没有流程门禁。
- `bun run check:docs` 在「链接失效」「文档未登记」「引用不存在的脚本」时失败。
