import { z } from '@hono/zod-openapi'
import { ncmEnvelope } from './common'
import { PlaylistSummarySchema } from './playlist'

export const UserRecordQuerySchema = z.object({
  uid: z
    .string()
    .min(1)
    .openapi({
      param: { name: 'uid', in: 'query' },
      example: '32953014',
      description: '用户 id',
    }),
  type: z
    .enum(['0', '1'])
    .default('0')
    .openapi({
      param: { name: 'type', in: 'query' },
      example: '0',
      description: '`1` 为最近一周，`0` 为所有时间',
    }),
})

export const RecordArtistSchema = z
  .object({
    id: z.number().int().openapi({ example: 2116 }),
    name: z.string().openapi({ example: '朴树' }),
    playCount: z.number().int().openapi({ example: 42 }),
    songCount: z.number().int().openapi({ example: 3 }),
  })
  .openapi('RecordArtist')

export const RecordAlbumSchema = z
  .object({
    id: z.number().int().openapi({ example: 18905 }),
    name: z.string().openapi({ example: '生如夏花' }),
    picUrl: z.string().optional(),
    playCount: z.number().int().openapi({ example: 42 }),
    songCount: z.number().int().openapi({ example: 3 }),
  })
  .openapi('RecordAlbum')

/** 从播放记录聚合出的统计，补齐上游不提供的汇总维度。 */
export const UserRecordSummarySchema = z
  .object({
    type: z.enum(['week', 'all']).openapi({ example: 'week', description: '统计范围' }),
    songCount: z.number().int().openapi({ example: 20 }),
    totalPlayCount: z.number().int().openapi({ example: 186 }),
    totalDurationMs: z.number().int().openapi({
      example: 12345678,
      description: '按 `dt × playCount` 估算的总收听时长，毫秒',
    }),
    topArtists: z.array(RecordArtistSchema).openapi({ description: '播放次数最多的歌手，最多 5 位' }),
    topAlbums: z.array(RecordAlbumSchema).openapi({ description: '播放次数最多的专辑，最多 5 张' }),
  })
  .openapi('UserRecordSummary')

export type UserRecordSummary = z.infer<typeof UserRecordSummarySchema>

/** 上游播放记录的 `data`：已知字段之外原样透传，避免丢字段。 */
export const UserRecordResponseSchema = ncmEnvelope(
  z
    .object({
      code: z.number().int().openapi({ example: 200, description: '`-2` 表示需要登录态' }),
      allData: z.array(z.record(z.string(), z.unknown())).optional(),
      weekData: z.array(z.record(z.string(), z.unknown())).optional(),
      summary: UserRecordSummarySchema,
    })
    .catchall(z.any())
    .openapi('UserRecordData'),
  'UserRecordResponse',
)

export const UserRecordTrendsQuerySchema = z.object({
  uid: z
    .string()
    .min(1)
    .regex(/^\d+$/, 'uid 必须是数字')
    .openapi({
      param: { name: 'uid', in: 'query' },
      example: '32953014',
      description: '用户 id',
    }),
})

/** 上游只提供「最近一周」与「全部时间」两个区间，没有按月数据。 */
export const UserRecordTrendsResponseSchema = ncmEnvelope(
  z
    .object({
      code: z.number().int().openapi({ example: 200 }),
      week: UserRecordSummarySchema.openapi({ description: '最近一周的统计' }),
      all: UserRecordSummarySchema.openapi({ description: '全部时间的统计' }),
    })
    .openapi('UserRecordTrendsData'),
  'UserRecordTrendsResponse',
)

export const UserPlaylistQuerySchema = z.object({
  uid: z
    .string()
    .min(1)
    .regex(/^\d+$/, 'uid 必须是数字')
    .openapi({
      param: { name: 'uid', in: 'query' },
      example: '32953014',
      description: '用户 id',
    }),
  limit: z.coerce
    .number()
    .int()
    .positive()
    .max(1000)
    .default(100)
    .openapi({
      param: { name: 'limit', in: 'query' },
      example: 30,
      description: '返回歌单数量上限，默认 100，最大 1000',
    }),
  offset: z.coerce
    .number()
    .int()
    .nonnegative()
    .default(0)
    .openapi({
      param: { name: 'offset', in: 'query' },
      example: 0,
      description: '起始位置',
    }),
})

export const UserPlaylistResponseSchema = ncmEnvelope(
  z
    .object({
      code: z.number().int().openapi({ example: 200 }),
      more: z.boolean().optional().openapi({ description: '是否还有更多歌单' }),
      playlists: z.array(PlaylistSummarySchema),
    })
    .catchall(z.any())
    .openapi('UserPlaylistData'),
  'UserPlaylistResponse',
)

/** 上游注册匿名账号时下发的 Cookie 集合。 */
export const AnonTokenResponseSchema = ncmEnvelope(
  z
    .object({
      code: z.number().int().openapi({ example: 200 }),
      userId: z.number().int().optional().openapi({ example: 17812557225 }),
      createTime: z.number().int().optional().openapi({ example: 1786380660504 }),
      cookies: z.record(z.string(), z.string()).openapi({
        example: { MUSIC_A: '00B2...' },
        description: '同时以 Set-Cookie 下发，有效期 30 天',
      }),
    })
    .catchall(z.unknown())
    .openapi('AnonTokenData'),
  'AnonTokenResponse',
)
