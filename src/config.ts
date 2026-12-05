/** 运行期配置。全部来自环境变量或 Workers 绑定，保持平台无关。 */

function readPositiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 0
    ? parsed
    : fallback
}

export interface Config {
  /** 登录态 Cookie，优先级高于请求头里的 Cookie。 */
  ncmCookie: string
  /** 上游响应的内存缓存时长（秒），0 表示关闭。 */
  cacheTtl: number
  /** 访客 token 的内存缓存时长（秒）。 */
  anonTokenTtl: number
}

export interface ConfigSource {
  NCM_COOKIE?: string
  CACHE_TTL?: string
  ANON_TOKEN_TTL?: string
}

export function readConfig(source: ConfigSource | undefined = {}): Config {
  return {
    ncmCookie: source?.NCM_COOKIE ?? '',
    cacheTtl: readPositiveInt(source?.CACHE_TTL, 12 * 60 * 60),
    anonTokenTtl: readPositiveInt(source?.ANON_TOKEN_TTL, 60),
  }
}
