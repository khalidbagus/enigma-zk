import { describe, expect, it } from 'vitest';
import { runBb84Experiment, runSinglePhotonRound } from './bb84';
import { applyPauliOperator, expectedPauliBb84Qber } from './channel';
import { bornProbabilityPlus, measureState } from './measurement';
import { estimateParameters, MIN_QBER_SAMPLE_SIZE } from './parameterEstimation';
import {
  asymptoticSecretFraction,
  binaryEntropy,
  MIN_AES256_SECRET_BITS,
  toeplitzUniversalHash,
} from './privacyAmplification';
import { createSeededRandomSource } from './random';
import { siftRounds } from './sifting';
import {
  BB84_STATES,
  decodeState,
  encodeState,
  mathBlochToModelLocal,
  stateToBlochVector,
} from './states';

describe('BB84 states & mathematical-to-model Bloch coordinates', () => {
  it('encodes and decodes canonical H, V, D, A states accurately', () => {
    expect(encodeState(0, 'Z')).toBe('H');
    expect(encodeState(1, 'Z')).toBe('V');
    expect(encodeState(0, 'X')).toBe('D');
    expect(encodeState(1, 'X')).toBe('A');

    expect(decodeState('H')).toEqual({ bit: 0, basis: 'Z' });
    expect(decodeState('V')).toEqual({ bit: 1, basis: 'Z' });
    expect(decodeState('D')).toEqual({ bit: 0, basis: 'X' });
    expect(decodeState('A')).toEqual({ bit: 1, basis: 'X' });
    expect(BB84_STATES.H.bloch).toEqual({ x: 0, y: 0, z: 1 });
    expect(BB84_STATES.A.bloch).toEqual({ x: -1, y: 0, z: 0 });
  });

  it('maps mathematical Bloch axes onto glTF model-local axes cleanly', () => {
    expect(mathBlochToModelLocal(stateToBlochVector('H'))).toEqual({ x: 0, y: 1, z: -0 });
    expect(mathBlochToModelLocal(stateToBlochVector('V'))).toEqual({ x: 0, y: -1, z: -0 });
    expect(mathBlochToModelLocal(stateToBlochVector('D'))).toEqual({ x: 1, y: 0, z: -0 });
    expect(mathBlochToModelLocal(stateToBlochVector('A'))).toEqual({ x: -1, y: 0, z: -0 });
  });
});

describe('Born-rule measurement & state collapse', () => {
  it('gives deterministic 1.0/0.0 outcomes on matching bases and 0.5 on conjugate bases', () => {
    expect(bornProbabilityPlus(stateToBlochVector('H'), 'Z')).toBe(1);
    expect(bornProbabilityPlus(stateToBlochVector('V'), 'Z')).toBe(0);
    expect(bornProbabilityPlus(stateToBlochVector('D'), 'X')).toBe(1);
    expect(bornProbabilityPlus(stateToBlochVector('A'), 'X')).toBe(0);

    expect(bornProbabilityPlus(stateToBlochVector('H'), 'X')).toBeCloseTo(0.5, 6);
    expect(bornProbabilityPlus(stateToBlochVector('D'), 'Z')).toBeCloseTo(0.5, 6);
  });

  it('collapses state onto measured eigenstate and yields ~50% distribution on mismatched bases', () => {
    const rng = createSeededRandomSource(101);
    let zeros = 0;
    const trials = 1000;
    for (let i = 0; i < trials; i++) {
      const outcome = measureState(stateToBlochVector('H'), 'X', rng);
      expect(['D', 'A']).toContain(outcome.collapsedState);
      if (outcome.bit === 0) {
        expect(outcome.collapsedState).toBe('D');
        zeros++;
      } else {
        expect(outcome.collapsedState).toBe('A');
      }
    }
    expect(zeros / trials).toBeGreaterThan(0.43);
    expect(zeros / trials).toBeLessThan(0.57);
  });

  it('applies Pauli X/Y/Z symmetries to Z and X eigenstates accurately', () => {
    expect(applyPauliOperator(stateToBlochVector('H'), 'X')).toEqual({ x: 0, y: -0, z: -1 });
    expect(applyPauliOperator(stateToBlochVector('H'), 'Z')).toEqual({ x: -0, y: -0, z: 1 });
    expect(applyPauliOperator(stateToBlochVector('D'), 'X')).toEqual({ x: 1, y: -0, z: -0 });
    expect(applyPauliOperator(stateToBlochVector('D'), 'Z')).toEqual({ x: -1, y: -0, z: 0 });
  });
});

describe('BB84 protocol pipeline, Eve intercept-resend & Pauli noise', () => {
  it('converges near 0% QBER and ~50% basis agreement with Eve OFF and 0% noise', () => {
    const rng = createSeededRandomSource(42);
    const res = runBb84Experiment({ roundCount: 512, eveEnabled: false, channelNoise: 0 }, rng);

    expect(res.sifting.authenticatedClassicalChannelAssumed).toBe(true);
    expect(res.sifting.basisAgreementRate).toBeGreaterThan(0.42);
    expect(res.sifting.basisAgreementRate).toBeLessThan(0.58);
    expect(res.estimation.status).toBe('accepted');
    expect(res.estimation.qber).toBe(0);
    expect(res.privacy.status).toBe('extracted');
    // Alice and Bob remaining sifted bits must agree 100%
    expect(res.estimation.remainingAliceBits).toEqual(res.estimation.remainingBobBits);
  });

  it('exposes Eve intercept-resend with ~25% sifted QBER convergence and >= 11% abort', () => {
    const rng = createSeededRandomSource(99);
    const res = runBb84Experiment({ roundCount: 4000, eveEnabled: true, channelNoise: 0 }, rng);

    const qber = res.estimation.qber!;
    expect(qber).toBeGreaterThan(0.20);
    expect(qber).toBeLessThan(0.30);
    const totalSiftedErrors = res.sifting.siftedRounds.filter((r) => r.bitError).length;
    expect(totalSiftedErrors / res.sifting.siftedRounds.length).toBeCloseTo(0.25, 1);
    expect(res.estimation.status).toBe('aborted');
    expect(res.privacy.status).toBe('aborted_qber');
    expect(res.privacy.keyBytes).toBeNull();
    expect(res.privacy.aes256Eligible).toBe(false);
  });

  it('tracks Pauli noise QBER near 2p/3 without Eve across 0%, 5%, 15%, 25%', () => {
    for (const noise of [0, 0.05, 0.15, 0.25] as const) {
      const rng = createSeededRandomSource(777 + Math.round(noise * 100));
      const res = runBb84Experiment(
        { roundCount: 1500, eveEnabled: false, channelNoise: noise },
        rng
      );
      const expected = expectedPauliBb84Qber(noise);
      const totalSiftedErrors = res.sifting.siftedRounds.filter((r) => r.bitError).length;
      const empiricalFullQber = totalSiftedErrors / res.sifting.siftedRounds.length;
      expect(empiricalFullQber).toBeCloseTo(expected, 1);
      expect(res.expectedNoiseQberWithoutEve).toBeCloseTo(expected, 6);
    }
  });

  it('strictly excludes QBER sample rounds from remaining secret key bits and handles insufficient data', () => {
    const rng = createSeededRandomSource(555);
    const smallRounds = Array.from({ length: 4 }, (_, i) =>
      runSinglePhotonRound(
        i,
        {
          eveEnabled: false,
          channelNoise: 0,
          forcedAliceBasis: 'Z',
          forcedBobBasis: i < 3 ? 'Z' : 'X',
        },
        rng
      )
    );
    const sifted = siftRounds(smallRounds);
    expect(sifted.siftedRounds.length).toBe(3);

    const estInsuff = estimateParameters(sifted.siftedRounds, rng);
    expect(estInsuff.status).toBe('insufficient_data');
    expect(estInsuff.qber).toBeNull();
    expect(estInsuff.remainingAliceBits).toEqual([]);

    const enoughRounds = Array.from({ length: 20 }, (_, i) =>
      runSinglePhotonRound(
        i,
        {
          eveEnabled: false,
          channelNoise: 0,
          forcedAliceBasis: 'Z',
          forcedBobBasis: 'Z',
        },
        rng
      )
    );
    const estOk = estimateParameters(enoughRounds, rng, 0.3, 0.11);
    expect(estOk.sampleSize).toBeGreaterThanOrEqual(MIN_QBER_SAMPLE_SIZE);
    expect(estOk.remainingAliceBits.length + estOk.sampleSize).toBe(20);
    // Ensure disjoint index sets
    const sampleSet = new Set(estOk.sampleIndicesInSifted);
    expect(sampleSet.size).toBe(estOk.sampleSize);
  });

  it('computes binary entropy, Toeplitz hashing, and enforces 320-bit AES gate', () => {
    expect(binaryEntropy(0)).toBe(0);
    expect(binaryEntropy(0.5)).toBeCloseTo(1, 6);
    expect(asymptoticSecretFraction(0)).toBe(1);
    expect(asymptoticSecretFraction(0.11)).toBeCloseTo(0, 2);

    const out = toeplitzUniversalHash([1, 0, 1, 1, 0, 1], 3, [1, 1, 0, 1, 0, 1, 1, 0]);
    expect(out).toHaveLength(3);
    out.forEach((b) => expect([0, 1]).toContain(b));

    const smallRes = runBb84Experiment(
      { roundCount: 64, eveEnabled: false, channelNoise: 0 },
      createSeededRandomSource(12)
    );
    expect(smallRes.privacy.estimatedSecretBits).toBeLessThan(MIN_AES256_SECRET_BITS);
    expect(smallRes.privacy.aes256Eligible).toBe(false);
    expect(smallRes.privacy.keyBytes).toBeNull();

    const fullRes = runBb84Experiment(
      { roundCount: 2048, eveEnabled: false, channelNoise: 0 },
      createSeededRandomSource(12)
    );
    expect(fullRes.privacy.estimatedSecretBits).toBeGreaterThanOrEqual(MIN_AES256_SECRET_BITS);
    expect(fullRes.privacy.aes256Eligible).toBe(true);
    expect(fullRes.privacy.keyBytes?.byteLength).toBe(32);
  });
});
