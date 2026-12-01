import type { RandomSource } from './random';
import type {
  Bit,
  ParameterEstimationResult,
  PrivacyAmplificationResult,
} from './types';

/** 256-bit AES key + 64-bit reserve required for optional educational AES-256-GCM bridge */
export const MIN_AES256_SECRET_BITS = 320;
export const AES256_KEY_BITS = 256;

export function binaryEntropy(q: number): number {
  if (q <= 0 || q >= 1) return 0;
  return -q * Math.log2(q) - (1 - q) * Math.log2(1 - q);
}

/**
 * Educational asymptotic BB84 secret-key fraction estimate:
 * r = max(0, 1 - 2 * h2(QBER))
 */
export function asymptoticSecretFraction(qber: number): number {
  const h2 = binaryEntropy(qber);
  return Math.max(0, 1 - 2 * h2);
}

/**
 * 2-universal Toeplitz matrix hashing over GF(2): y = T * x (mod 2).
 * Matrix T has dimensions m x n (m = outputLength, n = inputBits.length),
 * specified by (n + m - 1) uniform random seed bits.
 */
export function toeplitzUniversalHash(
  inputBits: readonly Bit[],
  outputLength: number,
  seedBits: readonly Bit[]
): Bit[] {
  const n = inputBits.length;
  const m = Math.max(0, outputLength);
  if (m === 0 || n === 0) return [];
  const requiredSeed = n + m - 1;
  if (seedBits.length < requiredSeed) {
    throw new Error(
      `Toeplitz hash requires at least ${requiredSeed} seed bits, received ${seedBits.length}.`
    );
  }

  const out: Bit[] = new Array<Bit>(m);
  for (let row = 0; row < m; row++) {
    let acc = 0;
    const base = row;
    for (let col = 0; col < n; col++) {
      // Standard Toeplitz diagonal indexing: T[row, col] = seed[row + (n - 1 - col)]
      acc ^= seedBits[base + (n - 1 - col)] & inputBits[col];
    }
    out[row] = acc === 1 ? 1 : 0;
  }
  return out;
}

export function bitsToBytes(bits: readonly Bit[]): Uint8Array {
  const byteLen = Math.floor(bits.length / 8);
  const bytes = new Uint8Array(byteLen);
  for (let b = 0; b < byteLen; b++) {
    let val = 0;
    for (let k = 0; k < 8; k++) {
      val = (val << 1) | bits[b * 8 + k];
    }
    bytes[b] = val;
  }
  return bytes;
}

export function bitsToHex(bits: readonly Bit[]): string {
  if (bits.length === 0) return '';
  let hex = '';
  for (let i = 0; i < bits.length; i += 4) {
    let nibble = 0;
    for (let k = 0; k < 4; k++) {
      nibble = (nibble << 1) | (bits[i + k] ?? 0);
    }
    hex += nibble.toString(16).toUpperCase();
  }
  return hex;
}

/**
 * Runs educational Toeplitz universal-hash privacy amplification bounded by
 * the asymptotic secret-material estimate after excluding revealed sample bits.
 */
export function runPrivacyAmplification(
  estimation: ParameterEstimationResult,
  rng: RandomSource
): PrivacyAmplificationResult {
  const inputBitCount = estimation.remainingAliceBits.length;

  if (estimation.status === 'insufficient_data' || estimation.qber === null) {
    return {
      status: 'insufficient_data',
      inputBitCount,
      qber: null,
      binaryEntropy: null,
      secretFraction: 0,
      estimatedSecretBits: 0,
      extractedBits: [],
      extractedHexPreview: '',
      toeplitzSeedLength: 0,
      aes256Eligible: false,
      keyBytes: null,
      methodNote: 'Insufficient sifted data for QBER parameter estimation; no key extracted.',
    };
  }

  const h2 = binaryEntropy(estimation.qber);
  const secretFraction = asymptoticSecretFraction(estimation.qber);
  const estimatedSecretBits = Math.floor(inputBitCount * secretFraction);

  if (estimation.status === 'aborted') {
    return {
      status: 'aborted_qber',
      inputBitCount,
      qber: estimation.qber,
      binaryEntropy: h2,
      secretFraction,
      estimatedSecretBits: 0,
      extractedBits: [],
      extractedHexPreview: '',
      toeplitzSeedLength: 0,
      aes256Eligible: false,
      keyBytes: null,
      methodNote: 'Experiment aborted due to QBER >= 11% threshold; privacy amplification blocked.',
    };
  }

  if (estimatedSecretBits <= 0 || inputBitCount <= 0) {
    return {
      status: 'insufficient_entropy',
      inputBitCount,
      qber: estimation.qber,
      binaryEntropy: h2,
      secretFraction,
      estimatedSecretBits: 0,
      extractedBits: [],
      extractedHexPreview: '',
      toeplitzSeedLength: 0,
      aes256Eligible: false,
      keyBytes: null,
      methodNote:
        'Estimated extractable secret bits <= 0 under r = max(0, 1 - 2 h2(QBER)); increase batch size or reduce noise.',
    };
  }

  // Extract output bounded strictly by estimatedSecretBits (capped at 512 bits for fast browser demo)
  const outputLength = Math.min(estimatedSecretBits, inputBitCount, 512);
  const seedLength = inputBitCount + outputLength - 1;
  const seedBits: Bit[] = new Array<Bit>(seedLength);
  for (let i = 0; i < seedLength; i++) {
    seedBits[i] = rng.nextBit();
  }

  // Educational assumption: remaining bits are reconciled via an ideal classical error-correction step
  const extractedBits = toeplitzUniversalHash(estimation.remainingAliceBits, outputLength, seedBits);
  const aes256Eligible = estimatedSecretBits >= MIN_AES256_SECRET_BITS && extractedBits.length >= AES256_KEY_BITS;
  const keyBytes = aes256Eligible ? bitsToBytes(extractedBits.slice(0, AES256_KEY_BITS)) : null;

  return {
    status: 'extracted',
    inputBitCount,
    qber: estimation.qber,
    binaryEntropy: h2,
    secretFraction,
    estimatedSecretBits,
    extractedBits,
    extractedHexPreview: bitsToHex(extractedBits.slice(0, 64)),
    toeplitzSeedLength: seedLength,
    aes256Eligible,
    keyBytes,
    methodNote: aes256Eligible
      ? `Toeplitz 2-universal hash extracted ${outputLength} bits (from ${estimatedSecretBits} estimated secret bits >= 320 minimum for AES-256 demo).`
      : `Toeplitz 2-universal hash extracted ${outputLength} demo bits, but ${estimatedSecretBits} estimated secret bits < ${MIN_AES256_SECRET_BITS} required for AES-256 demo.`,
  };
}
