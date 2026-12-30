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
      data: {
        code: 200,
        allData: [],
        summary: {
          type: 'week',
          songCount: 0,
          totalPlayCount: 0,
          totalDurationMs: 0,
          topArtists: [],
          topAlbums: [],
        },
      },
    })
    expect(stub.calls).toHaveLength(1)
    expect(stub.calls[0].url).toBe('https://music.163.com/weapi/v1/play/record')
    expect(stub.calls[0].init?.body).toContain('params=')
  })

  it('summarizes the requested range with top artists and albums', async () => {
    stubFetch([
      {
        body: {
          code: 200,
          weekData: [
            {
              playCount: 10,
              score: 100,
              song: {
                dt: 1000,
                ar: [
                  { id: 1, name: '歌手 A' },
                ],
                al: { id: 10, name: '专辑 X', picUrl: 'https://p1.music.126.net/x.jpg' },
              },
            },
            {
              playCount: 5,
              score: 50,
              song: {
                dt: 2000,
                ar: [
                  { id: 1, name: '歌手 A' },
                  { id: 2, name: '歌手 B' },
                ],
                al: { id: 11, name: '专辑 Y' },
              },
            },
          ],
        },
      },
    ])
    const app = createUserApp()

    const res = await app.request('/user/record?uid=42&type=1')

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      status: 200,
      data: {
        code: 200,
        weekData: expect.any(Array),
        summary: {
          type: 'week',
          songCount: 2,
          totalPlayCount: 15,
          totalDurationMs: 20000,
          topArtists: [
            {
              id: 1,
              name: '歌手 A',
              playCount: 15,
              songCount: 2,
            },
            {
              id: 2,
              name: '歌手 B',
              playCount: 5,
              songCount: 1,
            },
          ],
          topAlbums: [
            {
              id: 10,
              name: '专辑 X',
              playCount: 10,
              songCount: 1,
              picUrl: 'https://p1.music.126.net/x.jpg',
            },
            {
              id: 11,
              name: '专辑 Y',
              playCount: 5,
              songCount: 1,
            },
          ],
        },
      },
    })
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

describe('gET /user/record/trends', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns summaries for both week and all ranges', async () => {
    const stub = stubFetch([
      {
        body: {
          code: 200,
          weekData: [
            {
              playCount: 10,
              song: {
                dt: 1000,
                ar: [
                  { id: 1, name: '歌手 A' },
                ],
                al: { id: 10, name: '专辑 X' },
              },
            },
          ],
        },
      },
      {
        body: {
          code: 200,
          allData: [
            {
              playCount: 100,
              song: {
                dt: 2000,
                ar: [
                  { id: 1, name: '歌手 A' },
                  { id: 2, name: '歌手 B' },
                ],
                al: { id: 11, name: '专辑 Y' },
              },
            },
          ],
        },
      },
    ])
    const app = createUserApp()

    const res = await app.request('/user/record/trends?uid=42')

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      status: 200,
      data: {
        code: 200,
        week: {
          type: 'week',
          songCount: 1,
          totalPlayCount: 10,
          totalDurationMs: 10000,
          topArtists: [
            {
              id: 1,
              name: '歌手 A',
              playCount: 10,
              songCount: 1,
            },
          ],
          topAlbums: [
            {
              id: 10,
              name: '专辑 X',
              playCount: 10,
              songCount: 1,
            },
          ],
        },
        all: {
          type: 'all',
          songCount: 1,
          totalPlayCount: 100,
          totalDurationMs: 200000,
          topArtists: [
            {
              id: 1,
              name: '歌手 A',
              playCount: 100,
              songCount: 1,
            },
            {
              id: 2,
              name: '歌手 B',
              playCount: 100,
              songCount: 1,
            },
          ],
          topAlbums: [
            {
              id: 11,
              name: '专辑 Y',
              playCount: 100,
              songCount: 1,
            },
          ],
        },
      },
    })
    expect(stub.calls).toHaveLength(2)
    expect(stub.calls.every(call => call.url === 'https://music.163.com/weapi/v1/play/record')).toBe(true)
  })
})

describe('gET /user/playlist', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns summarized playlists with normalized covers', async () => {
    const stub = stubFetch([
      {
        body: {
          code: 200,
          more: false,
          playlist: [
            {
              id: 2648568306,
              name: '我喜欢的音乐',
              coverImgUrl: 'http://p1.music.126.net/cover.jpg',
              trackCount: 20,
              creator: { userId: 1, nickname: 'chilfish', avatarUrl: 'http://avatar.example/a.jpg' },
            },
          ],
        },
      },
    ])
    const app = createUserApp()

    const res = await app.request('/user/playlist?uid=42&limit=10&offset=0')

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      status: 200,
      data: {
        code: 200,
        more: false,
        playlists: [
          {
            id: 2648568306,
            name: '我喜欢的音乐',
            coverImgUrl: 'https://p1.music.126.net/cover.jpg',
            coverImgUrlSmall: 'https://p1.music.126.net/cover.jpg?param=128y128',
            coverImgUrlMedium: 'https://p1.music.126.net/cover.jpg?param=320y320',
            coverImgUrlLarge: 'https://p1.music.126.net/cover.jpg?param=640y640',
            trackCount: 20,
            creator: { userId: 1, nickname: 'chilfish', avatarUrl: 'https://avatar.example/a.jpg' },
          },
        ],
      },
    })
    expect(stub.calls[0].url).toBe('https://music.163.com/weapi/user/playlist/')
  })

  it('maps a missing playlist list to 502', async () => {
    stubFetch([
      {
        body: { code: 200 },
      },
    ])
    const app = createUserApp()

    const res = await app.request('/user/playlist?uid=42')

    expect(res.status).toBe(502)
  })

  it('rejects a non-numeric uid with 400', async () => {
    const stub = stubFetch([])
    const app = createUserApp()

    const res = await app.request('/user/playlist?uid=abc')

    expect(res.status).toBe(400)
    expect(stub.calls).toHaveLength(0)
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
