import { createRouteApp, stubFetch } from '../../testkit/app'

const detailBody = {
  code: 200,
  playlist: {
    id: 2648568306,
    name: '我喜欢的音乐',
    coverImgUrl: 'http://p1.music.126.net/cover.jpg',
    description: '收藏',
    trackCount: 3,
    playCount: 100,
    subscribedCount: 2,
    shareCount: 1,
    updateTime: 1700000000000,
    createTime: 1600000000000,
    tags: ['流行'],
    creator: { userId: 1, nickname: 'chilfish', avatarUrl: 'http://avatar.example/a.jpg' },
    trackIds: [
      { id: 1 },
      { id: 2 },
      { id: 3 },
    ],
  },
}

const playlistSummary = {
  id: 2648568306,
  name: '我喜欢的音乐',
  coverImgUrl: 'https://p1.music.126.net/cover.jpg',
  coverImgUrlSmall: 'https://p1.music.126.net/cover.jpg?param=128y128',
  coverImgUrlMedium: 'https://p1.music.126.net/cover.jpg?param=320y320',
  coverImgUrlLarge: 'https://p1.music.126.net/cover.jpg?param=640y640',
  description: '收藏',
  trackCount: 3,
  playCount: 100,
  subscribedCount: 2,
  shareCount: 1,
  updateTime: 1700000000000,
  createTime: 1600000000000,
  tags: ['流行'],
  creator: { userId: 1, nickname: 'chilfish', avatarUrl: 'https://avatar.example/a.jpg' },
}

describe('gET /playlist/detail', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns the playlist summary without songs', async () => {
    const stub = stubFetch([
      { body: detailBody },
    ])
    const app = createRouteApp()

    const res = await app.request('/playlist/detail?id=2648568306')

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      status: 200,
      data: { code: 200, playlist: playlistSummary },
    })
    expect(stub.calls[0].url).toBe('https://music.163.com/api/v6/playlist/detail')
    expect(stub.calls[0].init?.body).toContain('n=1')
  })

  it('falls back to 404 when the playlist is missing', async () => {
    stubFetch([
      {
        body: { code: 200, message: '歌单不存在' },
      },
    ])
    const app = createRouteApp()

    const res = await app.request('/playlist/detail?id=0')

    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({
      code: 404,
      message: expect.stringContaining('歌单不存在'),
    })
  })

  it('rejects a missing id with 400', async () => {
    const stub = stubFetch([])
    const app = createRouteApp()

    const res = await app.request('/playlist/detail')

    expect(res.status).toBe(400)
    expect(((await res.json()) as { message: string }).message).toContain('id')
    expect(stub.calls).toHaveLength(0)
  })
})

describe('gET /playlist/track/all', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns songs from both upstream calls', async () => {
    const stub = stubFetch([
      { body: detailBody },
      {
        body: {
          code: 200,
          songs: [
            { id: 1 },
            { id: 2 },
            { id: 3 },
          ],
        },
      },
    ])
    const app = createRouteApp()

    const res = await app.request('/playlist/track/all?id=24381616')

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      status: 200,
      data: {
        code: 200,
        playlist: playlistSummary,
        songs: [
          { id: 1 },
          { id: 2 },
          { id: 3 },
        ],
      },
    })
    expect(stub.calls.map(call => call.url)).toEqual([
      'https://music.163.com/api/v6/playlist/detail',
      'https://music.163.com/weapi/v3/song/detail',
    ])
  })

  it('sends every track id when limit is omitted', async () => {
    const stub = stubFetch([
      { body: detailBody },
      {
        body: { code: 200, songs: [] },
      },
    ])
    const app = createRouteApp()

    await app.request('/playlist/track/all?id=24381616')

    const params = new URLSearchParams(stub.calls[1].init?.body as string)
    const [, encrypted] = params.entries().next().value as [string, string]
    expect(encrypted).toBeTruthy()
  })

  it('rejects a missing id with 400 and names the field', async () => {
    const stub = stubFetch([])
    const app = createRouteApp()

    const res = await app.request('/playlist/track/all')

    expect(res.status).toBe(400)
    expect(((await res.json()) as { message: string }).message).toContain('id')
    expect(stub.calls).toHaveLength(0)
  })

  it('rejects a negative offset with 400', async () => {
    stubFetch([])
    const app = createRouteApp()

    const res = await app.request('/playlist/track/all?id=1&offset=-1')

    expect(res.status).toBe(400)
    expect(((await res.json()) as { message: string }).message).toContain('offset')
  })

  it('fails with 404 when the playlist is missing', async () => {
    stubFetch([
      {
        body: { code: 404, message: '歌单不存在' },
      },
    ])
    const app = createRouteApp()

    const res = await app.request('/playlist/track/all?id=0')

    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({
      code: 404,
      message: expect.stringContaining('歌单不存在'),
    })
  })

  it('fails with 404 when the playlist is missing with a success business code', async () => {
    stubFetch([
      {
        body: { code: 200, message: '歌单不存在' },
      },
    ])
    const app = createRouteApp()

    const res = await app.request('/playlist/track/all?id=0')

    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({
      code: 404,
      message: expect.stringContaining('歌单不存在'),
    })
  })

  it('fails with 502 when the playlist detail has no trackIds', async () => {
    stubFetch([
      {
        body: { code: 200, playlist: {} },
      },
    ])
    const app = createRouteApp()

    const res = await app.request('/playlist/track/all?id=24381616')

    expect(res.status).toBe(502)
    expect(await res.json()).toEqual({
      code: 502,
      message: expect.stringContaining('trackIds'),
    })
  })

  it('fails when the song lookup returns no songs', async () => {
    stubFetch([
      { body: detailBody },
      {
        body: { code: 404, message: '歌曲不存在' },
      },
    ])
    const app = createRouteApp()

    const res = await app.request('/playlist/track/all?id=24381616')

    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({
      code: 404,
      message: expect.stringContaining('歌曲不存在'),
    })
  })
})
