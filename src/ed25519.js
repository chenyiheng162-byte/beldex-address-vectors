// The two curve operations this package needs: "is this a valid point encoding"
// and scalar * G (only to make test vectors). Variable time: never use it with real keys.
const P = 2n ** 255n - 19n
export const L = 2n ** 252n + 27742317777372353535851937790883648493n
const mod = v => ((v % P) + P) % P
function pow(b, e) { let r = 1n; b = mod(b); while (e > 0n) { if (e & 1n) r = (r * b) % P; b = (b * b) % P; e >>= 1n } return r }
const inv = v => pow(v, P - 2n)
const D = mod(-121665n * inv(121666n))
const SQRT_M1 = pow(2n, (P - 1n) / 4n)

function recoverX(y, sign) {
  const y2 = mod(y * y)
  const x2 = mod((y2 - 1n) * inv(D * y2 + 1n))
  let x = pow(x2, (P + 3n) / 8n)
  if (mod(x * x - x2) !== 0n) x = mod(x * SQRT_M1)
  if (mod(x * x - x2) !== 0n) return null
  if (x === 0n && sign) return null
  return Boolean(x & 1n) === sign ? x : mod(-x)
}
const fromLE = b => b.reduceRight((n, v) => (n << 8n) | BigInt(v), 0n)

/** True when 32 bytes decode to a curve point, matching crypto::check_key in the Beldex core. */
export function isPoint(bytes) {
  if (bytes.length !== 32) return false
  const n = fromLE([...bytes])
  const y = n & ((1n << 255n) - 1n)
  return y < P && recoverX(y, n >> 255n === 1n) !== null
}

const add = ([x1, y1], [x2, y2]) => {
  const k = mod(D * x1 * x2 % P * y1 * y2)
  return [mod((x1 * y2 + x2 * y1) * inv(1n + k)), mod((y1 * y2 + x1 * x2) * inv(1n - k))]
}
const GY = mod(4n * inv(5n))
const G = [recoverX(GY, false), GY]

/** scalar * G as 32 bytes. Test vectors only. */
export function pointFromScalar(s) {
  let [r, q] = [[0n, 1n], G]
  for (s = ((s % L) + L) % L; s > 0n; s >>= 1n) { if (s & 1n) r = add(r, q); q = add(q, q) }
  let n = r[1] | ((r[0] & 1n) << 255n)
  return Uint8Array.from({ length: 32 }, () => { const b = Number(n & 255n); n >>= 8n; return b })
}
