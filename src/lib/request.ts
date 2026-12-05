import { getAnonToken, setAnonToken } from './anon-token'
import { eapi, linuxapi, weapi } from './crypto'
import { errorFromResponse } from './errors'

/**
 * 面向上游 music.163.com 的请求层。
 * 负责挑 UA、拼 Cookie、按 `crypto` 方式加密参数，并把响应整理成统一结构。
 * 只依赖 Web 标准（`fetch`、`crypto.getRandomValues`），
 * 因此同一份代码可以跑在 Node、Bun、Cloudflare Workers 和浏览器。
 */

export type CryptoMode = 'api' | 'weapi' | 'linuxapi' | 'eapi'
export type UserAgentKind = 'mobile' | 'pc'

export interface RequestOptions {
  method?: 'GET' | 'POST'
  crypto?: CryptoMode
  ua?: UserAgentKind
  ip?: string
  cookie?: Record<string, string> | string
  body?: Record<string, unknown>
}

export interface NcmResponse<T = Record<string, unknown>> {
  status: number
  data: T & { code?: number, message?: string, cookies?: Record<string, string> }
}

/** 16 字节随机数的十六进制表示，替代 Node 的 `randomBytes(16).toString('hex')`。 */
function randomHex(): string {
  return bytesToHex(crypto.getRandomValues(new Uint8Array(16)))
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = ''
  for (const byte of bytes)
    hex += byte.toString(16).padStart(2, '0')
  return hex
}

const MOBILE_USER_AGENTS = [
  'Mozilla/5.0 (iPhone; CPU iPhone OS 13_5_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.1.1 Mobile/15E148 Safari/604.1',
  'Mozilla/5.0 (iPhone; CPU iPhone OS 14_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.0 Mobile/15E148 Safari/604.',
  'Mozilla/5.0 (Linux; Android 9; PCT-AL10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/70.0.3538.64 HuaweiBrowser/10.0.3.311 Mobile Safari/537.36',
  'Mozilla/5.0 (Linux; U; Android 9; zh-cn; Redmi Note 8 Build/PKQ1.190616.001) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/71.0.3578.141 Mobile Safari/537.36 XiaoMi/MiuiBrowser/12.5.22',
]

const PC_USER_AGENTS = [
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/86.0.4240.30 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/86.0.4240.30 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:80.0) Gecko/20100101 Firefox/80.0',
]

/** weapi 与 linuxapi 会校验 UA，必须用与加密方式匹配的固定值。 */
const WEAPI_USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/116.0.0.0 Safari/537.36 Edg/116.0.1938.69'
const LINUXAPI_USER_AGENT = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/60.0.3112.90 Safari/537.36'

function pickUserAgent(kind: UserAgentKind): string {
  const list = kind === 'pc'
    ? PC_USER_AGENTS
    : MOBILE_USER_AGENTS
  return list[Math.floor(Math.random() * list.length)]
}

function serializeCookie(cookie: Record<string, string>): string {
  return Object.entries(cookie)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('; ')
}

/** 补全网易云要求的固定字段，并在没有登录态时挂上访客 token。 */
function withDefaults(
  cookie: Record<string, string>,
  url: string,
  runtime: RequestRuntime,
): Record<string, string> {
  const merged: Record<string, string> = {
    ...cookie,
    __remember_me: 'true',
    _ntes_nuid: randomHex(),
  }

  if (!url.includes('login'))
    merged.NMTID = randomHex()

  if (!merged.MUSIC_U && !merged.MUSIC_A) {
    merged.MUSIC_A = getAnonToken(runtime.anonTokenTtl)
    merged.os = merged.os || 'ios'
    merged.appver = merged.appver || '8.20.21'
  }

  return merged
}

/**
 * 读取响应的 Set-Cookie。
 * 优先用标准的 `Headers.getSetCookie()`；个别运行时没有它时，
 * 退回单条解析（这类运行时通常把多个 cookie 合并成一个头，仍然能读到主 cookie）。
 */
function readSetCookie(headers: Headers): string[] {
  const withMethod = headers as Headers & { getSetCookie?: () => string[] }
  if (typeof withMethod.getSetCookie === 'function')
    return withMethod.getSetCookie()

  const combined = headers.get('set-cookie')
  return combined
    ? [combined]
    : []
}

function parseSetCookie(headers: Headers): Record<string, string> | undefined {
  const lines = readSetCookie(headers)
  if (lines.length === 0)
    return undefined

  const cookies: Record<string, string> = {}
  for (const line of lines) {
    const [pair] = line.split('; ')
    const index = pair.indexOf('=')
    if (index < 0)
      continue
    cookies[pair.slice(0, index)] = pair.slice(index + 1)
  }
  return cookies
}

function csrfFromCookie(cookieHeader: string): string {
  return /_csrf=([^(;|$)]+)/.exec(cookieHeader)?.[1] ?? ''
}

function eapiHeader(cookie: Record<string, string>): Record<string, string> {
  const header: Record<string, string> = {
    osver: cookie.osver || '17,1,2',
    appver: cookie.appver || '8.9.70',
    versioncode: cookie.versioncode || '140',
    buildver: cookie.buildver || String(Date.now()).slice(0, 10),
    resolution: cookie.resolution || '1920x1080',
    __csrf: cookie.__csrf || '',
    os: cookie.os || 'ios',
    requestId: `${Date.now()}_${Math.floor(Math.random() * 1000).toString().padStart(4, '0')}`,
  }
  if (cookie.deviceId)
    header.deviceId = cookie.deviceId
  if (cookie.mobilename)
    header.mobilename = cookie.mobilename
  if (cookie.channel)
    header.channel = cookie.channel
  if (cookie.MUSIC_U)
    header.MUSIC_U = cookie.MUSIC_U
  if (cookie.MUSIC_A)
    header.MUSIC_A = cookie.MUSIC_A
  return header
}

export interface RequestRuntime {
  /** 访客 token 的缓存时长（秒）。 */
  anonTokenTtl: number
}

const DEFAULT_RUNTIME: RequestRuntime = { anonTokenTtl: 60 }

export async function createRequest<T = Record<string, unknown>>(
  url: string,
  options: RequestOptions = {},
  runtime: RequestRuntime = DEFAULT_RUNTIME,
): Promise<NcmResponse<T>> {
  const method = options.method ?? 'POST'
  const headers: Record<string, string> = {
    'User-Agent': pickUserAgent(options.ua ?? 'mobile'),
    'Referer': 'https://music.163.com',
  }

  if (method === 'POST')
    headers['Content-Type'] = 'application/x-www-form-urlencoded'

  if (options.ip) {
    headers['X-Real-IP'] = options.ip
    headers['X-Forwarded-For'] = options.ip
  }

  const cookieInput = options.cookie
  const rawCookie = typeof cookieInput === 'string'
    ? cookieInput
    : ''
  const cookieObject = typeof cookieInput === 'string'
    ? undefined
    : withDefaults(cookieInput ?? {}, url, runtime)

  headers.Cookie = cookieObject
    ? serializeCookie(cookieObject)
    : rawCookie || '__remember_me=true; NMTID=xxx'

  const payload = {
    ...(options.body ?? {}),
  }
  const params: Record<string, string> = {}
  let target = url

  switch (options.crypto) {
    case 'weapi': {
      headers['User-Agent'] = WEAPI_USER_AGENT
      const { params: encrypted, encSecKey } = weapi({
        ...payload,
        csrf_token: csrfFromCookie(headers.Cookie),
      })
      params.params = encrypted
      params.encSecKey = encSecKey
      target = url.replace(/\w*api/, 'weapi')
      break
    }
    case 'linuxapi': {
      headers['User-Agent'] = LINUXAPI_USER_AGENT
      params.eparams = linuxapi({
        method,
        url: url.replace(/\w*api/, 'api'),
        params: payload,
      })
      target = 'https://music.163.com/api/linux/forward'
      break
    }
    case 'eapi': {
      const header = eapiHeader(cookieObject ?? {})
      headers.Cookie = serializeCookie(header)
      params.params = eapi(url, { ...payload, header })
      target = url.replace(/\w*api/, 'eapi')
      break
    }
    default: {
      for (const [key, value] of Object.entries(payload))
        params[key] = String(value)
    }
  }

  const query = new URLSearchParams(params).toString()
  const requestUrl = method === 'GET'
    ? `${target}?${query}`
    : target

  const response = await fetch(requestUrl, {
    method,
    headers,
    body: method === 'POST'
      ? query
      : undefined,
  }).catch((error: unknown) => {
    throw errorFromResponse(
      `[request] ${target} 请求失败：${error instanceof Error
        ? error.message
        : String(error)}`,
      502,
    )
  })

  const data = await response.json().catch(() => ({})) as NcmResponse<T>['data']
  const cookies = parseSetCookie(response.headers)

  if (cookies?.MUSIC_A)
    setAnonToken(cookies.MUSIC_A)

  if (!response.ok) {
    throw errorFromResponse(
      `[request] ${target} 返回 ${response.status}${data.message
        ? `：${data.message}`
        : ''}`,
      response.status,
      data.code,
    )
  }

  return {
    status: response.status,
    data: cookies
      ? { ...data, cookies }
      : data,
  }
}
