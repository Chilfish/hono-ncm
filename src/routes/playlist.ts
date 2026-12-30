import type { PlaylistTrackAllResponse } from '../schemas/playlist'
import type { AppEnv } from '../types'
import { createRoute, OpenAPIHono } from '@hono/zod-openapi'
import { readConfig } from '../config'
import { readCookie } from '../lib/cookie'
import { errorFromResponse, isHttpErrorStatus } from '../lib/errors'
import { createRequest } from '../lib/request'
import { validationHook } from '../middleware/validate'
import { errorResponse } from '../schemas/common'
import {
  PlaylistTrackAllQuerySchema,
  PlaylistTrackAllResponseSchema,
} from '../schemas/playlist'

interface PlaylistDetail {
  code: number
  message?: string
  playlist?: { trackIds: { id: number }[] }
}

interface SongDetail {
  code: number
  /** 上游返回的歌曲字段远多于这里建模的部分。 */
  songs?: PlaylistTrackAllResponse['data']['songs']
}

const trackAllRoute = createRoute({
  method: 'get',
  path: '/track/all',
  tags: ['playlist'],
  summary: '获取歌单内全部歌曲',
  description: '先取歌单详情的曲目 id 列表，再按 id 批量取歌曲详情。`limit` 与 `offset` 只影响第二次请求的取数范围。',
  request: { query: PlaylistTrackAllQuerySchema },
  responses: {
    200: {
      content: {
        'application/json': { schema: PlaylistTrackAllResponseSchema },
      },
      description: '歌曲列表',
    },
    400: errorResponse('参数校验失败'),
    404: errorResponse('歌单不存在，或歌曲查询失败'),
    502: errorResponse('上游请求失败'),
  },
})

export const playlistRoutes = new OpenAPIHono<AppEnv>({ defaultHook: validationHook })
  .openapi(trackAllRoute, async (c) => {
    const config = readConfig(c.env)
    const { id, limit, offset, s } = c.req.valid('query')
    const cookie = readCookie(c.req.header('cookie'), config)

    const detail = await createRequest<PlaylistDetail>(
      'https://music.163.com/api/v6/playlist/detail',
      {
        method: 'POST',
        crypto: 'api',
        cookie,
        body: { id, n: 100000, s },
      },
      config,
    )

    if (!detail.data.playlist) {
      const code = detail.data.code
      throw errorFromResponse(
        `[playlist/track/all] 获取歌单失败：${detail.data.message ?? '歌单不存在'}`,
        isHttpErrorStatus(code)
          ? code
          : 404,
        code,
      )
    }

    const trackIds = detail.data.playlist.trackIds
    if (!Array.isArray(trackIds)) {
      throw errorFromResponse(
        '[playlist/track/all] 上游歌单详情缺少 trackIds',
        502,
      )
    }
    const end = limit
      ? offset + limit
      : undefined
    const trackList = `[${trackIds
      .slice(offset, end)
      .map(item => `{"id":${item.id}}`)
      .join(',')}]`

    const songs = await createRequest<SongDetail>(
      'https://music.163.com/api/v3/song/detail',
      {
        method: 'POST',
        crypto: 'weapi',
        cookie,
        body: { c: trackList },
      },
      config,
    )

    if (!songs.data.songs) {
      const code = songs.data.code
      throw errorFromResponse(
        `[playlist/track/all] 获取歌曲失败：${songs.data.message ?? '歌曲不存在'}`,
        isHttpErrorStatus(code)
          ? code
          : 404,
        code,
      )
    }

    return c.json(
      {
        status: songs.status,
        data: {
          code: songs.data.code ?? 200,
          songs: songs.data.songs,
        },
      },
      200,
    )
  })
