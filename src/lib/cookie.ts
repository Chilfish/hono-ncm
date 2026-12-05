import type { Config } from '../config'

/**
 * Cookie 读取。
 * 上游需要完整的键值对集合，因此把 `a=1; b=2` 一次性解析成对象，
 * 而不是逐个用 `getCookie` 取值。
 */
export function parseCookieHeader(header: string | undefined): Record<string, string> {
  if (!header)
    return {}

  const cookies: Record<string, string> = {}
  for (const part of header.split(';')) {
    const index = part.indexOf('=')
    if (index < 0)
      continue
    const key = part.slice(0, index).trim()
    if (!key)
      continue
    try {
      cookies[key] = decodeURIComponent(part.slice(index + 1).trim())
    }
    catch {
      cookies[key] = part.slice(index + 1).trim()
    }
  }
  return cookies
}

/**
 * 取本次请求使用的 Cookie。
 * 环境变量优先，其次请求 Cookie；都没有时返回空字符串，由请求层补访客 token。
 */
export function readCookie(
  header: string | undefined,
  config: Pick<Config, 'ncmCookie'>,
): Record<string, string> | string {
  if (config.ncmCookie)
    return config.ncmCookie

  const cookies = parseCookieHeader(header)
  return Object.keys(cookies).length > 0
    ? cookies
    : ''
}
