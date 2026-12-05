import { z } from '@hono/zod-openapi'
import { ncmEnvelope } from './common'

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

/** 上游播放记录的 `data`：已知字段之外原样透传，避免丢字段。 */
export const UserRecordResponseSchema = ncmEnvelope(
  z
    .object({
      code: z.number().int().openapi({ example: 200, description: '`-2` 表示需要登录态' }),
      allData: z.array(z.record(z.string(), z.unknown())).optional(),
      weekData: z.array(z.record(z.string(), z.unknown())).optional(),
    })
    .catchall(z.unknown())
    .openapi('UserRecordData'),
  'UserRecordResponse',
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
