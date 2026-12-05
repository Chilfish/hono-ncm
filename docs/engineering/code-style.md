# Code style

ESLint（antfu 配置）负责全部格式与风格检查，不用 Prettier。Git 钩子由 lefthook 管理，见 `lefthook.yml`。

## 基础

- 单引号、无分号、2 空格缩进。
- 单语句 `if` 不加大括号。
- import 顺序：外部依赖 → 内部模块 → 相对路径，类型导入在前。
- 类型导入必须用 `import type` / `export type`（`verbatimModuleSyntax`）。
- 不用 `any`；类型未知时用 `unknown`，在边界处收窄。

## 命名

| 种类 | 规则 | 示例 |
|---|---|---|
| 变量 / 函数 | camelCase | `parseCookieHeader` |
| 类型 / 接口 | PascalCase，接口不加 `I` 前缀 | `RequestOptions` |
| 常量 | 仅真正的全局常量用 UPPER_SNAKE | `PUBLIC_KEY_PEM` |
| 文件 | kebab-case | `anon-token.ts` |
| 测试 | `*.test.ts`，用例名描述行为 | `decodes percent-encoded values` |

## 模块

- 一个文件一个主要职责，文件顶部注释说明它为什么存在、边界在哪。
- 不写解释不了任何东西的注释（比如 `// increment i`）。
- 内部函数不导出，除非值得单独测试。
- 不为了让打包器满意而加一层无意义的包装。

## 类型

- 用可辨识联合表达多态，不用一堆可选字段。
- 可选字段用 `?`，显式可空用 `| null`，两者不混用。
- 环境变量统一在 `src/config.ts` 的 `readConfig()` 里读取并转换，其他模块不直接碰 `process.env`。

## 错误处理

- 不用裸 `throw new Error()`；错误应带可定位的信息与状态。
- 上游错误统一走 `src/lib/errors.ts` 的 `NcmError`，业务码与 HTTP 状态分开保留。
- 错误信息要能自定位：带上接口名与上游原话。
- 只在边界校验（请求参数、上游响应），内部信任类型系统。

## 与 Hono 相关的约定

- 不写 Rails 风格的 Controller 函数：handler 直接写在路由定义后，路径参数与查询参数才能正确推导类型。
- 多路由用 `app.route()` 组合，不用一个巨型 `app.ts`。
- 中间件通过 `app.use()` 挂载，不写进 handler。
