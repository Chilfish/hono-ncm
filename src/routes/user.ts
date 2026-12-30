import type { UpstreamPlaylist } from '../lib/playlist'
import type { NcmResponse } from '../lib/request'
import type { UserRecordSummary } from '../schemas/user'
import type { AppEnv } from '../types'
import { createRoute, OpenAPIHono } from '@hono/zod-openapi'
import { setCookie } from 'hono/cookie'
import { readConfig } from '../config'
import { readCookie } from '../lib/cookie'
import { buildAnonymousUsername } from '../lib/crypto'
import { errorFromResponse, isHttpErrorStatus } from '../lib/errors'
import { enrichSong } from '../lib/media'
import { summarizePlaylist } from '../lib/playlist'
import { createRequest } from '../lib/request'
import { validationHook } from '../middleware/validate'
import { errorResponse } from '../schemas/common'
import {
  AnonTokenResponseSchema,
  UserPlaylistQuerySchema,
  UserPlaylistResponseSchema,
  UserRecordQuerySchema,
  UserRecordResponseSchema,
  UserRecordTrendsQuerySchema,
  UserRecordTrendsResponseSchema,
} from '../schemas/user'

interface RecordSong {
  dt?: number
  ar?: { id?: number, name?: string }[]
  al?: { id?: number, name?: string, picUrl?: string }
}

interface RecordItem {
  playCount?: number
  song?: RecordSong
}

interface AggregatedItem {
  id: number
  name: string
  playCount: number
  songCount: number
  picUrl?: string
}

const TOP_LIMIT = 5

function enrichRecordItems(items?: RecordItem[]): RecordItem[] | undefined {
  return items?.map(item => item.song
    ? {
        ...item,
        song: enrichSong(item.song),
      }
    : item)
}

/** 聚合播放记录，补齐上游没有的榜单视角。 */
function summarizeRecords(items: RecordItem[] = [], type: 'week' | 'all'): UserRecordSummary {
  let totalPlayCount = 0
  let totalDurationMs = 0
  const artists = new Map<number, AggregatedItem>()
  const albums = new Map<number, AggregatedItem>()

  for (const item of items) {
    const playCount = item.playCount ?? 0
    totalPlayCount += playCount
    totalDurationMs += (item.song?.dt ?? 0) * playCount

    for (const artist of item.song?.ar ?? []) {
      if (artist.id === undefined || !artist.name)
        continue
      const current = artists.get(artist.id) ?? {
        id: artist.id,
        name: artist.name,
        playCount: 0,
        songCount: 0,
      }
      current.playCount += playCount
      current.songCount += 1
      artists.set(artist.id, current)
    }

    const album = item.song?.al
    if (album?.id !== undefined && album.name) {
      const current = albums.get(album.id) ?? {
        id: album.id,
        name: album.name,
        playCount: 0,
        songCount: 0,
        picUrl: album.picUrl,
      }
      current.playCount += playCount
      current.songCount += 1
      albums.set(album.id, current)
    }
  }

  const top = (map: Map<number, AggregatedItem>): AggregatedItem[] =>
    [
      ...map.values(),
    ]
      .sort((a, b) => b.playCount - a.playCount || b.songCount - a.songCount)
      .slice(0, TOP_LIMIT)

  return {
    type,
    songCount: items.length,
    totalPlayCount,
    totalDurationMs,
    topArtists: top(artists),
    topAlbums: top(albums),
  }
}

const anonTokenRoute = createRoute({
  method: 'get',
  path: '/anon-token',
  tags: ['user'],
  summary: '注册匿名账号',
  description: '向上游注册一个匿名账号，把返回的 Cookie 通过 `Set-Cookie` 透传给客户端，有效期 30 天。',
  responses: {
    200: {
      content: {
        'application/json': { schema: AnonTokenResponseSchema },
      },
      description: '注册成功，同时下发 Cookie',
    },
    502: errorResponse('上游请求失败'),
  },
})

const recordRoute = createRoute({
  method: 'get',
  path: '/record',
  tags: ['user'],
  summary: '获取播放记录',
  description: '返回上游 `weapi/v1/play/record` 的结果，并附带 `summary` 聚合统计。歌曲封面已补齐 https 与多尺寸字段。',
  request: { query: UserRecordQuerySchema },
  responses: {
    200: {
      content: {
        'application/json': { schema: UserRecordResponseSchema },
      },
      description: '上游 `weapi/v1/play/record` 的结果与统计',
    },
    400: errorResponse('参数校验失败'),
    502: errorResponse('上游请求失败'),
  },
})

const recordTrendsRoute = createRoute({
  method: 'get',
  path: '/record/trends',
  tags: ['user'],
  summary: '获取播报记录趋势统计',
  description: '同时取最近一周与全部时间的播放记录，返回两个区间的聚合统计用于对比。上游只提供这两个区间，没有按月数据。',
  request: { query: UserRecordTrendsQuerySchema },
  responses: {
    200: {
      content: {
        'application/json': { schema: UserRecordTrendsResponseSchema },
      },
      description: '最近一周与全部时间的统计',
    },
    400: errorResponse('参数校验失败'),
    502: errorResponse('上游请求失败'),
  },
})

const playlistRoute = createRoute({
  method: 'get',
  path: '/playlist',
  tags: ['user'],
  summary: '获取用户歌单',
  description: '返回用户创建与收藏的歌单列表，字段与 `/playlist/detail` 的 `playlist` 一致。',
  request: { query: UserPlaylistQuerySchema },
  responses: {
    200: {
      content: {
        'application/json': { schema: UserPlaylistResponseSchema },
      },
      description: '用户歌单列表',
    },
    400: errorResponse('参数校验失败'),
    502: errorResponse('上游请求失败'),
  },
})

interface PlayRecordData {
  code: number
  weekData?: RecordItem[]
  allData?: RecordItem[]
}

interface UserPlaylistData {
  code: number
  message?: string
  more?: boolean
  playlist?: UpstreamPlaylist[]
}

/**
 * 用户相关接口。
 * 路由定义与 handler 分开：前者用于生成 OpenAPI，后者只关心业务。
 */
export const userRoutes = new OpenAPIHono<AppEnv>({ defaultHook: validationHook })
  .openapi(anonTokenRoute, async (c) => {
    const config = readConfig(c.env)
    const result = await createRequest<{
      code: number
      userId?: number
      createTime?: number
      cookies?: Record<string, string>
    }>(
      'https://music.163.com/api/register/anonimous',
      {
        method: 'POST',
        crypto: 'weapi',
        body: {
          username: buildAnonymousUsername(),
        },
      },
      config,
    )

    for (const [key, value] of Object.entries(result.data.cookies ?? {}))
      setCookie(c, key, value, { maxAge: 60 * 60 * 24 * 30, path: '/' })

    // 原样透传上游字段，只补齐 `cookies`，避免调用方依赖的字段被裁掉。
    return c.json(
      {
        status: result.status,
        data: { ...result.data, cookies: result.data.cookies ?? {} },
      },
      200,
    )
  })
  .openapi(recordRoute, async (c) => {
    const config = readConfig(c.env)
    const { uid, type } = c.req.valid('query')
    const result = await createRequest<PlayRecordData>(
      'https://music.163.com/weapi/v1/play/record',
      {
        method: 'POST',
        crypto: 'weapi',
        cookie: readCookie(c.req.header('cookie'), config),
        body: {
          uid,
          type: Number(type),
        },
      },
      config,
    )

    const isWeek = type === '1'
    const summary = summarizeRecords(
      isWeek
        ? result.data.weekData
        : result.data.allData,
      isWeek
        ? 'week'
        : 'all',
    )

    return c.json(
      {
        status: result.status,
        data: {
          ...result.data,
          weekData: enrichRecordItems(result.data.weekData),
          allData: enrichRecordItems(result.data.allData),
          summary,
        },
      },
      200,
    )
  })
  .openapi(recordTrendsRoute, async (c) => {
    const config = readConfig(c.env)
    const { uid } = c.req.valid('query')
    const cookie = readCookie(c.req.header('cookie'), config)
    const requestRecord = (type: number): Promise<NcmResponse<PlayRecordData>> => createRequest<PlayRecordData>(
      'https://music.163.com/weapi/v1/play/record',
      {
        method: 'POST',
        crypto: 'weapi',
        cookie,
        body: { uid, type },
      },
      config,
    )

    const [week, all] = await Promise.all([
      requestRecord(1),
      requestRecord(0),
    ])

    return c.json(
      {
        status: week.status,
        data: {
          code: week.data.code ?? 200,
          week: summarizeRecords(week.data.weekData, 'week'),
          all: summarizeRecords(all.data.allData, 'all'),
        },
      },
      200,
    )
  })
  .openapi(playlistRoute, async (c) => {
    const config = readConfig(c.env)
    const { uid, limit, offset } = c.req.valid('query')
    const result = await createRequest<UserPlaylistData>(
      'https://music.163.com/api/user/playlist/',
      {
        method: 'POST',
        crypto: 'weapi',
        cookie: readCookie(c.req.header('cookie'), config),
        body: {
          uid,
          limit: String(limit),
          offset: String(offset),
        },
      },
      config,
    )

    if (!Array.isArray(result.data.playlist)) {
      const code = result.data.code
      throw errorFromResponse(
        `[user/playlist] 获取歌单列表失败：${result.data.message ?? '上游未返回歌单列表'}`,
        isHttpErrorStatus(code)
          ? code
          : 502,
        code,
      )
    }

    return c.json(
      {
        status: result.status,
        data: {
          code: result.data.code ?? 200,
          more: result.data.more,
          playlists: result.data.playlist.map(item => summarizePlaylist(item.id ?? 0, item)),
        },
      },
      200,
    )
  })
