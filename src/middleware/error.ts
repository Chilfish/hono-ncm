import type { Context, ErrorHandler } from 'hono'
import type { ContentfulStatusCode } from 'hono/utils/http-status'
import { NcmError } from '../lib/errors'
import { requestIdOf } from './request-context'

/**
 * 统一错误响应。
 * 上游和本地的错误都收敛成 `{ code, message }`，HTTP 状态与 `code` 分开保留，
 * 调用方既能按状态码分支，也能读到网易云的业务码。
 */
export function toErrorBody(error: unknown): { code: number, message: string } {
  if (error instanceof NcmError)
    return { code: error.code, message: error.message }

  if (error instanceof Error)
    return { code: 500, message: error.message }

  return {
    code: 500,
    message: String(error),
  }
}

export const errorHandler: ErrorHandler = (error, c: Context) => {
  const body = toErrorBody(error)
  const status = error instanceof NcmError
    ? error.status
    : 500
  const requestId = requestIdOf(c)

  // 结构化输出，Workers Logs 里可以直接按 requestId / path / message 检索到原因。
  // 只记录排查所需字段，不输出 Cookie 等登录态。
  console.error(JSON.stringify({
    event: 'request.error',
    requestId,
    method: c.req.method,
    path: c.req.path,
    status,
    code: body.code,
    message: body.message,
    errorName: error instanceof Error
      ? error.name
      : typeof error,
    stack: error instanceof Error
      ? error.stack
      : undefined,
  }))

  return c.json(
    requestId
      ? { ...body, requestId }
      : body,
    (status >= 400 && status < 600
      ? status
      : 500) as ContentfulStatusCode,
  )
}
