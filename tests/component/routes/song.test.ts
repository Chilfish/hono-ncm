import { createRouteApp, stubFetch } from '../../testkit/app'

describe('gET /song/detail', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns enriched songs with https and sized covers', async () => {
    const stub = stubFetch([
      {
        body: {
          code: 200,
          songs: [
            {
              id: 1,
              name: 'White Lies',
              al: {
                id: 10,
                name: 'Album',
                picUrl: 'http://p1.music.126.net/a.jpg',
              },
            },
          ],
        },
      },
    ])
    const app = createRouteApp()

    const res = await app.request('/song/detail?ids=1,2')

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      status: 200,
      data: {
        code: 200,
        songs: [
          {
            id: 1,
            name: 'White Lies',
            al: {
              id: 10,
              name: 'Album',
              picUrl: 'https://p1.music.126.net/a.jpg',
              picUrlSmall: 'https://p1.music.126.net/a.jpg?param=128y128',
              picUrlMedium: 'https://p1.music.126.net/a.jpg?param=320y320',
              picUrlLarge: 'https://p1.music.126.net/a.jpg?param=640y640',
            },
          },
        ],
      },
    })
    expect(stub.calls[0].url).toBe('https://music.163.com/weapi/v3/song/detail')
  })

  it('rejects invalid ids with 400', async () => {
    const stub = stubFetch([])
    const app = createRouteApp()

    const res = await app.request('/song/detail?ids=1,abc')

    expect(res.status).toBe(400)
    expect(((await res.json()) as { message: string }).message).toContain('ids')
    expect(stub.calls).toHaveLength(0)
  })

  it('maps a missing songs field to 502', async () => {
    stubFetch([
      {
        body: { code: 200 },
      },
    ])
    const app = createRouteApp()

    const res = await app.request('/song/detail?ids=1')

    expect(res.status).toBe(502)
  })
})

describe('gET /song/lyric', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns lyrics from the upstream', async () => {
    const stub = stubFetch([
      {
        body: {
          code: 200,
          lrc: { version: 1, lyric: '[00:00.000]hello' },
          tlyric: { version: 1, lyric: '[00:00.000]你好' },
        },
      },
    ])
    const app = createRouteApp()

    const res = await app.request('/song/lyric?id=186016')

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      status: 200,
      data: {
        code: 200,
        lrc: { version: 1, lyric: '[00:00.000]hello' },
        tlyric: { version: 1, lyric: '[00:00.000]你好' },
      },
    })
    expect(stub.calls[0].url).toBe('https://music.163.com/weapi/song/lyric')
  })

  it('rejects a non-numeric id with 400', async () => {
    const stub = stubFetch([])
    const app = createRouteApp()

    const res = await app.request('/song/lyric?id=abc')

    expect(res.status).toBe(400)
    expect(stub.calls).toHaveLength(0)
  })

  it('maps an upstream error code to a 4xx / 5xx status', async () => {
    stubFetch([
      {
        body: { code: 404, message: '歌曲不存在' },
      },
    ])
    const app = createRouteApp()

    const res = await app.request('/song/lyric?id=1')

    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({
      code: 404,
      message: expect.stringContaining('歌曲不存在'),
    })
  })
})
