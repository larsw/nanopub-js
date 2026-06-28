# nanopub-js

A TypeScript library for creating, signing, publishing, and querying nanopublications. This glossary fixes the canonical vocabulary for the domain so that issues, ADRs, tests, and code all speak the same language.

## Language

**Nanopub**:
An RDF document composed of four named graphs (head, assertion, provenance, pubinfo) that together form a single citable, signable scientific statement.
_Avoid_: Nanopublication (spell-out — fine in prose, but `Nanopub` is the canonical noun), NanopubClass (deprecated alias), np (only a URI prefix, not a domain term)

### Named graphs

The four parts of a Nanopub. Each is an RDF named graph identified by a sub-URI of the Nanopub.
_Avoid_: parts, sections, blocks (for the collective noun — they are named graphs)

**Head**:
The graph that declares the Nanopub and links it to its assertion, provenance, and pubinfo graphs.

**Assertion**:
The graph holding the actual claim the Nanopub makes.
_Avoid_: claim, statement, body

**Provenance**:
The graph describing where the assertion came from and how it was generated.

**Pubinfo**:
The graph holding metadata about the Nanopub itself, including its creation time and signature.
_Avoid_: publication info (acceptable as a prose spell-out, but `pubinfo` is canonical), metadata

### URIs

**Trusty URI**:
The final, content-addressed URI of a signed Nanopub (e.g. `https://w3id.org/np/RA...`). The hash is the identity — changing any content changes the URI.
_Avoid_: source URI, sourceUri (that is only a field name)

**Artifact code**:
The `RA` + 43-character base64url hash suffix of a Trusty URI; the content address itself.
_Avoid_: hash, trusty hash, RA code

**Placeholder URI**:
The temporary URI (under `http://purl.org/nanopub/temp/`) a Nanopub carries before it is signed and assigned a Trusty URI.
_Avoid_: temp URI, base URI, dummy URI

### Signing

**Sign**:
The operation that turns an unsigned Nanopub into a signed one with a Trusty URI: normalize, attach the RSA signature, hash to derive the artifact code, then rewrite placeholder URIs to the Trusty URI. Covers the whole produce-a-trusty-Nanopub flow.
_Avoid_: trustify, trustification (these name only the hashing sub-step, not a separate glossary concept)

**Normalization**:
The deterministic, canonical line-based serialization of a Nanopub's quads used as the input to hashing and signing. The Nanopub's own URI is replaced with a single space and blank nodes are pre-replaced.
_Avoid_: serialization (that is the public TriG/Turtle output, a different thing); canonicalization is acceptable in prose

**Signature**:
The RSA signature over the normalization, stored in pubinfo (`npx:hasSignature`) alongside the signer's public key (`npx:hasPublicKey`) and ORCID (`npx:signedBy`).
_Avoid_: sig (only a URI suffix)

**Profile**:
The signer's identity used to sign a Nanopub: an RSA private key, an ORCID, and a display name (optionally an email).
_Avoid_: user, account, credentials, identity

### Network

**Registry**:
A nanopub server that accepts published (signed) Nanopubs over HTTP. The publish target.
_Avoid_: server (the code's param name, but vaguer), endpoint (that is the query side)

**Query endpoint**:
A service that answers read queries over published Nanopubs — raw SPARQL and named query templates. Distinct from a Registry: a different host that serves rather than accepts Nanopubs.
_Avoid_: registry, server

**Query template**:
A reusable, parametrized SPARQL query that is itself published as a Nanopub and invoked by ID. The built-in search methods (text, pattern, things) are pre-baked query templates.
_Avoid_: query, endpoint, stored query

**Thing**:
An RDF resource (concept or entity) that Nanopubs make assertions about, discoverable by type. The established ecosystem term (`owl:Thing`, the `find-things` query template).
_Avoid_: concept, entity, resource, subject
