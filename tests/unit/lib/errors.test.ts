import { errorFromResponse, isHttpErrorStatus, NcmError } from '../../../src/lib/errors'

describe('ncmError', () => {
  it('keeps the upstream code separate from the HTTP status', () => {
    const error = new NcmError('歌单不存在', { code: 404, status: 502 })
    expect(error.message).toBe('歌单不存在')
    expect(error.code).toBe(404)
    expect(error.status).toBe(502)
    expect(error.name).toBe('NcmError')
  })

  it('normalizes a non-error status to 500', () => {
    const error = new NcmError('歌单不存在', { code: 404, status: 200 })
    expect(error.code).toBe(404)
    expect(error.status).toBe(500)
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
    const error = errorFromResponse('[playlist] failed', 502, 301)
    expect(error.status).toBe(502)
    expect(error.code).toBe(301)
  })

  it('uses the HTTP status when the code is missing', () => {
    const error = errorFromResponse('[playlist] failed', 504)
    expect(error.status).toBe(504)
    expect(error.code).toBe(504)
  })

  it('maps a non-error status to 502 instead of passing it through', () => {
    const error = errorFromResponse('[playlist] failed', 200, 301)
    expect(error.status).toBe(502)
    expect(error.code).toBe(301)
  })

  it('ignores the success code 200', () => {
    const error = errorFromResponse('[playlist] failed', 404, 200)
    expect(error.status).toBe(404)
    expect(error.code).toBe(404)
  })
})

describe('isHttpErrorStatus', () => {
  it('accepts only 4xx and 5xx', () => {
    expect(isHttpErrorStatus(404)).toBe(true)
    expect(isHttpErrorStatus(599)).toBe(true)
    expect(isHttpErrorStatus(200)).toBe(false)
    expect(isHttpErrorStatus(600)).toBe(false)
    expect(isHttpErrorStatus(undefined)).toBe(false)
  })
})
