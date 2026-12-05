import { errorFromResponse, NcmError } from '../../../src/lib/errors'

describe('ncmError', () => {
  it('keeps the upstream code separate from the HTTP status', () => {
    const error = new NcmError('歌单不存在', { code: 404, status: 200 })
    expect(error.message).toBe('歌单不存在')
    expect(error.code).toBe(404)
    expect(error.status).toBe(200)
    expect(error.name).toBe('NcmError')
  })

  it('falls back to the status when no code is given', () => {
    const error = new NcmError('upstream failed', { status: 502 })
    expect(error.code).toBe(502)
  })

  it('defaults to 500', () => {
    expect(new NcmError('unknown').status).toBe(500)
  })
})

describe('errorFromResponse', () => {
  it('uses the upstream code when present', () => {
    const error = errorFromResponse('[playlist] failed', 200, 301)
    expect(error.status).toBe(200)
    expect(error.code).toBe(301)
  })

  it('uses the HTTP status when the code is missing', () => {
    const error = errorFromResponse('[playlist] failed', 504)
    expect(error.code).toBe(504)
  })
})
