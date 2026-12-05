import { app } from './app'

/**
 * 应用入口。
 * 默认导出就是 Fetch 处理器，Cloudflare Workers 直接使用；
 * 本地与 Node 部署通过 `bun run dev` / `bun run start` 走 `@hono/node-server`。
 */
export default app

export { app }
