import type { PlaylistSummary } from '../schemas/playlist'
import { coverUrl, toHttpsUrl } from './media'

export interface UpstreamPlaylist {
  id?: number
  name?: string
  coverImgUrl?: string
  picUrl?: string
  description?: string | null
  trackCount?: number
  playCount?: number
  subscribedCount?: number
  shareCount?: number
  updateTime?: number
  createTime?: number
  tags?: string[]
  creator?: {
    userId?: number
    nickname?: string
    avatarUrl?: string
  }
  trackIds?: { id: number }[]
}

/** 从上游歌单详情里挑出展示字段，避免把完整 `tracks` 透传给调用方。 */
export function summarizePlaylist(id: string | number, playlist: UpstreamPlaylist): PlaylistSummary {
  const creator = playlist.creator
  const rawCover = playlist.coverImgUrl ?? playlist.picUrl
  const coverImgUrl = rawCover
    ? toHttpsUrl(rawCover)
    : undefined
  return {
    id: playlist.id ?? Number(id),
    name: playlist.name ?? '',
    coverImgUrl,
    coverImgUrlSmall: coverImgUrl
      ? coverUrl(coverImgUrl, 'small')
      : undefined,
    coverImgUrlMedium: coverImgUrl
      ? coverUrl(coverImgUrl, 'medium')
      : undefined,
    coverImgUrlLarge: coverImgUrl
      ? coverUrl(coverImgUrl, 'large')
      : undefined,
    description: playlist.description ?? undefined,
    trackCount: playlist.trackCount ?? playlist.trackIds?.length,
    playCount: playlist.playCount,
    subscribedCount: playlist.subscribedCount,
    shareCount: playlist.shareCount,
    updateTime: playlist.updateTime,
    createTime: playlist.createTime,
    tags: playlist.tags,
    creator: creator
      ? {
          userId: creator.userId ?? 0,
          nickname: creator.nickname ?? '',
          avatarUrl: creator.avatarUrl
            ? toHttpsUrl(creator.avatarUrl)
            : undefined,
        }
      : undefined,
  }
}
