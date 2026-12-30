import { z } from '@hono/zod-openapi'
import { ncmEnvelope } from './common'
import { SongSchema } from './song'

export const PlaylistIdSchema = z
  .string()
  .regex(/^\d+$/, '歌单 id 必须是数字')
  .openapi({
    param: { name: 'id', in: 'query' },
    example: '24381616',
    description: '歌单 id',
  })

export const PlaylistDetailQuerySchema = z.object({
  id: PlaylistIdSchema,
})

export const PlaylistTrackAllQuerySchema = z.object({
  id: PlaylistIdSchema,
  limit: z.coerce
    .number()
    .int()
    .positive()
    .optional()
    .openapi({
      param: { name: 'limit', in: 'query' },
      example: 2,
      description: '返回条数上限，缺省时返回整张歌单',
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
  s: z.coerce
    .number()
    .int()
    .positive()
    .default(8)
    .openapi({
      param: { name: 's', in: 'query' },
      example: 8,
      description: '传给上游歌单详情接口的 `s` 参数',
    }),
})

/** 歌单摘要：只保留展示需要的元信息，不包含庞大的歌曲列表。 */
export const PlaylistSummarySchema = z
  .object({
    id: z.number().int().openapi({ example: 2648568306 }),
    name: z.string().openapi({ example: '我喜欢的音乐' }),
    coverImgUrl: z.string().optional().openapi({ description: '封面地址，已统一为 https' }),
    coverImgUrlSmall: z.string().optional().openapi({ description: '128×128 封面' }),
    coverImgUrlMedium: z.string().optional().openapi({ description: '320×320 封面' }),
    coverImgUrlLarge: z.string().optional().openapi({ description: '640×640 封面' }),
    description: z.string().optional().openapi({ description: '歌单简介' }),
    trackCount: z.number().int().optional().openapi({ example: 1024 }),
    playCount: z.number().int().optional().openapi({ example: 15800 }),
    subscribedCount: z.number().int().optional(),
    shareCount: z.number().int().optional(),
    updateTime: z.number().int().optional().openapi({ description: '更新时间，毫秒时间戳' }),
    createTime: z.number().int().optional().openapi({ description: '创建时间，毫秒时间戳' }),
    tags: z.array(z.string()).optional(),
    creator: z
      .object({
        userId: z.number().int(),
        nickname: z.string(),
        avatarUrl: z.string().optional(),
      })
      .optional(),
  })
  .openapi('PlaylistSummary')

export type PlaylistSummary = z.infer<typeof PlaylistSummarySchema>

export const PlaylistDetailResponseSchema = ncmEnvelope(
  z
    .object({
      code: z.number().int().openapi({ example: 200 }),
      playlist: PlaylistSummarySchema,
    })
    .openapi('PlaylistDetailData'),
  'PlaylistDetailResponse',
)

export const PlaylistTrackAllResponseSchema = ncmEnvelope(
  z
    .object({
      code: z.number().int().openapi({ example: 200 }),
      playlist: PlaylistSummarySchema,
      songs: z.array(SongSchema),
    })
    .openapi('PlaylistTrackAllData'),
  'PlaylistTrackAllResponse',
)

/** 便于在 handler 里给上游返回标注类型。 */
export type PlaylistTrackAllResponse = z.infer<typeof PlaylistTrackAllResponseSchema>
