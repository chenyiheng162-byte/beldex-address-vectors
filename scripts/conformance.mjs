// Run every available implementation over the vectors.
//   node scripts/conformance.mjs [--require=web3js,js,python,java,rust] [--write] [--check]
// --write stores results/conformance.json; --check fails when findings differ from that file.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { compare, group } from '../src/compare.js'
import { core } from '../adapters/core.mjs'
import { parseAddress } from '../src/index.js'

const at = p => fileURLToPath(new URL('../' + p, import.meta.url))
const { vectors } = JSON.parse(readFileSync(at('vectors/addresses.json'), 'utf8'))
const python = existsSync(at('.venv/bin/python')) ? at('.venv/bin/python') : 'python3'
const IMPLS = {
  web3js: { name: '@bdxi/web3js 1.0.2 checkAddress', cmd: ['node', at('adapters/web3js.mjs')], needs: 'node_modules/@bdxi/web3js', scope: { networks: ['mainnet', 'testnet'], shapeOnly: true, mergesSubaddress: true } },
  js: { name: 'beldex-js-address-validator', cmd: ['node', at('adapters/js-validator.mjs')], needs: 'upstream/beldex-js-address-validator/node_modules/keccak' },
  python: { name: 'beldex-python-address-generator', cmd: [python, at('adapters/python_lib.py')], needs: 'upstream/beldex-python-address-generator' },
  java: { name: 'beldex-java-address-validator', cmd: ['node', at('adapters/java.mjs')], needs: 'upstream/beldex-java-address-validator' },
  rust: { name: 'beldex-rs', cmd: ['node', at('adapters/rust.mjs')], needs: 'adapters/rust/target/debug/beldex-rs-adapter' }
}
const args = process.argv.slice(2)
const required = (args.find(a => a.startsWith('--require=')) ?? '').slice(10).split(',').filter(Boolean)
const file = at('results/conformance.json')
const saved = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}

const oracle = await core()
const runs = {
  core: compare(vectors, Object.fromEntries(vectors.map(v => [v.id, oracle(v.address)]))),
  reference: compare(vectors, Object.fromEntries(vectors.map(v => { const r = parseAddress(v.address); return [v.id, { accept: r.valid, ...r }] })))
}
const names = { core: '@bdxi/beldex-app-bridge 3.0.2 (C++ core, WASM)', reference: 'src/index.js in this repository' }
let failed = false
for (const [key, impl] of Object.entries(IMPLS)) {
  names[key] = impl.name
  try {
    if (!existsSync(at(impl.needs))) throw new Error('not installed')
    const out = execFileSync(impl.cmd[0], impl.cmd.slice(1), { input: JSON.stringify(vectors), encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 1 << 24 })
    runs[key] = compare(vectors, JSON.parse(out), impl.scope)
  } catch (e) {
    console.log(`${impl.name}: skipped (${String(e.stderr || e.message).trim().split('\n').pop()})\n`)
    if (required.includes(key)) failed = true
  }
}
for (const [key, { count, findings }] of Object.entries(runs)) {
  console.log(`${names[key]}\n  valid ${count.validOk}/${count.valid} right, invalid ${count.invalidOk}/${count.invalid} rejected` +
    (count.limit ? `, ${count.limit} accepted (documented: shape check only)` : '') + (count.skipped ? `, ${count.skipped} skipped (network not supported)` : ''))
  for (const [kind, ids] of group(findings)) console.log(`  ${kind}: ${ids.length} (${ids.slice(0, 4).join(', ')}${ids.length > 4 ? ', …' : ''})`)
  console.log()
}
if (runs.core.findings.length || runs.reference.findings.length) { console.log('The vectors disagree with the C++ core.'); failed = true }
if (args.includes('--check')) for (const [key, run] of Object.entries(runs)) {
  if (!saved[key]) { console.log(`${names[key]}: no recorded result to compare with yet`); continue }
  if (JSON.stringify(saved[key].findings) !== JSON.stringify(run.findings)) { console.log(`${names[key]}: findings changed since results/conformance.json was written`); failed = true }
}
if (args.includes('--write')) {
  mkdirSync(at('results'), { recursive: true })
  writeFileSync(file, JSON.stringify({ ...saved, ...runs }, null, 1) + '\n')
}
process.exitCode = failed ? 1 : 0
