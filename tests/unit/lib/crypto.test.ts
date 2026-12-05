import { eapi, linuxapi, weapi } from '../../../src/lib/crypto'

/**
 * 加密向量来自上游实现的输出，锁住常量与拼接顺序。
 * 这些值一旦变化，接口会返回 -460 或空数据，而不是报错。
 */

describe('crypto', () => {
  const url = 'https://music.163.com/api/v6/playlist/detail'
  const body = { id: '24381616', n: 100000, s: 8 }

  it('eapi matches the upstream vector', () => {
    expect(eapi(url, body)).toBe(
      '2C828DD294527CB58DDDCD15384B2A757C7F44D0065E21FB4837FA4A311AF4EC59C1802A3E6FA62CED1919A28C3DE0970D8A1EBD5010E6C13655DACD317B1948F5A6B10934A2B79183D02B3228DA70319A49B122933FEF1E5AE74B7370AF8AE15B4AED226C9D53F353E269166BCD1C51940FBEF48AC483DBB8AB2FCA6A78DB476914BA75273A607C2E2D2D1F188FE2F6',
    )
  })

  it('linuxapi matches the upstream vector', () => {
    expect(linuxapi({ method: 'POST', url, params: body })).toBe(
      'A0D9583F4C5FF68DE851D2893A49DE98FAFB24399F27B4F7E74C64B6FC49A965CFA972FA5EA3D6247CD6247C8198CB87818103875BD6EB7BA44D8194FB654D7034F099F173733DD2A2271FA125520559CA60BF69E9ECE8BA30ABF7EE4F41EC8A2CCC903F2B5487F66B350A37DF00122EE702478ED4773052C6F605ED77B5C32B',
    )
  })

  it('weapi returns params and encSecKey with stable shapes', () => {
    const payload = weapi(body)
    expect(Object.keys(payload).sort()).toEqual(['encSecKey', 'params'])
    expect(payload.params).toMatch(/^[\w+/]+=*$/)
    expect(payload.encSecKey).toMatch(/^[0-9a-f]{256}$/)
  })

  it('weapi uses a different secret key per call', () => {
    expect(weapi(body).encSecKey).not.toBe(weapi(body).encSecKey)
  })
})
