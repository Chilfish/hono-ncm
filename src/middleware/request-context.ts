import type { MiddlewareHandler } from 'hono'
import type { AppEnv } from '../types'

/** 读取请求 id；没挂中间件时返回 undefined。 */
export function requestIdOf(c: { get: (key: 'requestId') => string }): string | undefined {
  return c.get('requestId') || undefined
}

/**
 * 请求上下文：分配请求 id，记录结构化访问日志。
 * 优先复用 Cloudflare 的 `cf-ray`，这样日志里的 id 能直接和平台事件对上；
 * 其他运行时生成随机 UUID。响应头 `X-Request-Id` 和错误响应体里都会带上它。
 */
export function requestContext(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const requestId = c.req.header('cf-ray') ?? crypto.randomUUID()
    c.set('requestId', requestId)
    const startedAt = Date.now()

    await next()

    c.header('X-Request-Id', requestId)
    console.log(JSON.stringify({
      event: 'request.completed',
      requestId,
      method: c.req.method,
      path: c.req.path,
      status: c.res.status,
      durationMs: Date.now() - startedAt,
      cache: c.res.headers.get('X-Cache') ?? undefined,
    }))
  }
}
