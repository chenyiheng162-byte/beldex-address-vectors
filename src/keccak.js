// Keccak-256 with the original 0x01 padding, as used by CryptoNote address checksums.
const M = (1n << 64n) - 1n
const RC = []
const ROT = Array.from({ length: 25 }, () => 0n)
{
  let r = 1
  for (let i = 0; i < 24; i++) {
    let c = 0n
    for (let j = 0; j < 7; j++) {
      if (r & 1) c |= 1n << BigInt((1 << j) - 1)
      r = r & 0x80 ? ((r << 1) ^ 0x171) & 0xff : r << 1
    }
    RC.push(c)
  }
  let [x, y] = [1, 0]
  for (let t = 0; t < 24; t++) {
    ROT[x + 5 * y] = BigInt((((t + 1) * (t + 2)) / 2) % 64)
    ;[x, y] = [y, (2 * x + 3 * y) % 5]
  }
}
const rotl = (v, n) => (n === 0n ? v : ((v << n) | (v >> (64n - n))) & M)

function permute(a) {
  for (const rc of RC) {
    const c = [0, 1, 2, 3, 4].map(x => a[x] ^ a[x + 5] ^ a[x + 10] ^ a[x + 15] ^ a[x + 20])
    for (let i = 0; i < 25; i++) a[i] ^= c[(i + 4) % 5] ^ rotl(c[(i + 1) % 5], 1n)
    const b = new Array(25)
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) b[y + 5 * ((2 * x + 3 * y) % 5)] = rotl(a[x + 5 * y], ROT[x + 5 * y])
    for (let y = 0; y < 25; y += 5) for (let x = 0; x < 5; x++) a[x + y] = b[x + y] ^ (~b[((x + 1) % 5) + y] & M & b[((x + 2) % 5) + y])
    a[0] ^= rc
  }
}

/** @param {Uint8Array} data @returns {Uint8Array} 32 bytes */
export function keccak256(data) {
  const rate = 136
  const buf = new Uint8Array((Math.floor(data.length / rate) + 1) * rate)
  buf.set(data)
  buf[data.length] ^= 0x01
  buf[buf.length - 1] ^= 0x80
  const view = new DataView(buf.buffer)
  const a = new Array(25).fill(0n)
  for (let off = 0; off < buf.length; off += rate) {
    for (let i = 0; i < rate / 8; i++) a[i] ^= view.getBigUint64(off + i * 8, true)
    permute(a)
  }
  const out = new Uint8Array(32)
  const ov = new DataView(out.buffer)
  for (let i = 0; i < 4; i++) ov.setBigUint64(i * 8, a[i], true)
  return out
}
