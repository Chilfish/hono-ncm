/** Worker / Node 共用的环境变量绑定。 */
export interface Env {
  /** 登录态 Cookie，优先级高于请求头里的 Cookie。 */
  NCM_COOKIE?: string
  /** 上游响应的内存缓存时长（秒），0 表示关闭。 */
  CACHE_TTL?: string
  /** 访客 token 的内存缓存时长（秒）。 */
  ANON_TOKEN_TTL?: string
}

/** 应用级上下文类型：中间件与 handler 通过 `c.env` 读取配置。 */
export interface AppEnv {
  Bindings: Env
  Variables: {
    /** 请求 id，由 `requestContext` 中间件写入。 */
    requestId: string
  }
}
