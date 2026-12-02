import { create } from 'zustand';
import { foley } from '../audio/foley';
import { runQkdAesDemo } from '../crypto/qkdBridge';
import { letterToIndex, MAX_PLUGBOARD_PAIRS, type Letter } from '../enigma/engine';
import { evaluateRoundsProtocol, runBb84Experiment, runSinglePhotonRound } from '../quantum/bb84';
import { createCryptoRandomSource, type RandomSource } from '../quantum/random';
import { decodeState, encodeState } from '../quantum/states';
import type {
  Basis,
  Bb84ExperimentResult,
  Bit,
  ChannelNoiseLevel,
  ExperimentStatus,
  PhotonRoundRecord,
  QkdAesDemoResult,
  QuantumStateId,
  ScenarioId,
} from '../quantum/types';

export type QuantumControlButtonId =
  | 'Q_BTN_RUN'
  | 'Q_BTN_PAUSE'
  | 'Q_BTN_STEP'
  | 'Q_BTN_RESET'
  | 'Q_BTN_AUTO'
  | 'Q_BTN_MANUAL'
  | 'Q_BTN_BASIS_Z'
  | 'Q_BTN_BASIS_X';

export interface ScenarioSpec {
  readonly id: ScenarioId;
  readonly title: string;
  readonly shortLabel: string;
  readonly description: string;
  readonly mode: 'auto' | 'manual';
  readonly eveEnabled: boolean;
  readonly channelNoise: ChannelNoiseLevel;
  readonly roundCount: number;
}

export const QUANTUM_SCENARIOS: Record<ScenarioId, ScenarioSpec> = {
  A: {
    id: 'A',
    title: 'A — Secure Transmission',
    shortLabel: 'Secure (0% / No Eve)',
    description:
      'Eve bypassed, noiseless channel (0%). Observe basis reconciliation, sifting, low QBER (~0%), and accepted key extraction.',
    mode: 'auto',
    eveEnabled: false,
    channelNoise: 0,
    roundCount: 64,
  },
  B: {
    id: 'B',
    title: 'B — Basis Mismatch',
    shortLabel: 'Basis Mismatch',
    description:
      'Step or run photons where Alice & Bob choose mismatched Z/X bases (~50% agreement). Incompatible basis rounds yield random bits and are discarded during sifting.',
    mode: 'auto',
    eveEnabled: false,
    channelNoise: 0,
    roundCount: 24,
  },
  C: {
    id: 'C',
    title: 'C — Eve Interception',
    shortLabel: 'Eve Intercept-Resend',
    description:
      'Eve enters the optical path in 0% noise. Measuring in random bases collapses and disturbs states, inducing ~25% sifted QBER and triggering the 11% abort threshold.',
    mode: 'auto',
    eveEnabled: true,
    channelNoise: 0,
    roundCount: 64,
  },
  D: {
    id: 'D',
    title: 'D — Noisy Quantum Channel',
    shortLabel: 'Pauli Channel Noise',
    description:
      'Test 0%, 5%, 15%, and 25% Pauli depolarizing probabilities (X/Y/Z selected equally). Expected BB84 eigenstate error is 2p/3 without Eve.',
    mode: 'auto',
    eveEnabled: false,
    channelNoise: 0.15,
    roundCount: 128,
  },
  E: {
    id: 'E',
    title: 'E — Manual Photon Playground',
    shortLabel: 'Manual Playground',
    description:
      'Select H, V, D, or A on the Bloch Sphere, choose Alice/Bob/Eve bases, toggle Eve interception, and transmit single photons one at a time.',
    mode: 'manual',
    eveEnabled: false,
    channelNoise: 0,
    roundCount: 1,
  },
  F: {
    id: 'F',
    title: 'F — Complete BB84 Experiment',
    shortLabel: 'Full BB84 (2048 Rounds)',
    description:
      'Full 2,048-round pipeline: CSPRNG sampling, preparation, transmission, sifting, public QBER estimation, Toeplitz privacy amplification, and optional AES-256-GCM demo.',
    mode: 'auto',
    eveEnabled: false,
    channelNoise: 0,
    roundCount: 2048,
  },
};

export type QuantumConceptId =
  | 'alice'
  | 'bob'
  | 'eve'
  | 'bloch'
  | 'qrng'
  | 'channel'
  | 'measurement'
  | 'reconciliation'
  | 'sifting'
  | 'qber'
  | 'privacy'
  | 'classical';

export const MAX_ANIMATED_ROUNDS = 48;

interface QuantumStoreState {
  status: ExperimentStatus;
  scenario: ScenarioId;
  mode: 'auto' | 'manual';
  eveEnabled: boolean;
  channelNoise: ChannelNoiseLevel;
  batchSize: number;

  // Manual playground / rotor state
  manualAliceBit: Bit;
  manualAliceBasis: Basis;
  manualBobBasis: Basis;
  manualEveBasis: Basis | 'AUTO';
  selectedBlochState: QuantumStateId;

  // Authoritative simulation data (independent of animation playback)
  experiment: Bb84ExperimentResult | null;
  manualRounds: PhotonRoundRecord[];
  aesDemo: QkdAesDemoResult | null;
  aesPlaintext: string;
  isAesBusy: boolean;

  // Animation & hardware feedback state
  isPlaying: boolean;
  isPaused: boolean;
  playbackRoundIndex: number; // 0..animatedCount-1
  playbackPhase: number; // 0..1 within current round
  animatedRoundLimit: number;
  pressedButton: QuantumControlButtonId | null;
  pressedKey: Letter | null;
  activeLamp: Letter | null;
  lastCipherTrace: string;
  isSendingMessage: boolean;
  lastTypedLetter: Letter | null;
  lastTypedBits: string | null;
  plugboard: [Letter, Letter][];
  pendingPlugSocket: Letter | null;

  // Educational UX
  activeConcept: QuantumConceptId;
  isInspectorOpen: boolean;
  reducedMotion: boolean;
  runToken: number;

  // Actions
  setScenario: (scenario: ScenarioId) => void;
  setMode: (mode: 'auto' | 'manual') => void;
  setEveEnabled: (enabled: boolean) => void;
  setChannelNoise: (noise: ChannelNoiseLevel) => void;
  setBatchSize: (size: number) => void;
  setManualState: (stateId: QuantumStateId) => void;
  setManualAliceBit: (bit: Bit) => void;
  setManualAliceBasis: (basis: Basis) => void;
  setManualBobBasis: (basis: Basis) => void;
  setManualEveBasis: (basis: Basis | 'AUTO') => void;
  stepRotorSelector: (slot: 0 | 1 | 2) => void;
  runExperiment: (rngOverride?: RandomSource) => void;
  pauseExperiment: () => void;
  resumeExperiment: () => void;
  stepExperiment: (rngOverride?: RandomSource) => void;
  resetExperiment: () => void;
  advancePlayback: (deltaSeconds: number) => void;
  triggerButtonPress: (btnId: QuantumControlButtonId) => void;
  pressPhysicalKey: (letter: Letter, rngOverride?: RandomSource) => void;
  backspaceAesPlaintext: () => void;
  runStage1KeyEstablishment: (rngOverride?: RandomSource) => void;
  runStage2AnimatedSend: () => Promise<void>;
  clickPlugSocket: (letter: Letter) => void;
  clearPlugboard: () => void;
  setAesPlaintext: (text: string) => void;
  executeAesDemo: () => Promise<void>;
  setActiveConcept: (concept: QuantumConceptId) => void;
  toggleInspector: () => void;
  setReducedMotion: (enabled: boolean) => void;
}

let buttonClearTimer: ReturnType<typeof setTimeout> | null = null;
let keyClearTimer: ReturnType<typeof setTimeout> | null = null;
let lampClearTimer: ReturnType<typeof setTimeout> | null = null;
let messageAnimTimer: ReturnType<typeof setTimeout> | null = null;

function computeLampForLetter(
  letter: Letter,
  pos: number,
  keyBytes: Uint8Array | null
): Letter {
  if (keyBytes && keyBytes.byteLength > 0) {
    const outIdx = (letterToIndex(letter) + keyBytes[pos % keyBytes.byteLength]) % 26;
    return String.fromCharCode(65 + outIdx) as Letter;
  }
  return letter;
}

function defaultRng(): RandomSource {
  return createCryptoRandomSource();
}

function getStatusAfterEvaluation(exp: Bb84ExperimentResult): ExperimentStatus {
  if (exp.estimation.status === 'aborted') return 'aborted';
  if (exp.estimation.status === 'accepted') return 'accepted';
  return 'completed';
}

export const useQuantumStore = create<QuantumStoreState>((set, get) => ({
  status: 'idle',
  scenario: 'A',
  mode: 'auto',
  eveEnabled: false,
  channelNoise: 0,
  batchSize: 64,

  manualAliceBit: 0,
  manualAliceBasis: 'Z',
  manualBobBasis: 'Z',
  manualEveBasis: 'AUTO',
  selectedBlochState: 'H',

  experiment: null,
  manualRounds: [],
  aesDemo: null,
  aesPlaintext: 'HELLO',
  isAesBusy: false,

  isPlaying: false,
  isPaused: false,
  playbackRoundIndex: 0,
  playbackPhase: 0,
  animatedRoundLimit: 0,
  pressedButton: null,
  pressedKey: null,
  activeLamp: null,
  lastCipherTrace: '',
  isSendingMessage: false,
  lastTypedLetter: null,
  lastTypedBits: null,
  plugboard: [
    ['A', 'B'],
    ['C', 'D'],
  ],
  pendingPlugSocket: null,

  activeConcept: 'channel',
  isInspectorOpen: false,
  reducedMotion: false,
  runToken: 0,

  setScenario: (scenario) => {
    const spec = QUANTUM_SCENARIOS[scenario];
    const nextToken = get().runToken + 1;
    if (lampClearTimer !== null) {
      clearTimeout(lampClearTimer);
      lampClearTimer = null;
    }
    if (messageAnimTimer !== null) {
      clearTimeout(messageAnimTimer);
      messageAnimTimer = null;
    }
    set({
      scenario,
      mode: spec.mode,
      eveEnabled: spec.eveEnabled,
      channelNoise: spec.channelNoise,
      batchSize: spec.roundCount,
      status: 'idle',
      experiment: null,
      manualRounds: [],
      aesDemo: null,
      activeLamp: null,
      lastCipherTrace: '',
      isSendingMessage: false,
      lastTypedLetter: null,
      lastTypedBits: null,
      isPlaying: false,
      isPaused: false,
      playbackRoundIndex: 0,
      playbackPhase: 0,
      animatedRoundLimit: 0,
      runToken: nextToken,
      activeConcept:
        scenario === 'C'
          ? 'eve'
          : scenario === 'B'
            ? 'reconciliation'
            : scenario === 'D'
              ? 'qber'
              : scenario === 'E'
                ? 'bloch'
                : scenario === 'F'
                  ? 'privacy'
                  : 'channel',
    });
  },

  setMode: (mode) => {
    set({
      mode,
      isPlaying: false,
      isPaused: false,
      activeConcept: mode === 'manual' ? 'bloch' : 'channel',
    });
  },

  setEveEnabled: (eveEnabled) => {
    foley.playPlugSnap();
    if (eveEnabled) foley.playEveAlert();
    set({ eveEnabled, activeConcept: 'eve' });
  },

  setChannelNoise: (channelNoise) => {
    foley.playRotorRatchet(1);
    set({ channelNoise, activeConcept: 'channel' });
  },

  setBatchSize: (batchSize) => {
    const clamped = Math.max(8, Math.min(4096, Math.floor(batchSize)));
    set({ batchSize: clamped });
  },

  setManualState: (selectedBlochState) => {
    const { bit, basis } = decodeState(selectedBlochState);
    foley.playRotorRatchet(1);
    set({
      selectedBlochState,
      manualAliceBit: bit,
      manualAliceBasis: basis,
      activeConcept: 'bloch',
    });
  },

  setManualAliceBit: (manualAliceBit) => {
    const selectedBlochState = encodeState(manualAliceBit, get().manualAliceBasis);
    foley.playRotorRatchet(1);
    set({ manualAliceBit, selectedBlochState, activeConcept: 'alice' });
  },

  setManualAliceBasis: (manualAliceBasis) => {
    const selectedBlochState = encodeState(get().manualAliceBit, manualAliceBasis);
    foley.playRotorRatchet(1);
    set({ manualAliceBasis, selectedBlochState, activeConcept: 'alice' });
  },

  setManualBobBasis: (manualBobBasis) => {
    foley.playRotorRatchet(1);
    set({ manualBobBasis, activeConcept: 'measurement' });
  },

  setManualEveBasis: (manualEveBasis) => {
    foley.playRotorRatchet(1);
    set({ manualEveBasis, activeConcept: 'eve' });
  },

  stepRotorSelector: (slot) => {
    const state = get();
    if (slot === 0) {
      state.setManualAliceBit(state.manualAliceBit === 0 ? 1 : 0);
    } else if (slot === 1) {
      state.setManualAliceBasis(state.manualAliceBasis === 'Z' ? 'X' : 'Z');
    } else {
      state.setManualBobBasis(state.manualBobBasis === 'Z' ? 'X' : 'Z');
    }
  },

  runExperiment: (rngOverride) => {
    const state = get();
    const rng = rngOverride ?? defaultRng();
    const nextToken = state.runToken + 1;

    if (state.mode === 'manual') {
      state.stepExperiment(rng);
      return;
    }

    const result = runBb84Experiment(
      {
        roundCount: state.batchSize,
        eveEnabled: state.eveEnabled,
        channelNoise: state.channelNoise,
      },
      rng
    );

    const animLimit = Math.min(result.rounds.length, MAX_ANIMATED_ROUNDS);
    foley.playPhotonEmit();

    if (state.reducedMotion || animLimit === 0) {
      const finalStatus = getStatusAfterEvaluation(result);
      if (finalStatus === 'aborted') foley.playSecurityAbort();
      else if (finalStatus === 'accepted') foley.playKeyEstablished();

      set({
        experiment: result,
        manualRounds: [],
        aesDemo: null,
        status: finalStatus,
        isPlaying: false,
        isPaused: false,
        playbackRoundIndex: Math.max(0, animLimit - 1),
        playbackPhase: 1,
        animatedRoundLimit: animLimit,
        runToken: nextToken,
      });
      return;
    }

    set({
      experiment: result,
      manualRounds: [],
      aesDemo: null,
      status: 'transmitting',
      isPlaying: true,
      isPaused: false,
      playbackRoundIndex: 0,
      playbackPhase: 0,
      animatedRoundLimit: animLimit,
      runToken: nextToken,
    });
  },

  pauseExperiment: () => {
    const state = get();
    if (!state.isPlaying && state.status !== 'transmitting') return;
    set({ isPlaying: false, isPaused: true });
  },

  resumeExperiment: () => {
    const state = get();
    if (!state.experiment || state.animatedRoundLimit === 0) return;
    if (state.playbackRoundIndex >= state.animatedRoundLimit - 1 && state.playbackPhase >= 1) {
      return;
    }
    set({ isPlaying: true, isPaused: false, status: 'transmitting' });
  },

  stepExperiment: (rngOverride) => {
    const state = get();
    const rng = rngOverride ?? defaultRng();
    const nextToken = state.runToken + 1;

    if (state.mode === 'manual') {
      const nextRound = runSinglePhotonRound(
        state.manualRounds.length,
        {
          eveEnabled: state.eveEnabled,
          channelNoise: state.channelNoise,
          forcedAliceBit: state.manualAliceBit,
          forcedAliceBasis: state.manualAliceBasis,
          forcedBobBasis: state.manualBobBasis,
          forcedEveBasis: state.manualEveBasis === 'AUTO' ? undefined : state.manualEveBasis,
        },
        rng
      );

      const updatedRounds = [...state.manualRounds, nextRound];
      const result = evaluateRoundsProtocol(
        updatedRounds,
        {
          roundCount: updatedRounds.length,
          eveEnabled: state.eveEnabled,
          channelNoise: state.channelNoise,
        },
        rng
      );

      foley.playPhotonEmit();
      if (nextRound.eve.intercepted) foley.playEveAlert();

      const idx = updatedRounds.length - 1;
      set({
        manualRounds: updatedRounds,
        experiment: result,
        aesDemo: null,
        status: state.reducedMotion ? getStatusAfterEvaluation(result) : 'transmitting',
        isPlaying: !state.reducedMotion,
        isPaused: false,
        playbackRoundIndex: idx,
        playbackPhase: state.reducedMotion ? 1 : 0,
        animatedRoundLimit: updatedRounds.length,
        runToken: nextToken,
      });
      return;
    }

    // Auto mode step: initialize paused experiment if none, otherwise advance 1 round
    if (!state.experiment) {
      const result = runBb84Experiment(
        {
          roundCount: state.batchSize,
          eveEnabled: state.eveEnabled,
          channelNoise: state.channelNoise,
        },
        rng
      );
      const animLimit = Math.min(result.rounds.length, MAX_ANIMATED_ROUNDS);
      foley.playPhotonEmit();
      set({
        experiment: result,
        aesDemo: null,
        status: animLimit <= 1 ? getStatusAfterEvaluation(result) : 'measuring',
        isPlaying: false,
        isPaused: true,
        playbackRoundIndex: 0,
        playbackPhase: 0.99,
        animatedRoundLimit: animLimit,
        runToken: nextToken,
      });
      return;
    }

    const nextIdx = state.playbackRoundIndex + 1;
    if (nextIdx >= state.animatedRoundLimit) {
      const finalStatus = getStatusAfterEvaluation(state.experiment);
      if (finalStatus === 'aborted') foley.playSecurityAbort();
      else if (finalStatus === 'accepted') foley.playKeyEstablished();
      set({
        status: finalStatus,
        isPlaying: false,
        isPaused: false,
        playbackPhase: 1,
      });
      return;
    }

    const round = state.experiment.rounds[nextIdx];
    foley.playPhotonEmit();
    if (round?.eve.intercepted) foley.playEveAlert();
    if (round) foley.playDetectorClick(round.bobBit);

    set({
      status: 'measuring',
      isPlaying: false,
      isPaused: true,
      playbackRoundIndex: nextIdx,
      playbackPhase: 0.99,
    });
  },

  resetExperiment: () => {
    const nextToken = get().runToken + 1;
    if (lampClearTimer !== null) {
      clearTimeout(lampClearTimer);
      lampClearTimer = null;
    }
    if (messageAnimTimer !== null) {
      clearTimeout(messageAnimTimer);
      messageAnimTimer = null;
    }
    foley.playRotorRatchet(1);
    set({
      status: 'idle',
      experiment: null,
      manualRounds: [],
      aesDemo: null,
      isAesBusy: false,
      isSendingMessage: false,
      isPlaying: false,
      isPaused: false,
      playbackRoundIndex: 0,
      playbackPhase: 0,
      animatedRoundLimit: 0,
      activeLamp: null,
      lastCipherTrace: '',
      lastTypedLetter: null,
      lastTypedBits: null,
      runToken: nextToken,
    });
  },

  advancePlayback: (deltaSeconds) => {
    const state = get();
    if (!state.isPlaying || state.isPaused || !state.experiment) return;
    if (state.animatedRoundLimit === 0) {
      set({
        isPlaying: false,
        status: getStatusAfterEvaluation(state.experiment),
      });
      return;
    }

    // ~1.8 rounds/sec in slow educational mode, faster (~4.5 rounds/sec) on 64+ batches
    const roundsPerSec = state.mode === 'manual' ? 1.4 : state.batchSize >= 64 ? 4.2 : 2.2;
    let nextPhase = state.playbackPhase + deltaSeconds * roundsPerSec;
    let nextIdx = state.playbackRoundIndex;

    if (nextPhase >= 1) {
      const currentRound = state.experiment.rounds[nextIdx];
      if (currentRound) {
        foley.playDetectorClick(currentRound.bobBit);
        if (currentRound.basisMatch && nextIdx % 4 === 0) {
          foley.playSiftConfirm();
        }
      }

      if (nextIdx + 1 >= state.animatedRoundLimit) {
        const finalStatus = getStatusAfterEvaluation(state.experiment);
        if (finalStatus === 'aborted') foley.playSecurityAbort();
        else if (finalStatus === 'accepted') foley.playKeyEstablished();

        set({
          playbackRoundIndex: state.animatedRoundLimit - 1,
          playbackPhase: 1,
          isPlaying: false,
          isPaused: false,
          status: finalStatus,
        });
        return;
      }

      nextIdx += 1;
      nextPhase = 0;
      const upcoming = state.experiment.rounds[nextIdx];
      foley.playPhotonEmit();
      if (upcoming?.eve.intercepted && nextIdx % 3 === 0) {
        foley.playEveAlert();
      }
    }

    set({
      playbackRoundIndex: nextIdx,
      playbackPhase: nextPhase,
      status: nextPhase < 0.72 ? 'transmitting' : 'measuring',
    });
  },

  triggerButtonPress: (btnId) => {
    foley.playKeyClack();
    set({ pressedButton: btnId });
    if (buttonClearTimer !== null) clearTimeout(buttonClearTimer);
    buttonClearTimer = setTimeout(() => {
      buttonClearTimer = null;
      set({ pressedButton: null });
    }, 150);
  },

  pressPhysicalKey: (letter, rngOverride) => {
    const state = get();
    foley.playKeyClack();
    set({ pressedKey: letter });
    if (keyClearTimer !== null) clearTimeout(keyClearTimer);
    keyClearTimer = setTimeout(() => {
      keyClearTimer = null;
      set({ pressedKey: null });
    }, 150);

    const keyBytes = state.experiment?.privacy.aes256Eligible
      ? state.experiment.privacy.keyBytes
      : null;
    const lamp = computeLampForLetter(letter, state.aesPlaintext.length, keyBytes);

    if (lampClearTimer !== null) clearTimeout(lampClearTimer);
    lampClearTimer = setTimeout(() => {
      lampClearTimer = null;
      set({ activeLamp: null });
    }, 450);

    if (state.mode === 'auto') {
      const nextText =
        state.aesPlaintext.length < 64 ? `${state.aesPlaintext}${letter}` : state.aesPlaintext;
      const nextTrace = `${state.lastCipherTrace}${lamp}`.slice(-32);
      set({
        aesPlaintext: nextText,
        aesDemo: null,
        activeLamp: lamp,
        lastCipherTrace: nextTrace,
        lastTypedLetter: letter,
        lastTypedBits: null,
        activeConcept: 'privacy',
      });
      return;
    }

    // Manual Playground Mode: educational 5-bit (A=0..Z=25) letter-to-photon stream
    const rng = rngOverride ?? defaultRng();
    const idx = letterToIndex(letter);
    const bits: Bit[] = [4, 3, 2, 1, 0].map((shift) => (((idx >> shift) & 1) === 1 ? 1 : 0));

    const newRounds: PhotonRoundRecord[] = [];
    const baseIndex = state.manualRounds.length;
    for (let i = 0; i < bits.length; i++) {
      newRounds.push(
        runSinglePhotonRound(
          baseIndex + i,
          {
            eveEnabled: state.eveEnabled,
            channelNoise: state.channelNoise,
            forcedAliceBit: bits[i],
            forcedAliceBasis: state.manualAliceBasis,
            forcedBobBasis: state.manualBobBasis,
            forcedEveBasis: state.manualEveBasis === 'AUTO' ? undefined : state.manualEveBasis,
          },
          rng
        )
      );
    }

    const updatedRounds = [...state.manualRounds, ...newRounds];
    const result = evaluateRoundsProtocol(
      updatedRounds,
      {
        roundCount: updatedRounds.length,
        eveEnabled: state.eveEnabled,
        channelNoise: state.channelNoise,
      },
      rng
    );

    foley.playPhotonEmit();
    if (state.eveEnabled) foley.playEveAlert();

    const lastBit = bits[bits.length - 1];
    set({
      manualRounds: updatedRounds,
      experiment: result,
      aesDemo: null,
      status: state.reducedMotion ? getStatusAfterEvaluation(result) : 'transmitting',
      isPlaying: !state.reducedMotion,
      isPaused: false,
      playbackRoundIndex: state.reducedMotion ? updatedRounds.length - 1 : baseIndex,
      playbackPhase: state.reducedMotion ? 1 : 0,
      animatedRoundLimit: updatedRounds.length,
      manualAliceBit: lastBit,
      selectedBlochState: encodeState(lastBit, state.manualAliceBasis),
      activeLamp: lamp,
      lastTypedLetter: letter,
      lastTypedBits: bits.join(''),
      activeConcept: 'alice',
      runToken: state.runToken + 1,
    });
  },

  backspaceAesPlaintext: () => {
    const state = get();
    if (state.mode !== 'auto' || state.aesPlaintext.length === 0) return;
    set({
      aesPlaintext: state.aesPlaintext.slice(0, -1),
      aesDemo: null,
      lastCipherTrace: state.lastCipherTrace.slice(0, -1),
    });
  },

  runStage1KeyEstablishment: (rngOverride) => {
    if (messageAnimTimer !== null) {
      clearTimeout(messageAnimTimer);
      messageAnimTimer = null;
    }
    set({
      scenario: 'F',
      mode: 'auto',
      batchSize: 2048,
      isSendingMessage: false,
      activeLamp: null,
      lastCipherTrace: '',
    });
    get().runExperiment(rngOverride);
  },

  runStage2AnimatedSend: async () => {
    const state = get();
    if (
      !state.experiment ||
      !state.experiment.privacy.aes256Eligible ||
      !state.experiment.privacy.keyBytes ||
      !state.aesPlaintext.trim()
    ) {
      await get().executeAesDemo();
      return;
    }

    const token = state.runToken;
    const keyBytes = state.experiment.privacy.keyBytes;
    const rawUpper = state.aesPlaintext.toUpperCase();
    const letters: Letter[] = [];
    for (const ch of rawUpper) {
      if (ch >= 'A' && ch <= 'Z') {
        letters.push(ch as Letter);
      }
    }

    set({
      isSendingMessage: true,
      aesDemo: null,
      lastCipherTrace: '',
      activeConcept: 'privacy',
    });

    if (state.reducedMotion || letters.length === 0) {
      const trace = letters
        .map((ch, idx) => computeLampForLetter(ch, idx, keyBytes))
        .join('')
        .slice(-32);
      set({ lastCipherTrace: trace });
      await get().executeAesDemo();
      if (get().runToken === token) {
        set({ isSendingMessage: false, activeLamp: null, pressedKey: null });
      }
      return;
    }

    let trace = '';
    for (let i = 0; i < letters.length; i++) {
      if (get().runToken !== token) return;
      const ch = letters[i];
      const lamp = computeLampForLetter(ch, i, keyBytes);
      trace = `${trace}${lamp}`.slice(-32);
      foley.playKeyClack();
      set({ pressedKey: ch, activeLamp: lamp, lastCipherTrace: trace });

      await new Promise<void>((resolve) => {
        messageAnimTimer = setTimeout(() => {
          messageAnimTimer = null;
          resolve();
        }, 140);
      });
      if (get().runToken !== token) return;
      set({ pressedKey: null });

      await new Promise<void>((resolve) => {
        messageAnimTimer = setTimeout(() => {
          messageAnimTimer = null;
          resolve();
        }, 120);
      });
    }

    if (get().runToken !== token) return;
    set({ activeLamp: null, pressedKey: null });
    await get().executeAesDemo();
    if (get().runToken === token) {
      set({ isSendingMessage: false });
    }
  },

  clickPlugSocket: (letter) => {
    const state = get();
    const existingIdx = state.plugboard.findIndex(([a, b]) => a === letter || b === letter);
    if (existingIdx !== -1) {
      foley.playPlugSnap();
      set({
        plugboard: state.plugboard.filter((_, i) => i !== existingIdx),
        pendingPlugSocket: null,
        activeConcept: 'classical',
      });
      return;
    }

    if (state.pendingPlugSocket === null) {
      if (state.plugboard.length >= MAX_PLUGBOARD_PAIRS) return;
      foley.playPlugSnap();
      set({ pendingPlugSocket: letter, activeConcept: 'classical' });
      return;
    }

    if (state.pendingPlugSocket === letter) {
      set({ pendingPlugSocket: null });
      return;
    }

    foley.playPlugSnap();
    set({
      plugboard: [...state.plugboard, [state.pendingPlugSocket, letter]],
      pendingPlugSocket: null,
      activeConcept: 'classical',
    });
  },

  clearPlugboard: () => {
    foley.playPlugSnap();
    set({ plugboard: [], pendingPlugSocket: null });
  },

  setAesPlaintext: (aesPlaintext) => set({ aesPlaintext }),

  executeAesDemo: async () => {
    const state = get();
    if (!state.experiment) return;
    const token = state.runToken;
    set({ isAesBusy: true });
    try {
      const demo = await runQkdAesDemo(state.experiment.privacy, state.aesPlaintext);
      if (get().runToken !== token) return; // stale cancellation guard
      if (demo.verified) foley.playAuthSuccess();
      else foley.playSecurityAbort();
      set({ aesDemo: demo, isAesBusy: false });
    } catch {
      if (get().runToken !== token) return;
      set({ isAesBusy: false });
    }
  },

  setActiveConcept: (activeConcept) => set({ activeConcept }),
  toggleInspector: () => set((s) => ({ isInspectorOpen: !s.isInspectorOpen })),
  setReducedMotion: (reducedMotion) => set({ reducedMotion }),
}));
