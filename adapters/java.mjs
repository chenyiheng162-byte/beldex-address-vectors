import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { NET } from './serve.mjs'
const at = p => fileURLToPath(new URL(p, import.meta.url))
const jar = at('../upstream/beldex-java-address-validator/releases/java-address-validator-1.0-SNAPSHOT.jar')
const input = JSON.parse(readFileSync(0, 'utf8')).map(v => `${v.id}\t${v.address}`).join('\n')
const text = execFileSync('java', ['-cp', jar, at('./java/Adapter.java')], { input, encoding: 'utf8' })
const out = {}
for (const line of text.trim().split('\n')) {
  const [id, valid, net, type] = line.split('\t')
  out[id] = valid === 'true' ? { accept: true, network: NET[net], type: type === 'main' ? 'standard' : type } : { accept: false }
}
process.stdout.write(JSON.stringify(out))
