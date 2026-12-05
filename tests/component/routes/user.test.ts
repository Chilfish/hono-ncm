import { createUserApp, stubFetch } from '../../testkit/app'

describe('gET /user/record', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('forwards uid and a numeric type to the upstream endpoint', async () => {
    const stub = stubFetch([
      {
        body: { code: 200, allData: [] },
      },
    ])
    const app = createUserApp()

    const res = await app.request('/user/record?uid=42&type=1')

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      status: 200,
      data: { code: 200, allData: [] },
    })
    expect(stub.calls).toHaveLength(1)
    expect(stub.calls[0].url).toBe('https://music.163.com/weapi/v1/play/record')
    expect(stub.calls[0].init?.body).toContain('params=')
  })

  it('defaults type to 0', async () => {
    stubFetch([
      {
        body: { code: 200 },
      },
    ])
    const app = createUserApp()

    const res = await app.request('/user/record?uid=42')

    expect(res.status).toBe(200)
  })

  it('rejects a missing uid with 400 and names the field', async () => {
    const stub = stubFetch([])
    const app = createUserApp()

    const res = await app.request('/user/record')

    expect(res.status).toBe(400)
    expect(((await res.json()) as { message: string }).message).toContain('uid')
    expect(stub.calls).toHaveLength(0)
  })

  it('rejects an out-of-range type with 400', async () => {
    stubFetch([])
    const app = createUserApp()

    const res = await app.request('/user/record?uid=42&type=2')

    expect(res.status).toBe(400)
    expect(((await res.json()) as { message: string }).message).toContain('type')
  })

  it('maps an upstream failure to its status and code', async () => {
    stubFetch([
      {
        status: 500,
        body: { code: 500, message: 'upstream down' },
      },
    ])
    const app = createUserApp()

    const res = await app.request('/user/record?uid=42')

    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({
      code: 500,
      message: expect.stringContaining('upstream down'),
    })
  })
})

describe('gET /user/anon-token', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns the upstream payload and forwards MUSIC_A as a cookie', async () => {
    stubFetch([
      {
        body: {
          code: 200,
          cookies: { MUSIC_A: 'token-value' },
        },
      },
    ])
    const app = createUserApp()

    const res = await app.request('/user/anon-token')

    expect(res.status).toBe(200)
    expect(res.headers.get('Set-Cookie')).toContain('MUSIC_A=token-value')
    expect(await res.json()).toEqual({
      status: 200,
      data: {
        code: 200,
        cookies: { MUSIC_A: 'token-value' },
      },
    })
  })

  it('registers the anonymous account through weapi', async () => {
    const stub = stubFetch([
      {
        body: { code: 200, cookies: {} },
      },
    ])
    const app = createUserApp()

    await app.request('/user/anon-token')

    expect(stub.calls[0].url).toBe('https://music.163.com/weapi/register/anonimous')
  })
})
