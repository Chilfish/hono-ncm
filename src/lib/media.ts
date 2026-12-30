const COVER_SIZES = {
  small: '128y128',
  medium: '320y320',
  large: '640y640',
} as const

/** 网易云返回的封面多为 http，统一升级为 https，避免 https 页面被当作混合内容拦截。 */
export function toHttpsUrl(url: string): string {
  return url.replace(/^http:\/\//, 'https://')
}

export function coverUrl(url: string, size: keyof typeof COVER_SIZES): string {
  const base = toHttpsUrl(url)
  return `${base}${base.includes('?')
    ? '&'
    : '?'}param=${COVER_SIZES[size]}`
}

/**
 * 给歌曲的专辑封面补上 https 与多尺寸地址。
 * 保留上游的 `al.picUrl` 字段（只把协议改成 https），新增 `picUrlSmall` / `picUrlMedium` / `picUrlLarge`。
 */
export function enrichSong<T>(song: T): T {
  if (!song || typeof song !== 'object')
    return song

  const record = song as Record<string, unknown>
  const rawAlbum = record.al
  if (!rawAlbum || typeof rawAlbum !== 'object')
    return song

  const album = rawAlbum as Record<string, unknown>
  if (typeof album.picUrl !== 'string' || !album.picUrl)
    return song

  const picUrl = toHttpsUrl(album.picUrl)
  return {
    ...record,
    al: {
      ...album,
      picUrl,
      picUrlSmall: coverUrl(picUrl, 'small'),
      picUrlMedium: coverUrl(picUrl, 'medium'),
      picUrlLarge: coverUrl(picUrl, 'large'),
    },
  } as T
}

export function enrichSongs<T>(songs: T[]): T[] {
  return songs.map(enrichSong)
}
