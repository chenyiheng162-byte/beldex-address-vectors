import { checkAddress } from '@bdxi/web3js'
import { serve } from './serve.mjs'
serve(v => {
  const r = checkAddress(v.address)
  return r.valid ? { accept: true, network: r.network, type: r.kind } : { accept: false, error: r.reason }
})
