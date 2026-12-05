import { Hono } from 'hono'
import { NcmError } from '../../src/lib/errors'
import { cache, clearCache } from '../../src/middleware/cache'
import { errorHandler, toErrorBody } from '../../src/middleware/error'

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
