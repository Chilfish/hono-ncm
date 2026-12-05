import { clearAnonToken, getAnonToken, setAnonToken } from '../../../src/lib/anon-token'

describe('anon token cache', () => {
  beforeEach(() => {
    clearAnonToken()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('returns an empty string when nothing is cached', () => {
    expect(getAnonToken(60)).toBe('')
  })

  it('returns the value written by setAnonToken', () => {
    setAnonToken('token-a')
    expect(getAnonToken(60)).toBe('token-a')
  })

  it('expires the cached value after the ttl', () => {
    vi.useFakeTimers()
    setAnonToken('token-a')
    expect(getAnonToken(60)).toBe('token-a')

    vi.advanceTimersByTime(61_000)

    expect(getAnonToken(60)).toBe('')
  })

  it('never expires when the ttl is 0', () => {
    vi.useFakeTimers()
    setAnonToken('token-a')

    vi.advanceTimersByTime(24 * 60 * 60 * 1000)

    expect(getAnonToken(0)).toBe('token-a')
  })
})
