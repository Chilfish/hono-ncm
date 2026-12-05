# 测试

## 分层

| 层 | 位置 | 依赖 | 内容 |
|---|---|---|---|
| 单元 | `tests/unit/` | 无 IO | 纯函数、加密向量、解析、边界 |
| 组件 | `tests/component/` | 注入的桩 | 路由与中间件，`fetch` 被替换 |
| 契约 | `tests/unit/lib/crypto.test.ts` | 固定向量 | 加密输出与上游实现逐字节一致 |

目录镜像 `src/`：`tests/unit/lib/cookie.test.ts` 对应 `src/lib/cookie.ts`。

## 命名

- 文件是 `*.test.ts`，端到端用例可以用 `*.e2e.test.ts`。
- 用例名描述行为与结果：`decodes percent-encoded values`、`rejects a missing uid with 400`。
- 同文件内用 `describe` 分组。

## 工具

- Vitest，`globals: true`。
- 共享桩放在 `tests/testkit/`，只在单个文件用的桩就地定义。
- `tests/testkit/app.ts` 提供两样东西：
  - `createRouteApp()`：装配只含路由与错误处理的应用，不挂缓存，避免用例互相污染。
  - `stubFetch()`：队列化的 `fetch` 桩，响应按调用顺序出队，用完就抛错，能立刻发现多余的请求。

## 覆盖率

`bun run test:coverage` 用 v8，输出 `text-summary`、`json-summary`、`lcov` 到 `coverage/`。

- 覆盖率阈值只升不降。
- 新逻辑必须有测试；修 bug 先写一个能重现的用例。

## 加密相关的测试原则

加密输出不能只断言「不为空」，必须断言具体值：

- `eapi`、`linuxapi`、匿名用户名用固定向量，值来自上游 Node 实现的输出。
- `weapi` 的 `params` 每次不同（随机 secretKey），因此只断言形状与 `encSecKey` 长度（256 位十六进制）。

## 禁止

- 测试之间的共享可变状态。
- 依赖真实网络或真实时钟的单元测试（时间用 `vi.useFakeTimers()`）。
- 空断言，例如 `expect(true).toBe(true)`。
