import { coverUrl, enrichSong, toHttpsUrl } from '../../../src/lib/media'

describe('toHttpsUrl', () => {
  it('upgrades http to https and leaves other schemes alone', () => {
    expect(toHttpsUrl('http://p1.music.126.net/a.jpg')).toBe('https://p1.music.126.net/a.jpg')
    expect(toHttpsUrl('https://p1.music.126.net/a.jpg')).toBe('https://p1.music.126.net/a.jpg')
  })
})

describe('coverUrl', () => {
  it('appends a size parameter and upgrades the scheme', () => {
    expect(coverUrl('http://p1.music.126.net/a.jpg', 'medium'))
      .toBe('https://p1.music.126.net/a.jpg?param=320y320')
  })

  it('uses & when the url already has a query', () => {
    expect(coverUrl('https://p1.music.126.net/a.jpg?x=1', 'small'))
      .toBe('https://p1.music.126.net/a.jpg?x=1&param=128y128')
  })
})

describe('enrichSong', () => {
  it('adds https and sized cover fields to the album', () => {
    const song = {
      id: 1,
      al: { id: 2, name: 'Album', picUrl: 'http://p1.music.126.net/a.jpg' },
    }

    expect(enrichSong(song)).toEqual({
      id: 1,
      al: {
        id: 2,
        name: 'Album',
        picUrl: 'https://p1.music.126.net/a.jpg',
        picUrlSmall: 'https://p1.music.126.net/a.jpg?param=128y128',
        picUrlMedium: 'https://p1.music.126.net/a.jpg?param=320y320',
        picUrlLarge: 'https://p1.music.126.net/a.jpg?param=640y640',
      },
    })
  })

  it('returns the song unchanged when there is no cover', () => {
    const song = {
      id: 1,
      al: { id: 2, name: 'Album' },
    }
    expect(enrichSong(song)).toBe(song)
    expect(enrichSong({ id: 1 })).toEqual({ id: 1 })
  })
})
