import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const NETS = { Mainnet: 'mainnet', Testnet: 'testnet', Stagenet: 'devnet' }
const input = JSON.parse(readFileSync(0, 'utf8')).map(v => `${v.id}\t${v.address}`).join('\n')
const text = execFileSync(fileURLToPath(new URL('./rust/target/debug/beldex-rs-adapter', import.meta.url)), { input, encoding: 'utf8' })
const out = {}
for (const line of text.trimEnd().split('\n')) {
  const [id, net, type, spend, view, paymentId, roundtrip] = line.split('\t')
  out[id] = net === 'reject' ? { accept: false } : { accept: true, network: NETS[net], type, spend, view, ...(paymentId && { paymentId }), roundtrip }
}
process.stdout.write(JSON.stringify(out))
