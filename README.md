# beldex-address-vectors

Test vectors for Beldex addresses, and a runner that checks address validators against them.

Subaddresses and integrated addresses are how a Beldex user avoids handing the same address to everyone. They only help if every tool accepts them and reads them the same way. Beldex publishes validators in several languages, but they do not share a test set, and today they disagree.

> The private keys behind every vector are public. Never send funds to these addresses.

## Results

Run on 2026-12-24 with the versions pinned in `package.json` and `scripts/fetch-upstream.sh`.

| Implementation | Valid addresses | What went wrong |
|---|---|---|
| Beldex C++ core (WASM, `@bdxi/beldex-app-bridge` 3.0.2) | 36 of 36 | nothing; used as the referee |
| `@bdxi/web3js` 1.0.2, `checkAddress` | 16 of 24 (no devnet support) | refuses all mainnet integrated and subaddress vectors |
| `beldex-js-address-validator` | 36 of 36 | accepts 11 of 29 invalid addresses |
| `beldex-python-address-generator` | 28 of 36 | wrong keys and wrong integrated addresses on mainnet; accepts 5 of 29 invalid |
| `beldex-java-address-validator`, released jar | 36 of 36 | accepts the same 11 of 29 invalid addresses |
| `beldex-rs` | 32 of 36 | all four mainnet standard addresses wrong; accepts 1 of 29 invalid (run in CI) |

Details:

1. **web3js cannot send to a valid mainnet integrated address or subaddress.** `checkAddress` expects every mainnet address to start with `bx`. Only standard addresses do: integrated ones start with `4` and subaddresses with `8`. `sendTransaction` calls `checkAddress` first, so the request never reaches the wallet, although `docs/PROTOCOL.md` says both forms are supported. `test/web3js-send.test.js` shows it with a stub wallet. The wallet extension refuses the separate `paymentId` field and answers "use an integrated address", so on mainnet a web shop using the SDK has no way to attach an order number to a payment. A fix with tests is in [`patches/`](patches/bdx-web3js-mainnet-addresses.patch).
2. **The Python library reads mainnet standard addresses one byte off.** The mainnet prefix 209 is a varint and takes two bytes (`d1 01`). The library skips one, so `spend_key()` and `view_key()` return wrong values. `with_payment_id()` then builds an integrated address with a correct checksum and the wrong keys (the core accepts one of the four made from these vectors, so money could be sent there and lost), and `base_address()` fails on mainnet.
3. **The JavaScript and Java validators stop at the checksum.** Both accept addresses whose payload has the wrong size, whose keys are not curve points, or whose base58 block overflows 64 bits.
4. **The Rust library writes mainnet standard addresses with a one-byte prefix.** Confirmed by the [CI run](https://github.com/chenyiheng162-byte/beldex-address-vectors/actions/runs/51508291373). `Address::as_bytes` puts `d1` where the format needs `d1 01`. Repeating its steps on a key pair from this set gives exactly the vector `prefix-209-one-byte`, which the core rejects. An app that shows such an address cannot be paid.

`checkAddress` documents that it checks only alphabet, prefix and length, so the runner counts the bad checksums it accepts as a stated limit, not as a mistake.

## Address format

| Network | Type | Prefix | Starts with | Length |
|---|---|---|---|---|
| mainnet | standard | 209 (`d1 01`) | `bx` | 97 |
| mainnet | integrated | 19 | `4` | 106 |
| mainnet | subaddress | 42 | `8` | 95 |
| testnet | standard | 53 | `9` or `A` | 95 |
| testnet | integrated | 54 | `A` | 106 |
| testnet | subaddress | 63 | `B` | 95 |
| devnet | standard | 24 | `5` | 95 |
| devnet | integrated | 25 | `5` | 106 |
| devnet | subaddress | 36 | `7` | 95 |

Bytes: varint prefix, spend key (32), view key (32), payment id (8, integrated only), first 4 bytes of Keccak-256 over everything before. The text form is CryptoNote base58.

## Use the vectors

`vectors/addresses.json` has 36 valid addresses (3 networks, 3 types, 4 key pairs) with network, type, keys and payment id, and 29 invalid ones with an error code and a note. Any language with a JSON parser can use it.

To add an implementation, write a program that reads the vectors as JSON on stdin and prints `{ "<id>": { "accept": true, "network": …, "type": … } }`, then list it in `scripts/conformance.mjs`. `spend`, `view`, `paymentId` and `roundtrip` are checked when present.

`src/index.js` is a small reference parser with no dependencies:

```js
import { parseAddress } from './src/index.js'
parseAddress('4H5N…', 'mainnet') // { valid: true, network, type: 'integrated', spend, view, paymentId }
```

It is written for clarity and is not constant time. Do not use it with private keys.

## Run it

```sh
npm ci --ignore-scripts
npm test                      # about a second
sh scripts/fetch-upstream.sh  # official validators at fixed commits
npm i --ignore-scripts --prefix upstream/beldex-js-address-validator
python3 -m venv .venv && .venv/bin/pip install pynacl pycryptodomex
node scripts/conformance.mjs  # implementations that are not installed are skipped
```

For Rust, run `cargo build --manifest-path adapters/rust/Cargo.toml` first. For Java, install JDK 17. CI runs all of them, and also type-checks and tests web3js with the patch applied.

## Limits

- Address format only. Whether anyone holds the keys, and whether BNS names resolve, is out of scope.
- The vectors were checked against the WASM build of the core, not against `beldexd` or `beldex-wallet-rpc`.
- Not an official Beldex project. No known users yet.
- Written with substantial help from an AI coding assistant (Claude).

MIT license. The official validators are fetched at test time and are not redistributed here.
