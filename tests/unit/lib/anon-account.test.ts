import { buildAnonymousUsername } from '../../../src/lib/crypto'

describe('buildAnonymousUsername', () => {
  it('matches the upstream encoding for the default device id', () => {
    expect(buildAnonymousUsername()).toBe('Tk1VU0lDIGdtVG82R2lvNEZoRWY5MFZqZzhPenc9PQ==')
  })

  it('produces a base64 string that decodes to "<device> <digest>"', () => {
    const decoded = Buffer.from(buildAnonymousUsername('TESTDEVICE'), 'base64').toString('utf8')
    expect(decoded).toMatch(/^TESTDEVICE [\w+/]+=+$/)
  })

  it('changes when the device id changes', () => {
    expect(buildAnonymousUsername('A')).not.toBe(buildAnonymousUsername('B'))
  })
})
