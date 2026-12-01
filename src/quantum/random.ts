import type { Basis, Bit } from './types';

export interface RandomSource {
  readonly sourceKind: 'web_crypto_csprng' | 'deterministic_prng';
  nextUint32(): number;
  nextFloat(): number;
  nextInt(maxExclusive: number): number;
  nextBit(): Bit;
  nextBasis(): Basis;
  nextBytes(length: number): Uint8Array;
}

const UINT32_RANGE = 0x1_0000_0000;

function getCryptoApi(): Crypto {
  const c = globalThis.crypto;
  if (!c || typeof c.getRandomValues !== 'function') {
    throw new Error('Browser CSPRNG (crypto.getRandomValues) is unavailable.');
  }
  return c;
}

/**
 * Unbiased integer sampling via rejection sampling to avoid modulo bias.
 */
function sampleUnbiasedInt(nextUint32: () => number, maxExclusive: number): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
    throw new Error(`maxExclusive must be a positive integer, received ${maxExclusive}`);
  }
  if (maxExclusive === 1) return 0;

  const limit = Math.floor(UINT32_RANGE / maxExclusive) * maxExclusive;
  while (true) {
    const candidate = nextUint32();
    if (candidate < limit) {
      return candidate % maxExclusive;
    }
  }
}

/**
 * Production randomness backed strictly by crypto.getRandomValues().
 * Represents browser software CSPRNG entropy (not a physical hardware QRNG).
 */
export function createCryptoRandomSource(): RandomSource {
  const buffer = new Uint32Array(256);
  let cursor = buffer.length;

  const nextUint32 = (): number => {
    if (cursor >= buffer.length) {
      getCryptoApi().getRandomValues(buffer);
      cursor = 0;
    }
    const value = buffer[cursor] >>> 0;
    cursor += 1;
    return value;
  };

  return {
    sourceKind: 'web_crypto_csprng',
    nextUint32,
    nextFloat: () => nextUint32() / UINT32_RANGE,
    nextInt: (maxExclusive: number) => sampleUnbiasedInt(nextUint32, maxExclusive),
    nextBit: () => (sampleUnbiasedInt(nextUint32, 2) === 1 ? 1 : 0),
    nextBasis: () => (sampleUnbiasedInt(nextUint32, 2) === 0 ? 'Z' : 'X'),
    nextBytes: (length: number) => {
      const out = new Uint8Array(length);
      if (length > 0) {
        getCryptoApi().getRandomValues(out);
      }
      return out;
    },
  };
}

/**
 * Deterministic Mulberry32 PRNG for reproducible automated tests.
 */
export function createSeededRandomSource(seed = 20261130): RandomSource {
  let state = seed >>> 0;

  const nextUint32 = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };

  return {
    sourceKind: 'deterministic_prng',
    nextUint32,
    nextFloat: () => nextUint32() / UINT32_RANGE,
    nextInt: (maxExclusive: number) => sampleUnbiasedInt(nextUint32, maxExclusive),
    nextBit: () => (sampleUnbiasedInt(nextUint32, 2) === 1 ? 1 : 0),
    nextBasis: () => (sampleUnbiasedInt(nextUint32, 2) === 0 ? 'Z' : 'X'),
    nextBytes: (length: number) => {
      const out = new Uint8Array(length);
      for (let i = 0; i < length; i++) {
        out[i] = nextUint32() & 0xff;
      }
      return out;
    },
  };
}
