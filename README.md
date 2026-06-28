# nanopub-js

A TypeScript library for creating, signing, publishing, and querying nanopublications.

## Installation

```bash
# Using npm
npm install @nanopub/nanopub-js

# Using yarn
yarn add @nanopub/nanopub-js
```

## Usage

See [`examples/`](examples/) for demo apps for browser and node usage.

## Using NanopubClass

```ts
import { NanopubClass, serialize } from '@nanopub/nanopub-js';
import { NamedNode, Quad, Literal } from 'n3';

// Create a nanopub from an RDF string
const npFromRdf = NanopubClass.fromRdf(rdfString, 'trig', {
  privateKey,
  name: 'Hello from nanopub-js',
  orcid: 'https://orcid.org/0000-0000-0000-0000',
});

// Or create a nanopub from an assertion
const assertion = [
  new Quad(
    new NamedNode('https://example.org/subject'),
    new NamedNode('https://example.org/predicate'),
    new Literal('Example object')
  )
];

const np = new NanopubClass({
  assertion,
  options: {
    privateKey: process.env.MY_PRIVATE_KEY!,
    name: 'Hello from nanopub-js',
    orcid: 'https://orcid.org/0000-0000-0000-0000',
  }
});

// Serialize (default: trig)
console.log(np.rdf());

// Or use the serialize helper
console.log(await serialize(np, 'turtle'));
console.log(await serialize(np, 'json-ld'));
```

### Signing and publishing

Nanopublications must be signed before publishing.

Calling `publish()` will automatically sign the nanopublication if it has not been signed yet.

```ts
// Sign the nanopublication
await np.sign();

// Check signature validity
const valid = await np.hasValidSignature();
console.log('Signature valid:', valid);

// Publish to a nanopub server (in this example, we use the test server)
const { uri, server } = await np.publish('https://test.registry.knowledgepixels.com/np/');
console.log(`Published at ${uri} on ${server}`);
```

## Using `NanopubClient`

```ts
import { NanopubClient } from '@nanopub/nanopub-js';

const client = new NanopubClient({
  endpoints: ['https://query.knowledgepixels.com/'],
});

// Fetch a nanopublication in Trig format
const trig = await client.fetchNanopub(
  'https://w3id.org/np/RAO0soO0mUWTqqMaz1QcGbdIt90MJ55RXJck8w8wGGc0U'
);
console.log(trig);

// Fetch a nanopublication in JSON-LD
const jsonld = await client.fetchNanopub(
  'https://w3id.org/np/RAO0soO0mUWTqqMaz1QcGbdIt90MJ55RXJck8w8wGGc0U',
  'jsonld'
);
console.log(jsonld);

// Run a text search
for await (const np of client.findNanopubsWithText('example search')) {
  console.log(np);
}

// Run a pattern search
for await (const np of client.findNanopubsWithPattern(
  'http://www.w3.org/2002/07/owl#Thing',
  undefined,
  undefined
)) {
  console.log(np);
}

// Find "things" (concepts)
for await (const thing of client.findThings(
  'http://www.w3.org/2002/07/owl#Class'
)) {
  console.log(thing);
}

// Run a query template
for await (const row of client.runQueryTemplate(
  'RAOGCU2nQzZ0aE2iXwJ20jJtnZsjVR0pfFg0qlSxYtBIA/get-news-content',
  { resource: 'https://w3id.org/spaces/knowledgepixels' }
)) {
  console.log(row);
}
```

## Security

### Signature verification proves consistency, not authenticity

A successful `hasValidSignature()` / `verifySignature()` result proves only that
a nanopublication is **internally self-consistent** and signed by the public key
**embedded in the document itself**. It does **not** prove the nanopublication
came from any particular person or service — the public key and the `signedBy`
ORCID are self-asserted, and anyone can produce a fully valid nanopublication
signed with their own key.

To authenticate a signer, compare against a key/ORCID you trust out of band:

```ts
import { verifySignature } from '@nanopub/nanopub-js';

const result = await verifySignature(trig, {
  expectedPublicKey: trustedPublicKeyBase64, // base64 SPKI you already trust
  expectedOrcid: 'https://orcid.org/0000-0002-1234-5678',
});
// result.valid === true only if the signature is valid AND matches the pins.
```

### Network requests target caller-supplied URLs (SSRF)

`fetchNanopub(uri)`, `publish(server)`, and the `NanopubClient` `endpoints`
accept arbitrary URLs and will request whatever you pass them. If any of those
values can originate from untrusted input, your application is responsible for
validating them — restrict the scheme to `https:` and block requests to
loopback, link-local (`169.254.0.0/16`), and other internal address ranges to
avoid server-side request forgery. All requests use a default 30s timeout
(configurable via the `timeout` option) but no response-size cap.

## License

This project is licensed under the [MIT License](./LICENSE).
