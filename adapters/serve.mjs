// Adapter protocol: a JSON array of vectors on stdin, a JSON object { id: result } on stdout.
import { readFileSync } from 'node:fs'
export const NET = { main: 'mainnet', test: 'testnet', dev: 'devnet' }
export function serve(check) {
  const out = {}
  for (const v of JSON.parse(readFileSync(0, 'utf8'))) {
    try { out[v.id] = check(v) } catch (e) { out[v.id] = { accept: false, error: String(e.message ?? e) } }
  }
  process.stdout.write(JSON.stringify(out))
}
