import { cbc, ecb } from '@noble/ciphers/aes.js'
import { bytesToHex } from '@noble/ciphers/utils.js'
import { md5 } from '@noble/hashes/legacy.js'

/**
 * 网易云音乐接口的请求加密。
 * 常量与上游实现一致，改动任意一个都会让接口返回 -460 或空数据。
 * 全部基于纯 JavaScript 实现（@noble/*），不依赖 Node 内置模块，
 * 因此同一份代码可以跑在 Node、Bun、Cloudflare Workers 和浏览器。
 */

const IV = '0102030405060708'
const PRESET_KEY = '0CoJUm6Qyw8W8jud'
const EAPI_KEY = 'e82ckenh8dichen8'
const LINUXAPI_KEY = 'rFgB&h#%2?^eDg:Q'
const BASE62 = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
const PUBLIC_KEY_PEM = `-----BEGIN PUBLIC KEY-----
MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQDgtQn2JZ34ZC28NWYpAUd98iZ37BUrX/aKzmFbt7clFSs6sXqHauqKWqdtLkF2KexO40H1YTX8z2lSgBBOAxLsvaklV8k4cBFK9snQXE9/DDaFt6Rr7iVZMldczhC0JNgTz+SHXT6CBHuX3e9SdB1Ua44oncaTWz7OBGLbCiK45wIDAQAB
-----END PUBLIC KEY-----`
const PUBLIC_KEY_BYTES = 128

export interface WeapiPayload {
  params: string
  encSecKey: string
}

const encoder = new TextEncoder()

function utf8(text: string): Uint8Array {
  return encoder.encode(text)
}

/** base64 编解码走 Web 标准 btoa/atob，Node 与 Workers 都提供。 */
export function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes)
    binary += String.fromCharCode(byte)
  return btoa(binary)
}

export function fromBase64(text: string): Uint8Array {
  const binary = atob(text)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++)
    bytes[i] = binary.charCodeAt(i)
  return bytes
}

function aesEncrypt(
  text: string,
  mode: 'CBC' | 'ECB',
  key: string,
  iv: string,
  format: 'base64' | 'hex',
): string {
  const data = utf8(text)
  const encrypted = mode === 'CBC'
    ? cbc(utf8(key), utf8(iv)).encrypt(data)
    : ecb(utf8(key)).encrypt(data)
  return format === 'base64'
    ? toBase64(encrypted)
    : bytesToHex(encrypted).toUpperCase()
}

interface Tlv {
  tag: number
  content: Uint8Array
  next: number
}

/** 读取一个 DER TLV，支持单字节与长字节长度。 */
function readTlv(der: Uint8Array, offset: number): Tlv {
  const tag = der[offset]
  let cursor = offset + 1
  let length = der[cursor++]
  if (length & 0x80) {
    const lengthBytes = length & 0x7F
    length = 0
    for (let i = 0; i < lengthBytes; i++)
      length = (length << 8) | der[cursor++]
  }
  return {
    tag,
    content: der.slice(cursor, cursor + length),
    next: cursor + length,
  }
}

const TAG_INTEGER = 0x02
const TAG_SEQUENCE = 0x30
const TAG_BIT_STRING = 0x03

/** 递归收集 PEM 里所有 INTEGER 的值。 */
function collectIntegers(der: Uint8Array, offset = 0, end = der.length): bigint[] {
  const values: bigint[] = []

  while (offset < end) {
    const { tag, content, next } = readTlv(der, offset)
    offset = next

    if (tag === TAG_INTEGER) {
      // DER 的正整数若最高位为 1 会带前导 0x00，按无符号处理时去掉。
      const trimmed = content.length > 1 && content[0] === 0x00
        ? content.slice(1)
        : content
      values.push(toBigInt(trimmed))
    }
    else if (tag === TAG_SEQUENCE) {
      values.push(...collectIntegers(content, 0, content.length))
    }
    else if (tag === TAG_BIT_STRING) {
      // BIT STRING 的第一个字节是未使用位数，其余部分才是嵌套内容。
      values.push(...collectIntegers(content, 1, content.length))
    }
  }

  return values
}

/**
 * 从 PEM 里取出 RSA 公钥的模数与指数。
 * 只解析固定公钥里的 SEQUENCE / BIT STRING / INTEGER，避免引入 ASN.1 依赖。
 */
function readPublicKey(): { modulus: bigint, exponent: bigint } {
  const der = fromBase64(PUBLIC_KEY_PEM.replace(/-----[^-]+-----|\s/g, ''))
  const integers = collectIntegers(der)

  const modulus = integers.find(value => value > 2n ** 1000n)
  const exponent = integers.find(value => value < 2n ** 1000n)
  if (!modulus || !exponent)
    throw new Error('readPublicKey: modulus or exponent not found in PEM')

  return { modulus, exponent }
}

function toBigInt(bytes: Uint8Array): bigint {
  let value = 0n
  for (const byte of bytes)
    value = (value << 8n) | BigInt(byte)
  return value
}

function toBytes(value: bigint, length: number): Uint8Array {
  const bytes = new Uint8Array(length)
  let rest = value
  for (let i = length - 1; i >= 0; i--) {
    bytes[i] = Number(rest & 0xFFn)
    rest >>= 8n
  }
  return bytes
}

function modPow(base: bigint, exponent: bigint, modulus: bigint): bigint {
  let result = 1n
  let factor = base % modulus
  let power = exponent
  while (power > 0n) {
    if (power & 1n)
      result = (result * factor) % modulus
    factor = (factor * factor) % modulus
    power >>= 1n
  }
  return result
}

/** RSA 无填充加密：明文左补 0 到 128 字节，再按大整数做模幂。 */
function rsaEncrypt(text: string): string {
  const message = utf8(text)
  if (message.length > PUBLIC_KEY_BYTES) {
    throw new RangeError(
      `rsaEncrypt: plaintext is ${message.length} bytes, limit ${PUBLIC_KEY_BYTES}`,
    )
  }

  const padded = new Uint8Array(PUBLIC_KEY_BYTES)
  padded.set(message, PUBLIC_KEY_BYTES - message.length)

  const { modulus, exponent } = readPublicKey()
  return bytesToHex(toBytes(modPow(toBigInt(padded), exponent, modulus), PUBLIC_KEY_BYTES))
}

function randomSecretKey(): string {
  const random = crypto.getRandomValues(new Uint8Array(16))
  let key = ''
  for (let i = 0; i < 16; i++)
    key += BASE62.charAt(random[i] % BASE62.length)
  return key
}

/** weapi：两次 AES-CBC 加一次 RSA，返回表单需要的 `params` 与 `encSecKey`。 */
export function weapi(payload: Record<string, unknown>): WeapiPayload {
  const text = JSON.stringify(payload)
  const secretKey = randomSecretKey()
  return {
    params: aesEncrypt(
      aesEncrypt(text, 'CBC', PRESET_KEY, IV, 'base64'),
      'CBC',
      secretKey,
      IV,
      'base64',
    ),
    encSecKey: rsaEncrypt(secretKey.split('').reverse().join('')),
  }
}

/** eapi：对 `url-payload-md5` 拼接串做 AES-ECB，返回表单需要的 `params`。 */
export function eapi(url: string, payload: Record<string, unknown>): string {
  const text = JSON.stringify(payload)
  const digest = bytesToHex(md5(utf8(`nobody${url}use${text}md5forencrypt`)))
  return aesEncrypt(
    `${url}-36cd479b6b5-${text}-36cd479b6b5-${digest}`,
    'ECB',
    EAPI_KEY,
    '',
    'hex',
  )
}

/** linuxapi：整段请求体的 AES-ECB 加密，返回表单需要的 `eparams`。 */
export function linuxapi(payload: Record<string, unknown>): string {
  return aesEncrypt(JSON.stringify(payload), 'ECB', LINUXAPI_KEY, '', 'hex')
}

/** 匿名账号的用户名：`base64("<deviceId> <base64(md5(xor(deviceId)))>")`。 */
export function buildAnonymousUsername(deviceId = 'NMUSIC'): string {
  const xorKey = '3go8&$833h0k(2)2'
  const xored = new Uint8Array(deviceId.length)
  for (let i = 0; i < deviceId.length; i++)
    xored[i] = deviceId.charCodeAt(i) ^ xorKey.charCodeAt(i % xorKey.length)

  const digest = toBase64(md5(xored))
  return toBase64(utf8(`${deviceId} ${digest}`))
}
