/**
 * 错误类型。
 * 上游返回的 `code` 与 HTTP 状态分开保留：网易云常用 200 状态搭配非 200 业务码。
 */

/** HTTP 错误状态范围；越界值不能直接放进 Response。 */
export function isHttpErrorStatus(status: number | undefined): status is number {
  return status !== undefined && status >= 400 && status < 600
}

export class NcmError extends Error {
  /** 上游业务码；缺省时与 HTTP 状态一致。 */
  readonly code: number
  /** 返回给客户端的 HTTP 状态，保证落在 4xx / 5xx。 */
  readonly status: number

  constructor(message: string, options: { code?: number, status?: number } = {}) {
    super(message)
    this.name = 'NcmError'
    const status = options.status ?? options.code ?? 500
    this.status = isHttpErrorStatus(status)
      ? status
      : 500
    this.code = options.code ?? this.status
  }
}

/**
 * 从上游响应里构造错误。
 * `status` 不是合法 HTTP 错误状态时（例如把业务码 200 误当状态）统一按 502 处理，
 * `code` 为成功码 200 时改用 HTTP 状态，避免错误响应里出现 `code: 200`。
 */
export function errorFromResponse(
  message: string,
  status: number,
  code?: number,
): NcmError {
  const httpStatus = isHttpErrorStatus(status)
    ? status
    : 502
  const businessCode = code !== undefined && code !== 200
    ? code
    : httpStatus
  return new NcmError(message, { code: businessCode, status: httpStatus })
}
