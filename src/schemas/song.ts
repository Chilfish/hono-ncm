import { z } from '@hono/zod-openapi'
import { ncmEnvelope } from './common'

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
      picUrl: z.string().optional().openapi({ description: '封面地址，已统一为 https' }),
      picUrlSmall: z.string().optional().openapi({ description: '128×128 封面' }),
      picUrlMedium: z.string().optional().openapi({ description: '320×320 封面' }),
      picUrlLarge: z.string().optional().openapi({ description: '640×640 封面' }),
    }).optional().openapi({ description: '专辑' }),
  })
  .catchall(z.unknown())
  .openapi('Song')

export type Song = z.infer<typeof SongSchema>

export const SongDetailQuerySchema = z.object({
  ids: z
    .string()
    .min(1)
    .refine(
      value => /^\d+(?:,\d+)*$/.test(value),
      { message: 'ids 必须是逗号分隔的正整数' },
    )
    .refine(
      value => value.split(',').length <= 500,
      { message: 'ids 最多 500 个' },
    )
    .openapi({
      param: { name: 'ids', in: 'query' },
      example: '2676329056,186016',
      description: '逗号分隔的歌曲 id，最多 500 个',
    }),
})

export const SongDetailResponseSchema = ncmEnvelope(
  z
    .object({
      code: z.number().int().openapi({ example: 200 }),
      songs: z.array(SongSchema),
    })
    .openapi('SongDetailData'),
  'SongDetailResponse',
)

export const LyricQuerySchema = z.object({
  id: z
    .string()
    .regex(/^\d+$/, 'id 必须是数字')
    .openapi({
      param: { name: 'id', in: 'query' },
      example: '186016',
      description: '歌曲 id',
    }),
})

const LyricLineSchema = z.object({
  version: z.number().int().optional(),
  lyric: z.string().optional(),
})

const LyricContributorSchema = z
  .object({
    id: z.number().int().optional(),
    userid: z.number().int().optional(),
    nickname: z.string().optional(),
    uptime: z.number().int().optional(),
  })
  .catchall(z.unknown())

export const LyricResponseSchema = ncmEnvelope(
  z
    .object({
      code: z.number().int().openapi({ example: 200 }),
      lrc: LyricLineSchema.optional().openapi({ description: '原文歌词，含 LRC 时间轴' }),
      tlyric: LyricLineSchema.optional().openapi({ description: '翻译歌词' }),
      romalrc: LyricLineSchema.optional().openapi({ description: '罗马音歌词' }),
      klyric: LyricLineSchema.optional(),
      lyricUser: LyricContributorSchema.optional().openapi({ description: '歌词贡献者' }),
      transUser: LyricContributorSchema.optional().openapi({ description: '翻译贡献者' }),
      noLyric: z.boolean().optional().openapi({ description: '无歌词时为 true' }),
    })
    .catchall(z.any())
    .openapi('LyricData'),
  'LyricResponse',
)
