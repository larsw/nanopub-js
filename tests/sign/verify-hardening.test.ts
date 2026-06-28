import { describe, it, expect, beforeAll } from 'vitest';
import { generateKeyPairSync } from 'crypto';
import { sign } from '../../src/sign/sign';
import { verifySignature } from '../../src/sign/verify';
import { getCryptoAdapter } from '../../src/sign/crypto';

const ORCID = 'https://orcid.org/0000-0002-1234-5678';

const MINIMAL_TRIG = `\
@prefix this: <http://purl.org/nanopub/temp/np/>.
@prefix sub: <http://purl.org/nanopub/temp/np/>.
@prefix np: <http://www.nanopub.org/nschema#>.
@prefix npx: <http://purl.org/nanopub/x/>.

sub:Head {
  <http://purl.org/nanopub/temp/np> a np:Nanopublication;
    np:hasAssertion sub:assertion;
    np:hasProvenance sub:provenance;
    np:hasPublicationInfo sub:pubinfo
}
sub:assertion {
  <http://example.org/s> <http://example.org/p> <http://example.org/o>
}
sub:provenance {
  sub:assertion <http://purl.org/dc/terms/created> "2024-01-01T00:00:00Z"^^<http://www.w3.org/2001/XMLSchema#dateTime>
}
sub:pubinfo {
  <http://purl.org/nanopub/temp/np> <http://purl.org/dc/terms/creator> <https://orcid.org/0000-0000-0000-0000>
}
`;

let signedRdf: string;
let publicKeyBase64: string;

beforeAll(async () => {
  const { privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const privateKeyBase64 = privateKey
    .replace('-----BEGIN PRIVATE KEY-----', '')
    .replace('-----END PRIVATE KEY-----', '')
    .replace(/\r?\n|\r/g, '');

  publicKeyBase64 = await (await getCryptoAdapter()).extractPublicKey(privateKeyBase64);
  ({ signedRdf } = await sign(MINIMAL_TRIG, privateKeyBase64, ORCID));
});

describe('verifySignature() identity pinning', () => {
  it('accepts a matching expectedPublicKey', async () => {
    const r = await verifySignature(signedRdf, { expectedPublicKey: publicKeyBase64 });
    expect(r.valid).toBe(true);
  });

  it('rejects a mismatched expectedPublicKey', async () => {
    const r = await verifySignature(signedRdf, { expectedPublicKey: 'NOTTHEKEY' });
    expect(r.valid).toBe(false);
    if (!r.valid) expect(r.reason).toBe('public_key_mismatch');
  });

  it('accepts a matching expectedOrcid', async () => {
    const r = await verifySignature(signedRdf, { expectedOrcid: ORCID });
    expect(r.valid).toBe(true);
  });

  it('rejects a mismatched expectedOrcid', async () => {
    const r = await verifySignature(signedRdf, {
      expectedOrcid: 'https://orcid.org/0000-0000-0000-0001',
    });
    expect(r.valid).toBe(false);
    if (!r.valid) expect(r.reason).toBe('orcid_mismatch');
  });
});

describe('verifySignature() structural hardening', () => {
  it('rejects a document carrying more than one signature', async () => {
    const trig = `\
@prefix np: <http://www.nanopub.org/nschema#>.
@prefix npx: <http://purl.org/nanopub/x/>.
<https://w3id.org/np/RAtest/Head> {
  <https://w3id.org/np/RAtest> a np:Nanopublication;
    np:hasPublicationInfo <https://w3id.org/np/RAtest/pubinfo>
}
<https://w3id.org/np/RAtest/pubinfo> {
  <https://w3id.org/np/RAtest/sig> npx:hasSignature "a", "b";
    npx:hasPublicKey "k";
    npx:hasSignatureTarget <https://w3id.org/np/RAtest>
}
`;
    const r = await verifySignature(trig);
    expect(r.valid).toBe(false);
    if (!r.valid) expect(r.reason).toBe('multiple_signatures');
  });

  it('rejects a signature that lives outside the pubinfo graph', async () => {
    const trig = `\
@prefix np: <http://www.nanopub.org/nschema#>.
@prefix npx: <http://purl.org/nanopub/x/>.
<https://w3id.org/np/RAtest/Head> {
  <https://w3id.org/np/RAtest> a np:Nanopublication;
    np:hasPublicationInfo <https://w3id.org/np/RAtest/pubinfo>
}
<https://w3id.org/np/RAtest/assertion> {
  <https://w3id.org/np/RAtest/sig> npx:hasSignature "a";
    npx:hasPublicKey "k";
    npx:hasSignatureTarget <https://w3id.org/np/RAtest>
}
`;
    const r = await verifySignature(trig);
    expect(r.valid).toBe(false);
    if (!r.valid) expect(r.reason).toBe('signature_not_in_pubinfo');
  });
});
