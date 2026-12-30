import type { Song } from '../schemas/song'
import type { AppEnv } from '../types'
import { createRoute, OpenAPIHono } from '@hono/zod-openapi'
import { readConfig } from '../config'
import { readCookie } from '../lib/cookie'
import { errorFromResponse, isHttpErrorStatus } from '../lib/errors'
import { enrichSongs } from '../lib/media'
import { createRequest } from '../lib/request'
import { validationHook } from '../middleware/validate'
import { errorResponse } from '../schemas/common'
import {
  LyricQuerySchema,
  LyricResponseSchema,
  SongDetailQuerySchema,
  SongDetailResponseSchema,
} from '../schemas/song'

interface SongDetailData {
  code: number
  message?: string
  songs?: Song[]
}

interface LyricData {
  code: number
  message?: string
  lrc?: { version?: number, lyric?: string }
  tlyric?: { version?: number, lyric?: string }
  romalrc?: { version?: number, lyric?: string }
  klyric?: { version?: number, lyric?: string }
  noLyric?: boolean
}

const detailRoute = createRoute({
  method: 'get',
  path: '/detail',
  tags: ['song'],
  summary: '获取歌曲详情',
  description: '按歌曲 id 批量查询详情。封面已补齐 https 与多尺寸字段。',
  request: { query: SongDetailQuerySchema },
  responses: {
    200: {
      content: {
        'application/json': { schema: SongDetailResponseSchema },
      },
      description: '歌曲列表',
    },
    400: errorResponse('参数校验失败'),
    502: errorResponse('上游请求失败'),
  },
})

const lyricRoute = createRoute({
  method: 'get',
  path: '/lyric',
  tags: ['song'],
  summary: '获取歌词',
  description: '返回原文歌词、翻译歌词与罗马音歌词；没有歌词时上游返回 `noLyric`。',
  request: { query: LyricQuerySchema },
  responses: {
    200: {
      content: {
        'application/json': { schema: LyricResponseSchema },
      },
      description: '歌词',
    },
    400: errorResponse('参数校验失败'),
    502: errorResponse('上游请求失败'),
  },
})

export const songRoutes = new OpenAPIHono<AppEnv>({ defaultHook: validationHook })
  .openapi(detailRoute, async (c) => {
    const config = readConfig(c.env)
    const { ids } = c.req.valid('query')
    const songIds = ids.split(',').map(Number)
    const cParam = JSON.stringify(songIds.map(id => ({
      id: String(id),
      v: 0,
    })))

    const result = await createRequest<SongDetailData>(
      'https://music.163.com/api/v3/song/detail',
      {
        method: 'POST',
        crypto: 'weapi',
        cookie: readCookie(c.req.header('cookie'), config),
        body: { c: cParam },
      },
      config,
    )

    if (!Array.isArray(result.data.songs)) {
      const code = result.data.code
      throw errorFromResponse(
        `[song/detail] 获取歌曲失败：${result.data.message ?? '上游未返回歌曲列表'}`,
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
          songs: enrichSongs(result.data.songs),
        },
      },
      200,
    )
  })
  .openapi(lyricRoute, async (c) => {
    const config = readConfig(c.env)
    const { id } = c.req.valid('query')

    const result = await createRequest<LyricData>(
      'https://music.163.com/api/song/lyric',
      {
        method: 'POST',
        crypto: 'weapi',
        cookie: readCookie(c.req.header('cookie'), config),
        body: {
          id,
          tv: -1,
          lv: -1,
          rv: -1,
          kv: -1,
          _nmclfl: 1,
        },
      },
      config,
    )

    if (result.data.code && result.data.code !== 200) {
      const code = result.data.code
      throw errorFromResponse(
        `[song/lyric] 获取歌词失败：${result.data.message ?? '上游返回错误'}`,
        isHttpErrorStatus(code)
          ? code
          : 502,
        code,
      )
    }

    return c.json(
      {
        status: result.status,
        data: { ...result.data, code: result.data.code ?? 200 },
      },
      200,
    )
  })
