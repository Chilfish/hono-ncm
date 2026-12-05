import { readConfig } from '../../../src/config'
import { parseCookieHeader, readCookie } from '../../../src/lib/cookie'

describe('parseCookieHeader', () => {
  it('returns an empty object for a missing header', () => {
    expect(parseCookieHeader(undefined)).toEqual({})
    expect(parseCookieHeader('')).toEqual({})
  })

  it('splits pairs and trims whitespace', () => {
    expect(parseCookieHeader('MUSIC_U=abc; os=ios')).toEqual({ MUSIC_U: 'abc', os: 'ios' })
  })

  it('decodes percent-encoded values', () => {
    expect(parseCookieHeader('key=a%20b')).toEqual({ key: 'a b' })
  })

  it('keeps values that contain equals signs', () => {
    expect(parseCookieHeader('key=a=b')).toEqual({ key: 'a=b' })
  })

  it('skips malformed segments', () => {
    expect(parseCookieHeader('novalue; empty=; ok=1')).toEqual({ empty: '', ok: '1' })
  })
})

describe('readCookie', () => {
  it('returns the parsed object when the header has pairs', () => {
    expect(readCookie('MUSIC_U=abc', readConfig())).toEqual({ MUSIC_U: 'abc' })
  })

  it('prefers NCM_COOKIE over the request header', () => {
    const config = readConfig({ NCM_COOKIE: 'MUSIC_U=env' })
    expect(readCookie('MUSIC_U=request', config)).toBe('MUSIC_U=env')
  })

  it('returns an empty string when there is no cookie', () => {
    expect(readCookie(undefined, readConfig())).toBe('')
  })
})
