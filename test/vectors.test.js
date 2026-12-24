import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { parseAddress, encodeAddress, toHex } from '../src/index.js'
import { keccak256 } from '../src/keccak.js'
import { isPoint, pointFromScalar } from '../src/ed25519.js'
import { compare } from '../src/compare.js'
import { core } from '../adapters/core.mjs'

const file = new URL('../vectors/addresses.json', import.meta.url)
const { vectors } = JSON.parse(readFileSync(file, 'utf8'))
const valid = vectors.filter(v => v.valid)

test('keccak256 matches published values', () => {
  const h = s => toHex(keccak256(new TextEncoder().encode(s)))
  assert.equal(h(''), 'c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470')
  assert.equal(h('abc'), '4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45')
})

test('ed25519 base point and point check', () => {
  assert.equal(toHex(pointFromScalar(1n)), '58' + '66'.repeat(31))
  assert.equal(isPoint(pointFromScalar(12345n)), true)
  assert.equal(isPoint(Uint8Array.from([2, ...new Array(31).fill(0)])), false)
})

test('the C++ core gives the recorded answer for every vector', async () => {
  const check = await core()
  const { findings } = compare(vectors, Object.fromEntries(vectors.map(v => [v.id, check(v.address)])))
  assert.deepEqual(findings, [])
})

test('the reference parser gives the recorded answer and error for every vector', () => {
  for (const v of vectors) {
    const r = parseAddress(v.address)
    assert.equal(r.valid, v.valid, v.id)
    if (!v.valid) assert.equal(r.error, v.error, v.id)
    else for (const k of ['network', 'type', 'spend', 'view', 'paymentId']) assert.equal(r[k], v[k], `${v.id} ${k}`)
  }
})

test('encodeAddress round trips', () => {
  for (const v of valid) assert.equal(encodeAddress(v), v.address)
  assert.throws(() => encodeAddress({ ...valid[0], paymentId: '0123456789abcdef' }))
  assert.throws(() => encodeAddress({ ...valid[0], type: 'integrated' }))
})

test('expected network and wrong input types', () => {
  assert.equal(parseAddress(valid[0].address, 'testnet').error, 'network')
  for (const x of [undefined, null, 5, {}]) assert.equal(parseAddress(x).valid, false)
  assert.equal(parseAddress('1'.repeat(100000)).error, 'length')
})

test('addresses quoted in Beldex repositories parse', () => {
  const known = {
    bxdxaZ4Kgcx8TjeiErpSP8fCqb6DSaBVT7XTctpeTL6HQRc74rPtwHvW8ineqDpUsLLjj62ipD1R9f9a919gG5v51mcHUGeBJ: 'mainnet standard',
    '4H5NnMg5WrJgDFB9QpChA5HqWCSkXsWfqiy4N9EivmBhAUeiCLcUFYPSexUePr7tif28g8SL6kCM67XUsHdQAafzTv5LhqDmqdk2wFVVQT': 'mainnet integrated',
    '82rRSSY6CHT1s48Bz9Ny7HZX3HrAaurqeQMUNwckZexBRqn4rSR4BA1JZiHtmYteV1YJ1XUqFwuFc1hvReQyT6wFJWmN7tj': 'mainnet subaddress',
    '9vscFpQXLt84APnwzx3MYDitdoq2uQ2ihAUvYa7xyJB8bAMWVtP56jfF1ht6PRKUr5YMR6VTwtzUL31Fr4x1wJ9mLyo1qmY': 'testnet standard'
  }
  for (const [address, want] of Object.entries(known)) {
    const r = parseAddress(address)
    assert.equal(`${r.network} ${r.type}`, want)
  }
})

test('compare reports each kind of mistake', () => {
  const v = valid[0]
  const bad = vectors.find(x => x.error === 'checksum')
  const kinds = (vs, r, scope) => compare(vs, r, scope).findings.map(f => f.kind)
  assert.deepEqual(kinds([v], { [v.id]: { accept: false } }), ['rejects-valid'])
  assert.deepEqual(kinds([v], { [v.id]: { accept: true, spend: v.view } }), ['wrong-spend'])
  assert.deepEqual(kinds([v], {}), ['no-result'])
  assert.deepEqual(kinds([bad], { [bad.id]: { accept: true } }), ['accepts-invalid'])
  assert.deepEqual(kinds([bad], { [bad.id]: { accept: true } }, { shapeOnly: true }), [])
})

test('vectors/addresses.json is what the generator writes', () => {
  const before = readFileSync(file, 'utf8')
  execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/generate.mjs', import.meta.url))])
  assert.equal(readFileSync(file, 'utf8'), before)
})
