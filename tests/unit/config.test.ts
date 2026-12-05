import { readConfig } from '../../src/config'

describe('readConfig', () => {
  it('applies the defaults when nothing is set', () => {
    expect(readConfig()).toEqual({
      ncmCookie: '',
      cacheTtl: 12 * 60 * 60,
      anonTokenTtl: 60,
    })
  })

  it('reads values from the source', () => {
    expect(readConfig({
      NCM_COOKIE: 'MUSIC_U=abc',
      CACHE_TTL: '60',
      ANON_TOKEN_TTL: '10',
    })).toEqual({
      ncmCookie: 'MUSIC_U=abc',
      cacheTtl: 60,
      anonTokenTtl: 10,
    })
  })

  it('accepts 0 to disable caching', () => {
    expect(readConfig({ CACHE_TTL: '0' }).cacheTtl).toBe(0)
  })

  it('falls back when the value is not a number', () => {
    expect(readConfig({ CACHE_TTL: 'abc' }).cacheTtl).toBe(12 * 60 * 60)
    expect(readConfig({ CACHE_TTL: '-5' }).cacheTtl).toBe(12 * 60 * 60)
  })
})
