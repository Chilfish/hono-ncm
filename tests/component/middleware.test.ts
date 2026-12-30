import type { AppEnv } from '../../src/types'
import { Hono } from 'hono'
import { NcmError } from '../../src/lib/errors'
import { cache, clearCache } from '../../src/middleware/cache'
import { errorHandler, toErrorBody } from '../../src/middleware/error'
import { requestContext } from '../../src/middleware/request-context'

describe('cache middleware', () => {
  afterEach(() => {
    clearCache()
  })

  function createApp() {
    let hits = 0
    const app = new Hono()
    app.use('/data', cache({ ttl: 60 }))
    app.get('/data', (c) => {
      hits += 1
      return c.json({ hits })
    })
    return {
      app,
      hits: () => hits,
    }
  }

  it('serves the second identical request from cache', async () => {
    const { app, hits } = createApp()

    const first = await app.request('/data')
    const second = await app.request('/data')

    expect(await first.json()).toEqual({ hits: 1 })
    expect(await second.json()).toEqual({ hits: 1 })
    expect(hits()).toBe(1)
    expect(second.headers.get('X-Cache')).toBe('HIT')
    expect(first.headers.get('X-Cache')).toBe('MISS')
  })

  it('keys the cache by the full URL', async () => {
    const { app, hits } = createApp()

    await app.request('/data?a=1')
    await app.request('/data?a=2')

    expect(hits()).toBe(2)
  })

  it('bypasses and refreshes the cache with Cache-Control: no-cache', async () => {
    const { app, hits } = createApp()

    await app.request('/data')
    const refreshed = await app.request('/data', {
      headers: { 'Cache-Control': 'no-cache' },
    })
    const next = await app.request('/data')

    expect(await refreshed.json()).toEqual({ hits: 2 })
    expect(refreshed.headers.get('X-Cache')).toBe('REFRESH')
    expect(await next.json()).toEqual({ hits: 2 })
    expect(next.headers.get('X-Cache')).toBe('HIT')
    expect(hits()).toBe(2)
  })

  it('does not read or write the cache with Cache-Control: no-store', async () => {
    const { app, hits } = createApp()

    await app.request('/data')
    const bypassed = await app.request('/data', {
      headers: { 'Cache-Control': 'no-store' },
    })
    const next = await app.request('/data')

    expect(await bypassed.json()).toEqual({ hits: 2 })
    expect(await next.json()).toEqual({ hits: 1 })
    expect(next.headers.get('X-Cache')).toBe('HIT')
    expect(hits()).toBe(2)
  })

  it('bypasses the cache when ttl is 0', async () => {
    let hits = 0
    const app = new Hono()
    app.use('/data', cache({ ttl: 0 }))
    app.get('/data', c => c.json({ hits: ++hits }))

    await app.request('/data')
    const second = await app.request('/data')

    expect(await second.json()).toEqual({ hits: 2 })
    expect(hits).toBe(2)
  })

  it('does not cache non-200 responses', async () => {
    let hits = 0
    const app = new Hono()
    app.use('/data', cache({ ttl: 60 }))
    app.get('/data', c => c.json({ hits: ++hits }, 500))

    await app.request('/data')
    await app.request('/data')

    expect(hits).toBe(2)
  })

  it('does not cache responses that set cookies', async () => {
    let hits = 0
    const app = new Hono()
    app.use('/data', cache({ ttl: 60 }))
    app.get('/data', (c) => {
      c.header('Set-Cookie', 'MUSIC_A=abc; Path=/')
      return c.json({ hits: ++hits })
    })

    await app.request('/data')
    await app.request('/data')

    expect(hits).toBe(2)
  })
})

describe('error handler', () => {
  it('maps an NcmError to its own status and code', async () => {
    const app = new Hono()
    app.onError(errorHandler)
    app.get('/boom', () => {
      throw new NcmError('上游失败', { code: 301, status: 502 })
    })

    const res = await app.request('/boom')

    expect(res.status).toBe(502)
    expect(await res.json()).toEqual({ code: 301, message: '上游失败' })
  })

  it('maps an unexpected error to 500', async () => {
    const app = new Hono()
    app.onError(errorHandler)
    app.get('/boom', () => {
      throw new Error('boom')
    })

    const res = await app.request('/boom')

    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({ code: 500, message: 'boom' })
  })

  it('falls back to 500 for an out-of-range status', async () => {
    const app = new Hono()
    app.onError(errorHandler)
    app.get('/boom', () => {
      throw new NcmError('bad status', { code: 1, status: 999 })
    })

    const res = await app.request('/boom')

    expect(res.status).toBe(500)
  })

  it('stringifies non-error values', () => {
    expect(toErrorBody('plain string')).toEqual({ code: 500, message: 'plain string' })
  })
})

describe('request context', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('uses cf-ray as the request id and logs a structured access line', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const app = new Hono<AppEnv>()
    app.use('*', requestContext())
    app.get('/ok', c => c.json({
      requestId: c.get('requestId'),
    }))

    const res = await app.request('/ok', {
      headers: { 'cf-ray': 'ray-1' },
    })

    expect(res.headers.get('X-Request-Id')).toBe('ray-1')
    expect(await res.json()).toEqual({ requestId: 'ray-1' })
    expect(JSON.parse(log.mock.calls.at(-1)?.[0] as string)).toMatchObject({
      event: 'request.completed',
      requestId: 'ray-1',
      method: 'GET',
      path: '/ok',
      status: 200,
    })
  })

  it('generates a request id when cf-ray is missing', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const app = new Hono<AppEnv>()
    app.use('*', requestContext())
    app.get('/ok', c => c.json({
      requestId: c.get('requestId'),
    }))

    const res = await app.request('/ok')

    const body = await res.json() as { requestId: string }
    expect(body.requestId).toBeTruthy()
    expect(res.headers.get('X-Request-Id')).toBe(body.requestId)
  })

  it('keeps the request id header on cached responses', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    clearCache()
    const app = new Hono<AppEnv>()
    app.use('*', requestContext())
    app.use('*', cache({ ttl: 60 }))
    app.get('/data', c => c.json({ ok: true }))

    await app.request('/data')
    const second = await app.request('/data', {
      headers: { 'cf-ray': 'ray-2' },
    })

    expect(second.headers.get('X-Cache')).toBe('HIT')
    expect(second.headers.get('X-Request-Id')).toBe('ray-2')
    clearCache()
  })
})

describe('error handler observability', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('logs the error as searchable JSON and returns requestId to the caller', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {})
    const app = new Hono<AppEnv>()
    app.use('*', requestContext())
    app.onError(errorHandler)
    app.get('/boom', () => {
      throw new NcmError('上游失败', { code: 301, status: 502 })
    })

    const res = await app.request('/boom', {
      headers: { 'cf-ray': 'ray-3' },
    })

    expect(res.status).toBe(502)
    expect(res.headers.get('X-Request-Id')).toBe('ray-3')
    expect(await res.json()).toEqual({
      code: 301,
      message: '上游失败',
      requestId: 'ray-3',
    })
    expect(JSON.parse(errorLog.mock.calls.at(-1)?.[0] as string)).toMatchObject({
      event: 'request.error',
      requestId: 'ray-3',
      method: 'GET',
      path: '/boom',
      status: 502,
      code: 301,
      message: '上游失败',
      errorName: 'NcmError',
    })
    expect(log).toBeDefined()
  })

  it('logs the stack for unexpected errors', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {})
    const app = new Hono<AppEnv>()
    app.use('*', requestContext())
    app.onError(errorHandler)
    app.get('/boom', () => {
      throw new TypeError('boom')
    })

    await app.request('/boom')

    const logged = JSON.parse(errorLog.mock.calls.at(-1)?.[0] as string) as { stack?: string }
    expect(logged.stack).toContain('TypeError: boom')
  })
})
