// Oracle: the Beldex C++ core compiled to WASM, as published by Beldex in @bdxi/beldex-app-bridge.
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const NETS = ['mainnet', 'testnet', 'devnet']
export async function core() {
  const log = console.log
  console.log = () => {} // the loader prints a banner on stdout
  const bridge = await require('@bdxi/beldex-app-bridge')({}).finally(() => { console.log = log })
  return address => {
    for (const [i, network] of NETS.entries()) {
      try {
        const r = bridge.decode_address(address, i)
        if (!r || r.err_msg) continue
        return {
          accept: true, network, spend: r.spend, view: r.view,
          type: r.isSubaddress ? 'subaddress' : r.intPaymentId ? 'integrated' : 'standard',
          ...(r.intPaymentId && { paymentId: r.intPaymentId })
        }
      } catch { /* not valid on this network */ }
    }
    return { accept: false }
  }
}
