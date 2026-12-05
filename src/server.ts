import { serve } from '@hono/node-server'
import { app } from './app'

/**
 * 本地与 Node 运行时入口。
 * Cloudflare Workers 不经过这个文件，直接用 `src/index.ts` 的默认导出，
 * 因此 `@hono/node-server` 不会进入 Worker 产物。
 */
const port = Number(process.env.PORT ?? 3000)

const server = serve({ fetch: app.fetch, port }, (info) => {
  console.log(`[server] listening on http://localhost:${info.port}`)
})

function shutdown(signal: string): void {
  console.log(`[server] ${signal} received, shutting down`)
  server.close(() => process.exit(0))
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
