import { sha256 } from '@noble/hashes/sha2.js';
import { equalBytes, randomBytes as nobleRandomBytes } from '@noble/post-quantum/utils.js';

export function getSecureRandomBytes(length: number): Uint8Array {
  if (!Number.isInteger(length) || length < 0) {
    throw new RangeError(`Expected non-negative integer byte length, got ${length}`);
  }
  const c = globalThis.crypto;
  if (c && typeof c.getRandomValues === 'function') {
    const out = new Uint8Array(length);
    c.getRandomValues(out);
    return out;
  }
  return new Uint8Array(nobleRandomBytes(length));
}

export function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

export function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(hex)) {
    throw new Error('Invalid hex string');
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/**
 * Computes an explicit public SHA-256 truncated fingerprint string (never reveals key bytes).
 */
export function fingerprintBytes(bytes: Uint8Array, groups = 2): string {
  const digest = sha256(bytes);
  const parts: string[] = [];
  for (let g = 0; g < groups; g++) {
    const offset = g * 2;
    const hex =
      digest[offset].toString(16).padStart(2, '0') +
      digest[offset + 1].toString(16).padStart(2, '0');
    parts.push(hex.toUpperCase());
  }
  return parts.join(' ');
}

export function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.byteLength !== b.byteLength) return false;
  return equalBytes(a, b);
}

/**
 * Best-effort overwrites mutable byte buffers in JS memory on reset/release.
 * Note: JavaScript GC may still retain prior engine copies; never claims hardware wipe.
 */
export function zeroize(buf: Uint8Array | null | undefined): void {
  if (!buf) return;
  buf.fill(0);
}

export function createSessionId(prefix: string): string {
  const rnd = bytesToHex(getSecureRandomBytes(8));
  return `${prefix}-${rnd}`;
}

/**
 * Deterministic PRNG strictly for isolated educational toy math examples and tests.
 * Never used for real ML-KEM, ML-DSA, or AES randomness.
 */
export function createDeterministicToyPrng(seed: number): () => number {
  let s = seed >>> 0 || 0x6d2b79f5;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
