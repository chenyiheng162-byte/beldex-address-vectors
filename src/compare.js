import { encodeAddress } from './index.js'

/**
 * Compare one implementation with the vectors.
 * `scope.networks`: networks the implementation claims to support.
 * `scope.shapeOnly`: it documents that it checks only alphabet, prefix and length,
 *   so accepting a bad checksum or payload is a documented limit, not a finding.
 * `scope.mergesSubaddress`: it documents that 'standard' also covers subaddresses.
 */
export function compare(vectors, results, scope = {}) {
  const findings = []
  const count = { valid: 0, validOk: 0, invalid: 0, invalidOk: 0, limit: 0, skipped: 0 }
  const report = (v, kind, detail) => findings.push({ id: v.id, kind, detail })
  for (const v of vectors) {
    const r = results[v.id]
    if (v.valid && scope.networks && !scope.networks.includes(v.network)) { count.skipped++; continue }
    if (!r) { report(v, 'no-result', ''); continue }
    if (!v.valid) {
      count.invalid++
      if (!r.accept) count.invalidOk++
      else if (scope.shapeOnly && !['empty', 'charset'].includes(v.error)) count.limit++
      else report(v, 'accepts-invalid', v.note)
      continue
    }
    count.valid++
    if (!r.accept) { report(v, 'rejects-valid', r.error ?? ''); continue }
    let ok = true
    const field = (name, want, got) => { if (got !== undefined && got !== want) { ok = false; report(v, `wrong-${name}`, `expected ${want}, got ${got}`) } }
    field('network', v.network, r.network)
    field('type', v.type, scope.mergesSubaddress && v.type === 'subaddress' && r.type === 'standard' ? 'subaddress' : r.type)
    field('spend', v.spend, r.spend)
    field('view', v.view, r.view)
    field('paymentId', v.paymentId, r.paymentId)
    field('roundtrip', v.address, r.roundtrip)
    if (r.integrated !== undefined) field('integrated', encodeAddress({ ...v, type: 'integrated', paymentId: '0123456789abcdef' }), r.integrated)
    if (r.base !== undefined) field('base', encodeAddress({ ...v, type: 'standard', paymentId: undefined }), r.base)
    if (ok) count.validOk++
  }
  return { count, findings }
}

/** Collapse findings to "kind: ids" for reading. */
export function group(findings) {
  const m = new Map()
  for (const f of findings) m.set(f.kind, [...(m.get(f.kind) ?? []), f.id])
  return [...m]
}
