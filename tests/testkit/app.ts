import type { AppEnv } from '../../src/types'
import { Hono } from 'hono'
import { errorHandler } from '../../src/middleware/error'
import { playlistRoutes } from '../../src/routes/playlist'
import { songRoutes } from '../../src/routes/song'
import { userRoutes } from '../../src/routes/user'

export function createRouteApp(): Hono<AppEnv> {
  const app = new Hono<AppEnv>()
  app.onError(errorHandler)
  app.route('/user', userRoutes)
  app.route('/playlist', playlistRoutes)
  app.route('/song', songRoutes)
  return app
}

/** 兼容旧命名，只挂用户路由的应用。 */
export const createUserApp = createRouteApp

export interface StubResponse {
  status?: number
  body?: unknown
  headers?: Record<string, string>
}

export interface FetchStub {
  calls: { url: string, init: RequestInit | undefined }[]
  remaining: () => number
}

/** 用队列化的 fetch 桩替换全局 fetch，返回可检查调用记录与剩余响应的句柄。 */
export function stubFetch(responses: StubResponse[]): FetchStub {
  const calls: { url: string, init: RequestInit | undefined }[] = []
  const queue = [...responses]

  const mock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string'
      ? input
      : input.toString()
    calls.push({ url, init })
    const next = queue.shift()
    if (!next)
      throw new Error(`stubFetch: unexpected request to ${url}`)

    return new Response(JSON.stringify(next.body ?? {}), {
      status: next.status ?? 200,
      headers: next.headers,
    })
  })

  vi.stubGlobal('fetch', mock)
  return {
    calls,
    remaining: () => queue.length,
  }
}
