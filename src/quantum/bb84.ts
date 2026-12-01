import { applyPauliNoise, expectedPauliBb84Qber } from './channel';
import { createBypassEveRecord, performEveInterceptResend } from './eavesdropping';
import { measureState } from './measurement';
import type { RandomSource } from './random';
import { DEFAULT_ABORT_THRESHOLD, DEFAULT_SAMPLE_RATIO, estimateParameters } from './parameterEstimation';
import { runPrivacyAmplification } from './privacyAmplification';
import { siftRounds } from './sifting';
import { encodeState, stateToBlochVector } from './states';
import type {
  Bb84Config,
  Bb84ExperimentResult,
  PhotonRoundRecord,
  QuantumEvent,
} from './types';

export function runSinglePhotonRound(
  roundIndex: number,
  config: Pick<
    Bb84Config,
    'eveEnabled' | 'channelNoise' | 'forcedAliceBit' | 'forcedAliceBasis' | 'forcedBobBasis' | 'forcedEveBasis'
  >,
  rng: RandomSource
): PhotonRoundRecord {
  const aliceBit = config.forcedAliceBit ?? rng.nextBit();
  const aliceBasis = config.forcedAliceBasis ?? rng.nextBasis();
  const preparedState = encodeState(aliceBit, aliceBasis);
  const preparedVector = stateToBlochVector(preparedState);

  // Pre-Eve channel segment (half noise split when Eve intercepts, full noise when bypass)
  let currentVector = preparedVector;
  let pauliErrorPreEve: PhotonRoundRecord['pauliErrorPreEve'] = 'I';
  let pauliErrorPostEve: PhotonRoundRecord['pauliErrorPostEve'] = 'I';

  let eveRecord = createBypassEveRecord();

  if (config.eveEnabled) {
    eveRecord = performEveInterceptResend(currentVector, rng, config.forcedEveBasis);
    currentVector = eveRecord.resentVector ?? currentVector;
    const postNoise = applyPauliNoise(currentVector, config.channelNoise, rng);
    currentVector = postNoise.outputVector;
    pauliErrorPostEve = postNoise.errorApplied;
  } else {
    const preNoise = applyPauliNoise(currentVector, config.channelNoise, rng);
    currentVector = preNoise.outputVector;
    pauliErrorPreEve = preNoise.errorApplied;
  }

  const bobBasis = config.forcedBobBasis ?? rng.nextBasis();
  const bobOutcome = measureState(currentVector, bobBasis, rng);
  const basisMatch = aliceBasis === bobBasis;
  const bitError = basisMatch && aliceBit !== bobOutcome.bit;

  return {
    roundIndex,
    aliceBit,
    aliceBasis,
    preparedState,
    preparedVector,
    eve: eveRecord,
    pauliErrorPreEve,
    pauliErrorPostEve,
    vectorArrivingAtBob: currentVector,
    bobBasis,
    bobBit: bobOutcome.bit,
    bobCollapsedState: bobOutcome.collapsedState,
    bobProbabilityPlus: bobOutcome.probabilityPlus,
    basisMatch,
    bitError,
    revealedInSample: false,
    keptInKey: basisMatch,
  };
}

/**
 * Generates an immutable event timeline for the experiment.
 * For large batches (e.g., 2,048 rounds), emits per-round events for the first
 * 64 rounds (the visible 3D animation/trace window) plus summary protocol events
 * so React/Zustand memory and UI rendering stay fast while preserving 100% of
 * `rounds` math.
 */
export function buildExperimentEvents(
  rounds: readonly PhotonRoundRecord[],
  result: Omit<Bb84ExperimentResult, 'events'>
): QuantumEvent[] {
  const events: QuantumEvent[] = [];
  let nextId = 1;
  const push = (ev: Omit<QuantumEvent, 'id'>) => {
    events.push({ id: nextId++, ...ev });
  };

  const traceLimit = Math.min(rounds.length, 64);
  for (let i = 0; i < traceLimit; i++) {
    const r = rounds[i];
    push({
      roundIndex: r.roundIndex,
      kind: 'QRNG_SAMPLE',
      summary: `CSPRNG sampled bit=${r.aliceBit}, Alice=${r.aliceBasis}, Bob=${r.bobBasis}`,
      bit: r.aliceBit,
      basis: r.aliceBasis,
    });
    push({
      roundIndex: r.roundIndex,
      kind: 'ALICE_PREPARE',
      summary: `Alice prepared |${r.preparedState}⟩ (${r.aliceBasis}, bit ${r.aliceBit})`,
      bit: r.aliceBit,
      basis: r.aliceBasis,
      state: r.preparedState,
    });
    push({
      roundIndex: r.roundIndex,
      kind: 'PHOTON_EMIT',
      summary: `Photon #${r.roundIndex + 1} emitted from Alice`,
      state: r.preparedState,
    });
    if (r.eve.intercepted && r.eve.eveBasis && r.eve.resentState) {
      push({
        roundIndex: r.roundIndex,
        kind: 'EVE_INTERCEPT',
        summary: `Eve intercepted in ${r.eve.eveBasis} basis -> measured ${r.eve.eveBit}`,
        basis: r.eve.eveBasis,
        bit: r.eve.eveBit ?? undefined,
      });
      push({
        roundIndex: r.roundIndex,
        kind: 'EVE_RESEND',
        summary: `Eve resent |${r.eve.resentState}⟩ toward Bob`,
        state: r.eve.resentState,
      });
    }
    const err = r.pauliErrorPreEve !== 'I' ? r.pauliErrorPreEve : r.pauliErrorPostEve;
    if (err !== 'I') {
      push({
        roundIndex: r.roundIndex,
        kind: 'CHANNEL_NOISE',
        summary: `Pauli ${err} channel error occurred`,
        pauliError: err,
      });
    }
    push({
      roundIndex: r.roundIndex,
      kind: 'BOB_MEASURE',
      summary: `Bob measured in ${r.bobBasis} basis -> D${r.bobBit} (${r.bobBit})`,
      basis: r.bobBasis,
      bit: r.bobBit,
      state: r.bobCollapsedState,
    });
    push({
      roundIndex: r.roundIndex,
      kind: 'ROUND_SIFT',
      summary: r.basisMatch
        ? r.revealedInSample
          ? `Round #${r.roundIndex + 1} matched (${r.aliceBasis}) -> revealed in QBER sample`
          : `Round #${r.roundIndex + 1} matched (${r.aliceBasis}) -> kept`
        : `Round #${r.roundIndex + 1} mismatched (${r.aliceBasis} vs ${r.bobBasis}) -> discarded`,
    });
  }

  push({
    roundIndex: null,
    kind: 'QBER_ESTIMATE',
    summary:
      result.estimation.qber === null
        ? result.estimation.note
        : `Sampled ${result.estimation.sampleSize} sifted bits: ${result.estimation.mismatches} mismatches (QBER ${(result.estimation.qber * 100).toFixed(1)}%)`,
    qber: result.estimation.qber,
  });

  push({
    roundIndex: null,
    kind: 'PRIVACY_AMPLIFY',
    summary: result.privacy.methodNote,
  });

  push({
    roundIndex: null,
    kind: 'EXPERIMENT_DECISION',
    summary:
      result.estimation.status === 'accepted'
        ? `ACCEPTED (${result.privacy.extractedBits.length} bits extracted)`
        : result.estimation.status === 'aborted'
          ? 'ABORTED (QBER >= 11% threshold)'
          : 'INSUFFICIENT DATA',
    decision: result.estimation.status,
  });

  return events;
}

/**
 * Evaluates sifting, parameter estimation, and privacy amplification on an
 * arbitrary array of completed rounds (used by both batch experiments and manual mode).
 */
export function evaluateRoundsProtocol(
  rawRounds: readonly PhotonRoundRecord[],
  config: Bb84Config,
  rng: RandomSource
): Bb84ExperimentResult {
  const sifting = siftRounds(rawRounds);
  const estimation = estimateParameters(
    sifting.siftedRounds,
    rng,
    config.sampleRatio ?? DEFAULT_SAMPLE_RATIO,
    config.abortThreshold ?? DEFAULT_ABORT_THRESHOLD
  );

  const revealedSet = new Set<number>(estimation.sampleRoundIndices);
  const rounds = rawRounds.map((r) => ({
    ...r,
    revealedInSample: revealedSet.has(r.roundIndex),
    keptInKey: r.basisMatch && !revealedSet.has(r.roundIndex),
  }));

  const updatedSiftedRounds = rounds.filter((r) => r.basisMatch);
  const updatedSifting = {
    ...sifting,
    siftedRounds: updatedSiftedRounds,
  };

  const privacy = runPrivacyAmplification(estimation, rng);
  const expectedNoiseQberWithoutEve = expectedPauliBb84Qber(config.channelNoise);

  const partial = {
    config,
    rounds,
    sifting: updatedSifting,
    estimation,
    privacy,
    expectedNoiseQberWithoutEve,
  };

  return {
    ...partial,
    events: buildExperimentEvents(rounds, partial),
  };
}

export function runBb84Experiment(
  config: Bb84Config,
  rng: RandomSource
): Bb84ExperimentResult {
  const count = Math.max(0, Math.floor(config.roundCount));
  const rawRounds: PhotonRoundRecord[] = [];
  for (let i = 0; i < count; i++) {
    rawRounds.push(runSinglePhotonRound(i, config, rng));
  }
  return evaluateRoundsProtocol(rawRounds, config, rng);
}
