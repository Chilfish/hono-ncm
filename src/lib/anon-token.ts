/**
 * 访客 token（`MUSIC_A`）的内存缓存。
 * 没有登录凭据时用它填充 Cookie，避免每个请求都重新注册匿名账号。
 * 只用内存：Cloudflare Workers 没有文件系统，`caches` / KV 属于部署侧优化，
 * 这里保持平台无关，进程或 isolate 重启后重新注册一次即可。
 */

let cached = ''
let cachedAt = 0

export function getAnonToken(ttlSeconds: number): string {
  if (!cached)
    return ''
  if (ttlSeconds <= 0)
    return cached
  return Date.now() - cachedAt < ttlSeconds * 1000
    ? cached
    : ''
}

export function setAnonToken(token: string): string {
  cached = token
  cachedAt = Date.now()
  return token
}

/** 测试用：清空缓存，避免用例之间互相影响。 */
export function clearAnonToken(): void {
  cached = ''
  cachedAt = 0
}
