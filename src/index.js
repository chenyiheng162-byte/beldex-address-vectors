import { keccak256 } from './keccak.js'
import { isPoint } from './ed25519.js'
import { encode, decode } from './base58.js'

/** Address prefixes from src/cryptonote_config.h in Beldex-Coin/beldex. */
export const PREFIXES = {
  mainnet: { standard: 209, integrated: 19, subaddress: 42 },
  testnet: { standard: 53, integrated: 54, subaddress: 63 },
  devnet: { standard: 24, integrated: 25, subaddress: 36 }
}
const LOOKUP = new Map(Object.entries(PREFIXES).flatMap(([network, kinds]) =>
  Object.entries(kinds).map(([type, tag]) => [tag, { network, type }])))

export const toHex = b => Array.from(b, v => v.toString(16).padStart(2, '0')).join('')
export const fromHex = h => Uint8Array.from(h.match(/../g) ?? [], v => parseInt(v, 16))

/** Prefixes are varints: 209 is two bytes (d1 01), every other Beldex prefix is one byte. */
export function varint(n) {
  const out = []
  while (n >= 0x80) { out.push((n & 0x7f) | 0x80); n >>>= 7 }
  return [...out, n]
}
function readVarint(b) {
  let n = 0
  for (let i = 0; i < 4 && i < b.length; i++) {
    n += (b[i] & 0x7f) * 2 ** (7 * i)
    if (b[i] < 0x80) return i > 0 && b[i] === 0 ? null : { n, size: i + 1 }
  }
  return null
}

/** Append the checksum and encode. `body` is prefix + payload. */
export const seal = body => encode(Uint8Array.from([...body, ...keccak256(Uint8Array.from(body)).slice(0, 4)]))

/** Build an address from hex keys. */
export function encodeAddress({ network, type, spend, view, paymentId = '' }) {
  const tag = PREFIXES[network]?.[type]
  if (tag === undefined) throw new Error('unknown network or type')
  if (!/^[0-9a-f]{64}$/i.test(spend) || !/^[0-9a-f]{64}$/i.test(view)) throw new Error('keys must be 32-byte hex')
  if (type === 'integrated' ? !/^[0-9a-f]{16}$/i.test(paymentId) : paymentId !== '') throw new Error('an 8-byte payment id is required for integrated addresses only')
  return seal([...varint(tag), ...fromHex(spend), ...fromHex(view), ...fromHex(paymentId)])
}

/**
 * Parse an address completely: base58, checksum, prefix, payload size and both keys.
 * Returns { valid: true, network, type, spend, view, paymentId? }
 * or { valid: false, error } with error one of
 * empty, charset, length, overflow, checksum, prefix, payload, key, network.
 */
export function parseAddress(address, expectedNetwork) {
  const fail = error => ({ valid: false, error })
  if (typeof address !== 'string' || address === '') return fail('empty')
  if (address.length > 256) return fail('length')
  const raw = decode(address)
  if (typeof raw === 'string') return fail(raw)
  if (raw.length < 5) return fail('length')
  const body = raw.slice(0, -4)
  if (toHex(keccak256(body).slice(0, 4)) !== toHex(raw.slice(-4))) return fail('checksum')
  const tag = readVarint(body)
  const kind = tag && LOOKUP.get(tag.n)
  if (!kind) return fail('prefix')
  const data = body.slice(tag.size)
  if (data.length !== (kind.type === 'integrated' ? 72 : 64)) return fail('payload')
  const [spend, view] = [data.slice(0, 32), data.slice(32, 64)]
  if (!isPoint(spend) || !isPoint(view)) return fail('key')
  if (expectedNetwork !== undefined && expectedNetwork !== kind.network) return fail('network')
  return { valid: true, ...kind, spend: toHex(spend), view: toHex(view), ...(kind.type === 'integrated' && { paymentId: toHex(data.slice(64)) }) }
}
