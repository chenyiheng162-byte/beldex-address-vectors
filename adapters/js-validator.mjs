import { createRequire } from 'node:module'
import { serve, NET } from './serve.mjs'
const { validateBeldexAddress } = createRequire(import.meta.url)('../upstream/beldex-js-address-validator/address_validator.js')
serve(v => {
  const r = validateBeldexAddress(v.address)
  return r.valid ? { accept: true, network: NET[r.network], type: r.type === 'main' ? 'standard' : r.type } : { accept: false, error: r.reason }
})
