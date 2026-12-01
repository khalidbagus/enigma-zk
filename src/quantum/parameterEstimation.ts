import type { RandomSource } from './random';
import type { Bit, ParameterEstimationResult, PhotonRoundRecord } from './types';

export const DEFAULT_SAMPLE_RATIO = 0.3;
export const DEFAULT_ABORT_THRESHOLD = 0.11;
export const MIN_QBER_SAMPLE_SIZE = 4;

/**
 * Selects a random public verification sample from sifted rounds (approx. 25-35%,
 * minimum 4 when sufficient sifted bits exist), computes authoritative QBER,
 * and strictly excludes revealed sample bits from remaining secret-key candidates.
 */
export function estimateParameters(
  siftedRounds: readonly PhotonRoundRecord[],
  rng: RandomSource,
  sampleRatio = DEFAULT_SAMPLE_RATIO,
  abortThreshold = DEFAULT_ABORT_THRESHOLD
): ParameterEstimationResult {
  const totalSifted = siftedRounds.length;

  if (totalSifted < MIN_QBER_SAMPLE_SIZE) {
    return {
      status: 'insufficient_data',
      totalSifted,
      sampleIndicesInSifted: [],
      sampleRoundIndices: [],
      sampleSize: 0,
      mismatches: 0,
      qber: null,
      abortThreshold,
      remainingAliceBits: [],
      remainingBobBits: [],
      note:
        totalSifted === 0
          ? 'No sifted rounds yet (0 matching bases).'
          : `Insufficient sifted bits (${totalSifted}/${MIN_QBER_SAMPLE_SIZE} minimum required for parameter estimation).`,
    };
  }

  const clampedRatio = Math.max(0.25, Math.min(0.35, sampleRatio));
  const targetSample = Math.max(
    MIN_QBER_SAMPLE_SIZE,
    Math.min(totalSifted, Math.round(totalSifted * clampedRatio))
  );

  // Unbiased Fisher-Yates partial shuffle via rejection-sampled rng.nextInt
  const indices = Array.from({ length: totalSifted }, (_, i) => i);
  for (let i = 0; i < targetSample; i++) {
    const swapIdx = i + rng.nextInt(totalSifted - i);
    const tmp = indices[i];
    indices[i] = indices[swapIdx];
    indices[swapIdx] = tmp;
  }

  const sampleIndicesInSifted = indices.slice(0, targetSample).sort((a, b) => a - b);
  const sampleIndexSet = new Set<number>(sampleIndicesInSifted);
  const sampleRoundIndices: number[] = [];

  let mismatches = 0;
  for (const sIdx of sampleIndicesInSifted) {
    const r = siftedRounds[sIdx];
    sampleRoundIndices.push(r.roundIndex);
    if (r.aliceBit !== r.bobBit) {
      mismatches += 1;
    }
  }

  const qber = mismatches / targetSample;

  const remainingAliceBits: Bit[] = [];
  const remainingBobBits: Bit[] = [];
  for (let i = 0; i < totalSifted; i++) {
    if (!sampleIndexSet.has(i)) {
      remainingAliceBits.push(siftedRounds[i].aliceBit);
      remainingBobBits.push(siftedRounds[i].bobBit);
    }
  }

  const status = qber >= abortThreshold ? 'aborted' : 'accepted';
  const note =
    status === 'aborted'
      ? `QBER ${(qber * 100).toFixed(1)}% reached/exceeded ${(abortThreshold * 100).toFixed(0)}% illustrative asymptotic abort threshold — key aborted.`
      : `QBER ${(qber * 100).toFixed(1)}% below ${(abortThreshold * 100).toFixed(0)}% illustrative threshold (${remainingAliceBits.length} unrevealed bits retained; educational asymptotic model, not a finite-key proof).`;

  return {
    status,
    totalSifted,
    sampleIndicesInSifted,
    sampleRoundIndices,
    sampleSize: targetSample,
    mismatches,
    qber,
    abortThreshold,
    remainingAliceBits,
    remainingBobBits,
    note,
  };
}
