// What a dapp sees: BeldexWeb3.sendTransaction from npm, with a stub in place of the wallet.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { BeldexWeb3 } from '@bdxi/web3js'

const { vectors } = JSON.parse(readFileSync(new URL('../vectors/addresses.json', import.meta.url), 'utf8'))
const pick = id => vectors.find(v => v.id === id)

async function send(to) {
  const seen = []
  const provider = {
    isBeldex: true, version: '1',
    async request({ method, params }) {
      seen.push({ method, params })
      if (method === 'bdx_connect') return { address: pick('mainnet-standard-0').address, network: 'mainnet' }
      if (method === 'bdx_sendTransaction') return { txHash: 'a'.repeat(64), fee: '1000', amount: '1000000000' }
      return {}
    },
    on() {}, off() {}, removeListener() {}
  }
  const bdx = new BeldexWeb3(provider)
  await bdx.connect()
  const error = await bdx.sendTransaction({ to, amount: 1000000000n }).then(() => null, e => e.message)
  return { error, reached: seen.some(s => s.method === 'bdx_sendTransaction') }
}

test('a standard mainnet address reaches the wallet', async () => {
  assert.deepEqual(await send(pick('mainnet-standard-1').address), { error: null, reached: true })
})

// Known issue in @bdxi/web3js 1.0.2. When a fixed version is installed, change these to expect success.
for (const type of ['integrated', 'subaddress']) {
  test(`known issue: a valid mainnet ${type} address never reaches the wallet`, async () => {
    const r = await send(pick(`mainnet-${type}-1`).address)
    assert.match(r.error, /invalid "to" address: unrecognized network prefix/)
    assert.equal(r.reached, false)
  })
}
