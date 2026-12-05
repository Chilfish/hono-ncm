/**
 * 错误类型。
 * 上游返回的 `code` 与 HTTP 状态分开保留：网易云常用 200 状态搭配非 200 业务码。
 */
export class NcmError extends Error {
  /** 上游业务码；缺省时与 HTTP 状态一致。 */
  readonly code: number
  /** 返回给客户端的 HTTP 状态。 */
  readonly status: number

  constructor(message: string, options: { code?: number, status?: number } = {}) {
    super(message)
    this.name = 'NcmError'
    this.code = options.code ?? options.status ?? 500
    this.status = options.status ?? this.code
  }
}

/** 从上游响应里取业务码，缺失时用 HTTP 状态兜底。 */
export function errorFromResponse(
  message: string,
  status: number,
  code?: number,
): NcmError {
  return new NcmError(message, { code: code ?? status, status })
}
