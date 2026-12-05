import { z } from '@hono/zod-openapi'
import { ncmEnvelope } from './common'

export const PlaylistTrackAllQuerySchema = z.object({
  id: z
    .string()
    .min(1)
    .openapi({
      param: { name: 'id', in: 'query' },
      example: '24381616',
      description: '歌单 id',
    }),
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

/** 歌曲对象字段极多，只固定调用方通常需要的部分。 */
export const SongSchema = z
  .object({
    id: z.number().int().openapi({ example: 2676329056 }),
    name: z.string().openapi({ example: 'White Lies' }),
    dt: z.number().int().optional().openapi({ example: 177698, description: '时长，毫秒' }),
    ar: z.array(z.object({
      id: z.number().int(),
      name: z.string(),
    })).optional().openapi({ description: '歌手' }),
    al: z.object({
      id: z.number().int(),
      name: z.string(),
      picUrl: z.string().optional(),
    }).optional().openapi({ description: '专辑' }),
  })
  .catchall(z.unknown())
  .openapi('Song')

export const PlaylistTrackAllResponseSchema = ncmEnvelope(
  z
    .object({
      code: z.number().int().openapi({ example: 200 }),
      songs: z.array(SongSchema),
    })
    .openapi('PlaylistTrackAllData'),
  'PlaylistTrackAllResponse',
)

/** 便于在 handler 里给上游返回标注类型。 */
export type PlaylistTrackAllResponse = z.infer<typeof PlaylistTrackAllResponseSchema>
