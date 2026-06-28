# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

`@nanopub/nanopub-js` is a TypeScript library for creating, signing, publishing, and querying [nanopublications](https://nanopub.net/) — RDF documents split into named graphs (head, assertion, provenance, pubinfo) with RSA signatures and content-addressed "trusty" URIs.

## Commands

Package manager is **yarn 4.6.0** (Berry). Use `yarn`, not `npm`.

```bash
yarn build              # vite build → dist/ (dual entry: index.js browser, node.js Node)
yarn test               # vitest (watch mode)
yarn test --run         # single pass, no watch
yarn test --run tests/sign/sign.test.ts        # one file
yarn test --run -t "name of test"              # one test by name
yarn lint               # eslint .
yarn watch              # tsc --watch (type-check only)
```

`tests/sign/testsuite.test.ts` and `tests/client.integration.test.ts` **require network access** (fetch the official nanopub test suite / hit live registries). They will fail offline.

## Architecture

### Dual browser/Node crypto via a swappable adapter
The hardest constraint in this codebase: signing must work in the browser (Web Crypto) and Node without bundling Node's `crypto` into browser builds. The mechanism:

- `src/sign/crypto/types.ts` — `CryptoAdapter` interface (extractPublicKey, sign, verify, sha256Base64Url).
- `src/sign/crypto/{browser,node}.ts` — two implementations.
- `src/sign/crypto/index.ts` — module-level `_adapter` set via `setCryptoAdapter()`, read via `getCryptoAdapter()`.
- **`src/index.ts` (browser entry) and `src/node.ts` (Node entry) each eagerly call `setCryptoAdapter()` at import time.** This is why there are two entry points and why `package.json` `exports` maps the `browser`/`node` conditions to them. `vite.config.js` builds both and externalizes `crypto`/`node:crypto`/`buffer`.

When adding code that needs crypto, always go through `getCryptoAdapter()` — never import Node `crypto` directly outside `crypto/node.ts`.

### Trusty URI canonicalization (the signing core)
`src/sign/` implements the trusty-URI algorithm, a JS port of `trusty-uri-java`. Comments throughout reference the Java behavior it mirrors — **preserve that fidelity**; the test suite (`testsuite.test.ts`) compares our artifact codes against canonical expected values, so subtle changes to normalization break verification interop.

Signing flow (`sign/sign.ts` → `sign()`):
1. Parse TriG; detect the nanopub base URI (`detectNanopubBaseUri`) — handles temp placeholders, custom namespaces, and re-signing existing trusty URIs.
2. `replaceBnodes` — deterministically rename blank nodes to `base_N` (sorted-quad order).
3. Strip any existing signature triples, add `npx:hasAlgorithm/hasPublicKey/hasSignatureTarget/signedBy`.
4. `normalizeDataset` (`sign/utils.ts`) — the canonical serialization that gets hashed/signed. Replaces the nanopub's own base with a single space; leaves external trusty references intact; strips `~~~ARTIFACTCODE~~~` placeholders. **This is the most fidelity-sensitive function.**
5. Sign the normalization, add `npx:hasSignature`, re-normalize, hash → `RA<sha256-base64url>` artifact code (`trusty.ts`).
6. Rewrite placeholder URIs to the final `https://w3id.org/np/RA.../` trusty URI.

Verification (`sign/verify.ts`) reverses this: recompute the hash and check it matches the URI, then verify the RSA signature over the normalization with the signature triple removed.

### `Nanopub` class (`src/nanopub.ts`)
The public OO API. Holds the four graphs as `Quad[]`. Construct from quads or `Nanopub.fromRdf(rdf, format, options)`. `sign()` delegates to `sign/sign.ts` then re-hydrates `this` from the signed TriG (so graphs reflect the final trusty URIs). `publish()` auto-signs if needed and POSTs `application/trig`. Exported also as deprecated alias `NanopubClass`.

### `NanopubClient` (`src/client.ts`)
Read/query side. Wraps SPARQL query-template endpoints (the `ENDPOINT_UUIDS` map) plus raw SPARQL. Search methods (`findNanopubsWithText`, `findNanopubsWithPattern`, `findThings`, `runQueryTemplate`) are **async generators** — iterate with `for await`.

### Serialization (`src/serialize.ts`)
`serialize()`/`parse()` wrap n3.js Writer/Parser. Note the post-processing: n3 won't emit empty local names, so the full nanopub URI is regex-replaced with the `this:` prefix after writing. `parse()` swallows errors and returns `[]`.

### RDF conventions
- `src/vocab.ts` — curried namespace helpers: `NP('Nanopublication')`, `NPX('hasSignature')`, etc.
- `src/constants.ts` — default temp URI, trusty base (`https://w3id.org/np/`), registry URLs.
- Graphs use a trailing-slash base + suffix (`Head`, `assertion`, `provenance`, `pubinfo`); the top-level np node is the base without slash.

### `src/validate.ts` — **not implemented** (throws). Excluded from coverage.

## Releases
Conventional Commits drive automated versioning via **release-please** (`.github/workflows/release.yml`). Commit type/scope matters: `feat:`/`fix:`/`chore:` etc. determine the version bump and changelog. Don't hand-edit `CHANGELOG.md` or version numbers.

## Agent skills

### Issue tracker

Issues live in this repo's GitHub Issues (via the `gh` CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

Five canonical roles using their default label strings (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.
