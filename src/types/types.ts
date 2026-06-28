import type { Quad } from '@rdfjs/types';

/**
 * The HTTP seam. A fetch-shaped function the library uses for every network
 * call, so callers (and tests) can substitute their own. Defaults to the
 * global `fetch`.
 */
export type Transport = (
  url: string,
  init?: RequestInit,
) => Promise<Response>;

export interface Profile {
  id: string;
  privateKey?: string;
  publicKey?: string;
}

export interface NanopubOptions {
  attribution?: string;
  provenance?: string;
  derivation?: string;
  timestamp?: Date;
  server?: string;

  privateKey?: string;
  name?: string;
  orcid?: string;
  email?: string;

  /** HTTP transport used by publish(). Defaults to the global fetch. */
  fetch?: Transport;
}

export interface ValidationOptions {
  shaclShapes?: Quad[] | string;
}

export interface ValidationResult {
  structureValid: boolean;
  signatureValid: boolean;
  shaclValid?: boolean;
  errors?: string[];
}

export interface NanopubData {
  assertion: Quad[];
  provenance: Quad[];
  pubinfo: Quad[];
  head: Quad[];
  signature?: string;
  sourceUri?: string;
}

export interface QueryTextOptions {
  text: string;
  limit?: number;
  offset?: number;
}

export interface QueryTemplateOptions {
  template: string;
  params?: Record<string, unknown>;
  limit?: number;
  offset?: number;
}

export interface QuerySPARQLOptions {
  sparql: string;
  limit?: number;
  offset?: number;
}

export type QueryOptions = QueryTextOptions | QueryTemplateOptions | QuerySPARQLOptions;

export type SparqlBindingValue = {
  type: string;
  value: string;
  'xml:lang'?: string;
  datatype?: string;
};

export type SparqlBinding = Record<string, SparqlBindingValue>;

export type SparqlJsonResult = {
  head: { vars: string[] };
  results: { bindings: SparqlBinding[] };
};