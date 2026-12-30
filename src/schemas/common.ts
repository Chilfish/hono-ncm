import { z } from '@hono/zod-openapi'

/** 上游返回的字段很多且不稳定，只固定两端：业务码与请求本身的结构。 */

export const ErrorResponseSchema = z
  .object({
    code: z.number().int().openapi({ example: 400, description: '上游业务码或 HTTP 状态' }),
    message: z.string().openapi({ example: '参数校验失败：uid 不能为空' }),
    requestId: z.string().optional().openapi({
      example: 'a7227eb29c8e2823',
      description: '请求 id，与响应头 `X-Request-Id` 及服务端日志一致，便于排查',
    }),
  })
  .openapi('ErrorResponse')

export const HealthResponseSchema = z
  .object({
    message: z.string().openapi({ example: 'hello world' }),
  })
  .openapi('HealthResponse')

/** 网易云接口的通用返回：`data` 内是上游原样返回的字段。 */
export function ncmEnvelope<const T extends z.ZodTypeAny>(data: T, name: string): z.ZodObject<{
  status: z.ZodNumber
  data: T
}> {
  return z
    .object({
      status: z.number().int().openapi({ example: 200 }),
      data,
    })
    .openapi(name)
}

export const UpstreamDataSchema = z
  .record(z.string(), z.unknown())
  .openapi('UpstreamData', {
    description: '上游接口返回的原始字段，随接口变化，不做完整建模。',
  })

export function errorResponse(description: string): {
  content: { 'application/json': { schema: typeof ErrorResponseSchema } }
  description: string
} {
  return {
    content: {
      'application/json': { schema: ErrorResponseSchema },
    },
    description,
  }
}
