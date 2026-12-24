// Writes vectors/addresses.json. Deterministic: same input, same file.
// Keys are k*G with k = keccak256(public label), so anyone can spend from these addresses. Never send funds to them.
import { writeFileSync } from 'node:fs'
import { keccak256 } from '../src/keccak.js'
import { pointFromScalar } from '../src/ed25519.js'
import { PREFIXES, encodeAddress, parseAddress, seal, toHex, fromHex, varint } from '../src/index.js'
import { ALPHABET } from '../src/base58.js'

const key = label => toHex(pointFromScalar(BigInt('0x' + toHex(keccak256(new TextEncoder().encode(label))))))
const pairs = [0, 1, 2, 3].map(i => ({ spend: key(`beldex-address-vectors/spend/${i}`), view: key(`beldex-address-vectors/view/${i}`) }))
const ids = ['0123456789abcdef', '0000000000000000', 'ffffffffffffffff', 'ea2e41db80b83311']
const valid = []
for (const network of Object.keys(PREFIXES)) for (const type of Object.keys(PREFIXES[network])) pairs.forEach((p, i) => {
  const f = { network, type, ...p, ...(type === 'integrated' && { paymentId: ids[i] }) }
  valid.push({ id: `${network}-${type}-${i}`, address: encodeAddress(f), valid: true, ...f })
})

const invalid = []
const bad = (id, address, note) => {
  const r = parseAddress(address)
  if (r.valid) throw new Error(`${id} is valid`)
  invalid.push({ id, address, valid: false, error: r.error, note })
}
const pick = id => valid.find(v => v.id === id).address
const typo = (s, i) => s.slice(0, i) + ALPHABET[(ALPHABET.indexOf(s[i]) + 1) % 58] + s.slice(i + 1)
const { spend, view } = pairs[0]
const keys = [...fromHex(spend), ...fromHex(view)]
const id8 = [...fromHex(ids[0])]
bad('empty', '', 'empty string')
for (const [n, t] of [['mainnet', 'standard'], ['mainnet', 'integrated'], ['mainnet', 'subaddress'], ['testnet', 'standard']]) {
  const a = pick(`${n}-${t}-0`)
  bad(`typo-${n}-${t}`, typo(a, 50), 'one character changed in the middle')
  bad(`cut-${n}-${t}`, a.slice(0, -1), 'last character missing')
  bad(`extra-${n}-${t}`, a + '1', 'one character added at the end')
}
const m = pick('mainnet-standard-0')
bad('charset-zero', m.slice(0, 20) + '0' + m.slice(21), 'contains 0, which is not in the alphabet')
bad('charset-inner-space', m.slice(0, 48) + ' ' + m.slice(48), 'contains a space')
bad('overflow-block', 'z'.repeat(11) + m.slice(11), 'first block is above 2^64')
{ // Same bytes, second spelling: add 2^64 to a block whose value leaves room below 58^11.
  const big = 58n ** 11n
  outer: for (const v of valid) for (let i = 0; i + 11 <= v.address.length; i += 11) {
    let n = 0n
    for (const c of v.address.slice(i, i + 11)) n = n * 58n + BigInt(ALPHABET.indexOf(c))
    n += 1n << 64n
    if (n >= big) continue
    let s = ''
    for (let k = 0; k < 11; k++) { s = ALPHABET[Number(n % 58n)] + s; n /= 58n }
    bad('overflow-alias', v.address.slice(0, i) + s + v.address.slice(i + 11), `second spelling of ${v.id}: one block carries an extra 2^64`)
    break outer
  }
}
bad('prefix-unknown', seal([18, ...keys]), 'correct checksum, prefix 18 (Monero mainnet)')
bad('prefix-209-one-byte', seal([209, ...keys]), 'prefix 209 written as one byte instead of the varint d1 01')
bad('prefix-long-varint', seal([0xaa, 0x00, ...keys]), 'prefix 42 written as a two-byte varint')
bad('payload-short', seal([...varint(209), ...keys.slice(0, 63)]), 'correct checksum, view key one byte short')
bad('payload-long', seal([...varint(209), ...keys, 0]), 'correct checksum, one extra byte')
bad('payload-only-prefix', seal(varint(209)), 'correct checksum, no keys')
bad('payload-standard-with-id', seal([...varint(209), ...keys, ...id8]), 'standard prefix followed by a payment id')
bad('payload-integrated-no-id', seal([19, ...keys]), 'integrated prefix without a payment id')
bad('payload-subaddress-with-id', seal([42, ...keys, ...id8]), 'subaddress prefix followed by a payment id')
const off = [2, ...new Array(31).fill(0)]
bad('key-spend-off-curve', seal([...varint(209), ...off, ...fromHex(view)]), 'spend key is not a curve point')
bad('key-view-off-curve', seal([...varint(209), ...fromHex(spend), ...off]), 'view key is not a curve point')
bad('key-not-canonical', seal([...varint(209), 0xee, ...new Array(30).fill(0xff), 0x7f, ...fromHex(view)]), 'spend key y coordinate is p + 1')

const out = {
  warning: 'Test data. The private keys are public. Never send funds to these addresses.',
  source: 'Prefixes from src/cryptonote_config.h in Beldex-Coin/beldex',
  vectors: [...valid, ...invalid]
}
writeFileSync(new URL('../vectors/addresses.json', import.meta.url), JSON.stringify(out, null, 1) + '\n')
console.log(`${valid.length} valid, ${invalid.length} invalid`)
