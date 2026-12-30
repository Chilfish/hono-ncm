import type { MiddlewareHandler } from 'hono'

/**
 * 进程内响应缓存。
 * 上游数据变化慢，缓存能显著减少对 music.163.com 的请求。
 * 缓存键是「方法 + 完整 URL」，因此不同参数的请求天然隔离。
 * 只用内存：Workers isolate 之间不共享，但命中率高时收益足够，且不引入额外绑定。
 */

interface Entry {
  body: string
  status: number
  contentType: string
  expiresAt: number
}

const MAX_ENTRIES = 500
const store = new Map<string, Entry>()

export interface CacheOptions {
  /** 缓存时长（秒），0 表示跳过缓存；`resolveTtl` 优先。 */
  ttl?: number
  /** 按请求解析缓存时长，用于从 `c.env` 读取配置。 */
  resolveTtl?: (env: unknown) => number
}

export function cache(options: CacheOptions = {}): MiddlewareHandler {
  return async (c, next) => {
    const ttl = options.resolveTtl?.(c.env) ?? options.ttl ?? 0

    // 只缓存无副作用的 GET 请求。
    if (ttl <= 0 || c.req.method !== 'GET')
      return next()

    const cacheControl = c.req.header('cache-control') ?? ''
    // no-cache：跳过读取，回源后覆盖当前 isolate 的缓存；no-store：既不读也不写。
    const refresh = /\bno-cache\b/i.test(cacheControl) || c.req.header('x-cache-refresh') === '1'
    const noStore = /\bno-store\b/i.test(cacheControl)

    const key = `${c.req.method} ${c.req.url}`
    if (!refresh && !noStore) {
      const hit = store.get(key)
      if (hit && hit.expiresAt > Date.now()) {
        return new Response(hit.body, {
          status: hit.status,
          headers: { 'Content-Type': hit.contentType, 'X-Cache': 'HIT' },
        })
      }
    }

    await next()

    // 写 Cookie 的响应不缓存，否则会把别人的登录态复制给下一个请求。
    if (noStore || c.res.status !== 200 || c.res.headers.has('Set-Cookie'))
      return

    const body = await c.res.clone().text()
    if (store.size >= MAX_ENTRIES)
      store.clear()

    store.set(key, {
      body,
      status: c.res.status,
      contentType: c.res.headers.get('Content-Type') ?? 'application/json',
      expiresAt: Date.now() + ttl * 1000,
    })

    c.res = new Response(body, {
      status: c.res.status,
      headers: {
        ...Object.fromEntries(c.res.headers),
        'X-Cache': refresh
          ? 'REFRESH'
          : 'MISS',
      },
    })
  }
}

/** 测试用：清空缓存，避免用例之间互相影响。 */
export function clearCache(): void {
  store.clear()
}
