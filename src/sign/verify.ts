import { getCryptoAdapter } from './crypto';
import { parse } from '../serialize';
import { Store } from 'n3';
import { normalizeDataset } from './utils';
import { makeTrusty } from './trusty';
import { NPX, NP } from '../vocab';
import { detectNanopubBaseUri } from './sign';

export type VerificationResult =
  | { valid: true }
  | {
      valid: false;
      reason:
        | 'hash_mismatch'
        | 'signature_invalid'
        | 'multiple_signatures'
        | 'signature_not_in_pubinfo'
        | 'public_key_mismatch'
        | 'orcid_mismatch';
    };

export interface VerifyOptions {
  /** If set, the embedded public key (base64 SPKI) must equal this exactly. */
  expectedPublicKey?: string;
  /** If set, the npx:signedBy ORCID must be present and equal this exactly. */
  expectedOrcid?: string;
}

/**
 * Verify a nanopub's trusty hash and RSA signature.
 *
 * SECURITY: a `{ valid: true }` result proves only that the document is
 * internally self-consistent and signed by *the key embedded in it* — it does
 * NOT prove the nanopub came from any particular party. The public key and the
 * `signedBy` ORCID are self-asserted; an attacker can produce a fully valid
 * nanopub with their own key and any ORCID. To authenticate a signer, pass
 * `expectedPublicKey` and/or `expectedOrcid`, or compare them yourself against
 * a value you trust out of band.
 */
export async function verifySignature(
  trig: string,
  opts: VerifyOptions = {},
): Promise<VerificationResult> {
  const quads = parse(trig, 'trig');
  const dataset = new Store(quads);

  // Reject documents carrying more than one signature node, in any graph: a
  // signature smuggled outside pubinfo would otherwise be silently ignored.
  const allSigQuads = dataset.getQuads(null, NPX('hasSignature'), null, null);
  if (allSigQuads.length === 0) throw new Error('No signature found');
  if (allSigQuads.length > 1) {
    return { valid: false, reason: 'multiple_signatures' };
  }
  const sigQuad = allSigQuads[0];

  // The signature must live in the publication-info graph (per the nanopub
  // spec). Detect that graph from the head declaration when present.
  const pubinfoDecl = dataset.getQuads(
    null,
    NP('hasPublicationInfo'),
    null,
    null,
  )[0];
  const pubinfoGraph = pubinfoDecl?.object;
  if (pubinfoGraph && sigQuad.graph.value !== pubinfoGraph.value) {
    return { valid: false, reason: 'signature_not_in_pubinfo' };
  }

  const sigNode = sigQuad.subject;
  const signature = sigQuad.object.value;

  const pubKeyQuad = dataset.getQuads(sigNode, NPX('hasPublicKey'), null, null)[0];
  if (!pubKeyQuad) throw new Error('No public key found');
  const publicKeyBase64 = pubKeyQuad.object.value;

  const targetQuad = dataset.getQuads(sigNode, NPX('hasSignatureTarget'), null, null)[0];
  if (!targetQuad) throw new Error('No signature target found');
  const nanopubUri = targetQuad.object.value;

  const { trustyBase } = detectNanopubBaseUri(dataset);

  // Check 1: trusty hash. Compare the artifact code exactly rather than with
  // endsWith, which would accept any URI that merely ends with the hash.
  const normalizedForHash = normalizeDataset(dataset, nanopubUri, trustyBase);
  const computedHash = await makeTrusty(normalizedForHash);
  const artifactCode = nanopubUri.replace(/[/#]$/, '').split(/[/#]/).pop() ?? '';
  if (artifactCode !== computedHash) {
    return { valid: false, reason: 'hash_mismatch' };
  }

  // Check 2: cryptographic signature over the dataset minus the signature triple.
  dataset.removeQuad(sigQuad);
  const normalized = normalizeDataset(dataset, nanopubUri, trustyBase);
  const adapter = await getCryptoAdapter();
  const sigValid = await adapter.verify(normalized, signature, publicKeyBase64);
  if (!sigValid) {
    return { valid: false, reason: 'signature_invalid' };
  }

  // Check 3 (optional): pin the signer identity. Without these, a valid result
  // is self-consistency only — see the SECURITY note above.
  if (opts.expectedPublicKey && opts.expectedPublicKey !== publicKeyBase64) {
    return { valid: false, reason: 'public_key_mismatch' };
  }
  if (opts.expectedOrcid) {
    const signedByQuad = dataset.getQuads(sigNode, NPX('signedBy'), null, null)[0];
    if (!signedByQuad || signedByQuad.object.value !== opts.expectedOrcid) {
      return { valid: false, reason: 'orcid_mismatch' };
    }
  }

  return { valid: true };
}
