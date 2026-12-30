import type { ConfigSource } from './config'
import type { AppEnv } from './types'
import { swaggerUI } from '@hono/swagger-ui'
import { OpenAPIHono } from '@hono/zod-openapi'
import { cors } from 'hono/cors'
import { readConfig } from './config'
import { cache } from './middleware/cache'
import { errorHandler } from './middleware/error'
import { requestContext, requestIdOf } from './middleware/request-context'
import { llmsTxt } from './openapi/llms'
import { playlistRoutes } from './routes/playlist'
import { songRoutes } from './routes/song'
import { userRoutes } from './routes/user'

/**
 * 应用装配。
 * 中间件、错误处理、路由挂载与文档端点都集中在这里，
 * 入口只负责启动，因此测试可以直接 `app.request()` 而不用拉起服务器。
 */
export const app = new OpenAPIHono<AppEnv>()

app.use('*', requestContext())
app.use('*', cors())
app.use('*', cache({
  resolveTtl: env => readConfig(env as ConfigSource).cacheTtl,
}))

app.onError(errorHandler)

app.get('/', c => c.redirect('/api'))
app.get('/api', c => c.json({ message: 'hello world' }))

app.route('/user', userRoutes)
app.route('/playlist', playlistRoutes)
app.route('/song', songRoutes)

/** OpenAPI 文档：`/openapi.json` 供工具消费，`/doc` 是可交互的 Swagger UI。 */
app.doc('/openapi.json', {
  openapi: '3.1.0',
  info: {
    title: 'hono-ncm API',
    version: '0.0.0',
    description: '网易云音乐 API 的 Hono 实现，部署在 Cloudflare Workers。',
  },
  servers: [
    { url: 'https://ncmm.chilfish.top', description: '线上实例' },
  ],
})

app.get('/doc', swaggerUI({ url: '/openapi.json' }))

/** 面向 Agent 的入口，按 llms.txt 规范手写，链接指向本服务可访问的资源。 */
app.get('/llms.txt', (c) => {
  c.header('Content-Type', 'text/markdown; charset=utf-8')
  return c.body(llmsTxt)
})

app.notFound((c) => {
  const requestId = requestIdOf(c)
  return c.json({
    code: 404,
    message: `接口不存在：${c.req.path}`,
    ...(requestId
      ? { requestId }
      : {}),
  }, 404)
})

export type AppType = typeof app

export default app
