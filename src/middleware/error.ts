import type { Context, ErrorHandler } from 'hono'
import type { ContentfulStatusCode } from 'hono/utils/http-status'
import { NcmError } from '../lib/errors'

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
  return c.json(body, (status >= 400 && status < 600
    ? status
    : 500) as ContentfulStatusCode)
}
