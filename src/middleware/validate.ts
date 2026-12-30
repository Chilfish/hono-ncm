import type { Hook } from '@hono/zod-openapi'
import type { AppEnv } from '../types'
import { requestIdOf } from './request-context'

/**
 * 校验失败时的统一响应。
 * 通过 `OpenAPIHono({ defaultHook })` 作用于所有 `.openapi()` 路由，
 * 因此不需要再手写 `zValidator`。
 */
export const validationHook: Hook<unknown, AppEnv, string, unknown> = (result, c) => {
  if (result.success)
    return

  const detail = result.error.issues
    .map(issue => `${issue.path.join('.') || 'query'} ${issue.message}`)
    .join('; ')
  const requestId = requestIdOf(c)

  return c.json({
    code: 400,
    message: `参数校验失败：${detail}`,
    ...(requestId
      ? { requestId }
      : {}),
  }, 400)
}
