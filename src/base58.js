// CryptoNote base58: 8-byte blocks become 11 characters. Unlike Bitcoin base58, lengths are fixed.
export const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
const SIZES = [0, 2, 3, 5, 6, 7, 9, 10, 11]

export function encode(bytes) {
  let out = ''
  for (let i = 0; i < bytes.length; i += 8) {
    const block = bytes.slice(i, i + 8)
    let n = block.reduce((a, b) => (a << 8n) | BigInt(b), 0n)
    let s = ''
    for (let k = 0; k < SIZES[block.length]; k++) { s = ALPHABET[Number(n % 58n)] + s; n /= 58n }
    out += s
  }
  return out
}

/** Returns bytes, or a string error code: 'charset' | 'length' | 'overflow'. */
export function decode(str) {
  const out = []
  for (const ch of str) if (!ALPHABET.includes(ch)) return 'charset'
  for (let i = 0; i < str.length; i += 11) {
    const block = str.slice(i, i + 11)
    const size = SIZES.indexOf(block.length)
    if (size <= 0) return 'length'
    let n = 0n
    for (const ch of block) n = n * 58n + BigInt(ALPHABET.indexOf(ch))
    if (n >> BigInt(8 * size)) return 'overflow'
    for (let k = size - 1; k >= 0; k--) out.push(Number((n >> BigInt(8 * k)) & 255n))
  }
  return Uint8Array.from(out)
}
