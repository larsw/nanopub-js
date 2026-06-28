import { describe, it, expect, vi } from 'vitest';
import { generateKeyPairSync } from 'crypto';
import { NanopubClient } from '../src/client';
import { Nanopub } from '../src/nanopub';
import type { Transport } from '../src/types/types';
import { DataFactory, Quad } from 'n3';
import { createNanopubGraphs } from '../src/utils';
import { DEFAULT_NANOPUB_URI } from '../src/constants';

const { namedNode, quad } = DataFactory;

// A test that the HTTP seam is honoured: the injected transport is used and
// the global fetch is never touched. We deliberately make global.fetch throw
// so any accidental fall-through fails loudly.
function makeKey(): string {
  const { privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  return privateKey
    .replace('-----BEGIN PRIVATE KEY-----', '')
    .replace('-----END PRIVATE KEY-----', '')
    .replace(/\r?\n|\r/g, '');
}

describe('HTTP transport seam', () => {
  it('NanopubClient uses the injected transport, not global fetch', async () => {
    const realGlobal = globalThis.fetch;
    globalThis.fetch = (() => {
      throw new Error('global fetch must not be called');
    }) as typeof fetch;

    try {
      const fake = vi.fn<Transport>().mockResolvedValue({
        ok: true,
        json: async () => ({ results: { bindings: [] } }),
      } as Response);

      const client = new NanopubClient({
        endpoints: ['https://injected.example/'],
        fetch: fake,
      });

      const drained: unknown[] = [];
      for await (const row of client.runQueryTemplate('SOMEID/some-query')) {
        drained.push(row);
      }

      expect(fake).toHaveBeenCalledTimes(1);
      expect(fake.mock.calls[0][0]).toContain('https://injected.example/');
    } finally {
      globalThis.fetch = realGlobal;
    }
  });

  it('Nanopub.publish honours the method-level transport override', async () => {
    const { npNode, assertionGraph, provenanceGraph, pubinfoGraph } =
      createNanopubGraphs(DEFAULT_NANOPUB_URI);

    const assertion: Quad[] = [
      quad(
        namedNode('http://example.org/s'),
        namedNode('http://example.org/p'),
        namedNode('http://example.org/o'),
        assertionGraph,
      ),
    ];
    void provenanceGraph;
    void pubinfoGraph;
    void npNode;

    const np = new Nanopub({
      assertion,
      options: {
        name: 'transport test',
        orcid: 'https://orcid.org/0000-0000-0000-0000',
        privateKey: makeKey(),
      },
    });

    const captured: { url: string; body: string }[] = [];
    const fake: Transport = async (url, init) => {
      captured.push({ url: url as string, body: init?.body as string });
      return { ok: true, text: async () => '' } as Response;
    };

    const { server } = await np.publish('https://injected.registry/np/', {
      fetch: fake,
    });

    expect(server).toBe('https://injected.registry/np/');
    expect(captured).toHaveLength(1);
    expect(captured[0].url).toBe('https://injected.registry/np/');
    expect(captured[0].body).toContain('https://w3id.org/np/'); // signed trusty URI
  });
});
