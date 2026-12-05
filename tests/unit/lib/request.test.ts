import { clearAnonToken, getAnonToken, setAnonToken } from '../../../src/lib/anon-token'
import { createRequest } from '../../../src/lib/request'

/** 只检查请求头与请求体，不校验加密结果（加密由 crypto 的向量测试覆盖）。 */
function captureFetch(body: unknown = { code: 200 }) {
  const calls: { url: string, init: RequestInit }[] = []
  vi.stubGlobal('fetch', vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(input),
      init: init ?? {},
    })
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'Set-Cookie': 'MUSIC_A=fresh-token; Path=/' },
    })
  }))
  return calls
}

function headersOf(init: RequestInit): Record<string, string> {
  return init.headers as Record<string, string>
}

describe('createRequest', () => {
  beforeEach(() => {
    clearAnonToken()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('defaults to a mobile UA and a referer', async () => {
    const calls = captureFetch()

    await createRequest('https://music.163.com/api/v6/playlist/detail', {
      body: { id: '1' },
    })

    const headers = headersOf(calls[0].init)
    expect(headers['User-Agent']).toMatch(/Mozilla\/5\.0/)
    expect(headers.Referer).toBe('https://music.163.com')
    expect(headers['Content-Type']).toBe('application/x-www-form-urlencoded')
  })

  it('forces the Edge UA for weapi and rewrites the path', async () => {
    const calls = captureFetch()

    await createRequest('https://music.163.com/api/v6/playlist/detail', {
      crypto: 'weapi',
      body: { id: '1' },
    })

    expect(headersOf(calls[0].init)['User-Agent']).toContain('Edg/116')
    expect(calls[0].url).toBe('https://music.163.com/weapi/v6/playlist/detail')
    expect(calls[0].init.body).toContain('encSecKey=')
  })

  it('routes linuxapi through the forward endpoint', async () => {
    const calls = captureFetch()

    await createRequest('https://music.163.com/api/song/detail', {
      crypto: 'linuxapi',
      body: { ids: '[1]' },
    })

    expect(calls[0].url).toBe('https://music.163.com/api/linux/forward')
    expect(calls[0].init.body).toContain('eparams=')
  })

  it('uses the eapi path and includes the header block', async () => {
    const calls = captureFetch()

    await createRequest('https://music.163.com/api/song/detail', {
      crypto: 'eapi',
      body: { ids: '[1]' },
    })

    expect(calls[0].url).toBe('https://music.163.com/eapi/song/detail')
    expect(headersOf(calls[0].init).Cookie).toContain('requestId=')
  })

  it('forwards ip headers when given', async () => {
    const calls = captureFetch()

    await createRequest('https://music.163.com/api/x', { ip: '1.2.3.4' })

    const headers = headersOf(calls[0].init)
    expect(headers['X-Real-IP']).toBe('1.2.3.4')
    expect(headers['X-Forwarded-For']).toBe('1.2.3.4')
  })

  it('keeps a raw cookie string untouched', async () => {
    const calls = captureFetch()

    await createRequest('https://music.163.com/api/x', { cookie: 'MUSIC_U=abc' })

    expect(headersOf(calls[0].init).Cookie).toBe('MUSIC_U=abc')
  })

  it('adds a stored anonymous token to the cookie object', async () => {
    setAnonToken('cached-token')
    const calls = captureFetch()

    await createRequest('https://music.163.com/api/x', {
      cookie: { os: 'ios' },
    })

    expect(headersOf(calls[0].init).Cookie).toContain('MUSIC_A=cached-token')
  })

  it('stores MUSIC_A returned by the upstream', async () => {
    captureFetch()

    const result = await createRequest('https://music.163.com/api/x')

    expect(result.data.cookies).toEqual({ MUSIC_A: 'fresh-token' })
    expect(getAnonToken(60)).toBe('fresh-token')
  })

  it('throws an NcmError with the upstream status on failure', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(
      JSON.stringify({ code: 301, message: '需要登录' }),
      {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      },
    )))

    await expect(createRequest('https://music.163.com/api/x')).rejects.toMatchObject({
      code: 301,
      status: 401,
    })
  })

  it('maps a network failure to 502', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new TypeError('fetch failed')
    }))

    await expect(createRequest('https://music.163.com/api/x')).rejects.toMatchObject({
      status: 502,
    })
  })
})
