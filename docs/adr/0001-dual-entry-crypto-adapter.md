# Dual browser/Node entry points for the crypto adapter

Signing must work in both the browser (Web Crypto) and Node, but browser bundles must never reference Node's built-in `crypto` module. We solve this with a swappable `CryptoAdapter` (`src/sign/crypto/`) set via `setCryptoAdapter()`, plus two entry points — `src/index.ts` (browser) and `src/node.ts` (Node) — that each eagerly register the right adapter at import time. `package.json` `exports` routes the `browser`/`node` conditions to them, and `vite.config.js` externalizes `crypto`.

We chose static dual entries over runtime detection or conditional dynamic import because it lets bundlers tree-shake the unused crypto path cleanly and statically guarantees no `crypto` reference leaks into browser builds. The cost: the two entry files are near-identical and must be kept in sync — do not collapse them.
