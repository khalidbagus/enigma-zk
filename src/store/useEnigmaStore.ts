import { create } from 'zustand';
import { foley } from '../audio/foley';
import {
  decryptSecret,
  encryptSecret,
  inspectHashMetadata,
  type ZkTelemetry,
} from '../crypto/zk';
import {
  canonicalizeMachineKey,
  isLetter,
  stepAndEncipher,
  stepLetter,
  type Letter,
  type MachineKeyConfig,
  type RotorId,
} from '../enigma/engine';

export type AppMode = 'encrypt' | 'decrypt';
export type MachineId = 'classic' | 'enigma_ii' | 'enigma_q' | 'enigma_infinity';
export type CameraPreset =
  | 'overview'
  | 'classic'
  | 'enigmaII'
  | 'rotors'
  | 'plugboard'
  | 'aesEngine'
  | 'ghash'
  | 'qHero'
  | 'qGantry'
  | 'qBloch'
  | 'qControls'
  | 'qInstruments'
  | 'qTopDown'
  | 'infHero'
  | 'infLattice'
  | 'infPolynomial'
  | 'infMatrix'
  | 'infKeyStations'
  | 'infSignature'
  | 'infControls'
  | 'infPatchbay'
  | 'infTelemetry'
  | 'infTopDown'
  | 'familyOverview';

export const ENV_DEMO_SECRET = `# Production Microservice Secrets (Enigma ZK Demo)
DATABASE_URL="postgres://enigma_app:s3cr3t_p4ss@db.internal:5432/prod"
OPENAI_API_KEY="sk-proj-demo-9f8a7b6c5d4e3f2a1b0c"
STRIPE_WEBHOOK_SECRET="whsec_live_4f9b2c8e1d7a6b3c5e9f0a2d"
JWT_SIGNING_KEY="ed25519-prod-key-2026-resurrection"`;

interface EnigmaStoreState {
  activeMachine: MachineId;
  mode: AppMode;
  incomingHash: string | null;

  keyConfig: MachineKeyConfig;
  livePositions: [Letter, Letter, Letter];
  passphrase: string;
  pendingPlugSocket: Letter | null;
  activeLamp: Letter | null;
  pressedKey: Letter | null;
  lastCipherTrace: string;

  plaintextInput: string;
  generatedUrl: string | null;
  exceedsSoftUrlLimit: boolean;
  decryptedPlaintext: string | null;
  decryptError: string | null;
  encryptError: string | null;
  isProcessing: boolean;
  telemetry: ZkTelemetry | null;

  cameraPreset: CameraPreset;
  orbitControlsEnabled: boolean;
  isMuted: boolean;
  isInspectorOpen: boolean;
  isReplaying: boolean;

  setActiveMachine: (machine: MachineId) => void;
  setOrbitControlsEnabled: (enabled: boolean) => void;
  setMode: (mode: AppMode) => void;
  setRotorId: (slot: 0 | 1 | 2, rotorId: RotorId) => void;
  stepKeyPosition: (slot: 0 | 1 | 2, delta: number) => void;
  setKeyPosition: (slot: 0 | 1 | 2, letter: Letter) => void;
  syncLiveToKey: () => void;
  clickPlugSocket: (letter: Letter) => void;
  removePlugPair: (index: number) => void;
  clearPlugboard: () => void;
  pressPhysicalKey: (letter: Letter, holdMs?: number) => void;
  setPlaintextInput: (text: string) => void;
  setPassphrase: (passphrase: string) => void;
  setIncomingHash: (hash: string) => void;
  pasteEnvDemo: () => void;
  encryptAndBuildLink: () => Promise<void>;
  decryptIncomingHash: () => Promise<void>;
  startAutoTypeReplay: () => void;
  stopAutoTypeReplay: () => void;
  setCameraPreset: (preset: CameraPreset) => void;
  toggleMute: () => void;
  toggleInspector: () => void;
  initFromUrlHash: (hash: string) => void;
}

let keyPressToken = 0;
let replayTimer: ReturnType<typeof setTimeout> | null = null;

function clearReplayTimer(): void {
  if (replayTimer !== null) {
    clearTimeout(replayTimer);
    replayTimer = null;
  }
}

export const useEnigmaStore = create<EnigmaStoreState>((set, get) => ({
  activeMachine: 'classic',
  mode: 'encrypt',
  incomingHash: null,

  keyConfig: {
    rotors: ['I', 'II', 'III'],
    positions: ['A', 'A', 'A'],
    plugboard: [],
  },
  livePositions: ['A', 'A', 'A'],
  passphrase: '',
  pendingPlugSocket: null,
  activeLamp: null,
  pressedKey: null,
  lastCipherTrace: '',

  plaintextInput: '',
  generatedUrl: null,
  exceedsSoftUrlLimit: false,
  decryptedPlaintext: null,
  decryptError: null,
  encryptError: null,
  isProcessing: false,
  telemetry: null,

  cameraPreset: 'overview',
  orbitControlsEnabled: true,
  isMuted: false,
  isInspectorOpen: false,
  isReplaying: false,

  setActiveMachine: (activeMachine) => set({ activeMachine }),
  setOrbitControlsEnabled: (orbitControlsEnabled) => set({ orbitControlsEnabled }),

  setMode: (mode) => {
    clearReplayTimer();
    set({
      mode,
      isReplaying: false,
      encryptError: null,
      decryptError: null,
    });
  },

  setRotorId: (slot, rotorId) => {
    const state = get();
    const nextRotors: [RotorId, RotorId, RotorId] = [...state.keyConfig.rotors];
    const existingIdx = nextRotors.indexOf(rotorId);
    if (existingIdx !== -1 && existingIdx !== slot) {
      nextRotors[existingIdx] = nextRotors[slot];
    }
    nextRotors[slot] = rotorId;

    const nextConfig: MachineKeyConfig = {
      ...state.keyConfig,
      rotors: nextRotors,
    };
    foley.playRotorRatchet(1);

    set({
      keyConfig: nextConfig,
      decryptError: null,
      telemetry: state.telemetry
        ? { ...state.telemetry, canonicalKey: canonicalizeMachineKey(nextConfig) }
        : null,
    });
  },

  stepKeyPosition: (slot, delta) => {
    const state = get();
    if (state.isReplaying) return;

    const nextPositions: [Letter, Letter, Letter] = [...state.keyConfig.positions];
    nextPositions[slot] = stepLetter(nextPositions[slot], delta);
    const nextConfig: MachineKeyConfig = {
      ...state.keyConfig,
      positions: nextPositions,
    };

    foley.playRotorRatchet(1);

    set({
      keyConfig: nextConfig,
      livePositions: [...nextPositions],
      activeLamp: null,
      decryptError: null,
      telemetry: state.telemetry
        ? { ...state.telemetry, canonicalKey: canonicalizeMachineKey(nextConfig) }
        : null,
    });
  },

  setKeyPosition: (slot, letter) => {
    const state = get();
    if (state.isReplaying) return;

    const nextPositions: [Letter, Letter, Letter] = [...state.keyConfig.positions];
    nextPositions[slot] = letter;
    const nextConfig: MachineKeyConfig = {
      ...state.keyConfig,
      positions: nextPositions,
    };

    foley.playRotorRatchet(1);

    set({
      keyConfig: nextConfig,
      livePositions: [...nextPositions],
      activeLamp: null,
      decryptError: null,
      telemetry: state.telemetry
        ? { ...state.telemetry, canonicalKey: canonicalizeMachineKey(nextConfig) }
        : null,
    });
  },

  syncLiveToKey: () => {
    clearReplayTimer();
    const state = get();
    foley.playRotorRatchet(2);
    set({
      livePositions: [...state.keyConfig.positions],
      activeLamp: null,
      pressedKey: null,
      lastCipherTrace: '',
      isReplaying: false,
    });
  },

  clickPlugSocket: (letter) => {
    const state = get();
    const existingIdx = state.keyConfig.plugboard.findIndex(
      ([a, b]) => a === letter || b === letter
    );

    if (existingIdx !== -1) {
      const nextPlugboard = state.keyConfig.plugboard.filter((_, idx) => idx !== existingIdx);
      const nextConfig: MachineKeyConfig = {
        ...state.keyConfig,
        plugboard: nextPlugboard,
      };
      foley.playPlugSnap();
      set({
        keyConfig: nextConfig,
        pendingPlugSocket: null,
        decryptError: null,
        telemetry: state.telemetry
          ? { ...state.telemetry, canonicalKey: canonicalizeMachineKey(nextConfig) }
          : null,
      });
      return;
    }

    if (state.pendingPlugSocket === null) {
      if (state.keyConfig.plugboard.length >= 5) {
        return;
      }
      foley.playLampRelay();
      set({ pendingPlugSocket: letter });
      return;
    }

    if (state.pendingPlugSocket === letter) {
      set({ pendingPlugSocket: null });
      return;
    }

    const pair: [Letter, Letter] =
      state.pendingPlugSocket < letter
        ? [state.pendingPlugSocket, letter]
        : [letter, state.pendingPlugSocket];

    const nextPlugboard = [...state.keyConfig.plugboard, pair];
    const nextConfig: MachineKeyConfig = {
      ...state.keyConfig,
      plugboard: nextPlugboard,
    };

    foley.playPlugSnap();
    set({
      keyConfig: nextConfig,
      pendingPlugSocket: null,
      decryptError: null,
      telemetry: state.telemetry
        ? { ...state.telemetry, canonicalKey: canonicalizeMachineKey(nextConfig) }
        : null,
    });
  },

  removePlugPair: (index) => {
    const state = get();
    const nextPlugboard = state.keyConfig.plugboard.filter((_, i) => i !== index);
    const nextConfig: MachineKeyConfig = {
      ...state.keyConfig,
      plugboard: nextPlugboard,
    };
    foley.playPlugSnap();
    set({
      keyConfig: nextConfig,
      pendingPlugSocket: null,
      decryptError: null,
      telemetry: state.telemetry
        ? { ...state.telemetry, canonicalKey: canonicalizeMachineKey(nextConfig) }
        : null,
    });
  },

  clearPlugboard: () => {
    const state = get();
    if (state.keyConfig.plugboard.length === 0 && !state.pendingPlugSocket) return;
    const nextConfig: MachineKeyConfig = {
      ...state.keyConfig,
      plugboard: [],
    };
    foley.playPlugSnap();
    set({
      keyConfig: nextConfig,
      pendingPlugSocket: null,
      decryptError: null,
      telemetry: state.telemetry
        ? { ...state.telemetry, canonicalKey: canonicalizeMachineKey(nextConfig) }
        : null,
    });
  },

  pressPhysicalKey: (letter, holdMs = 200) => {
    const state = get();
    const { nextPositions, outputLetter, steppedRotors } = stepAndEncipher(
      state.keyConfig.rotors,
      state.livePositions,
      state.keyConfig.plugboard,
      letter
    );

    const steppedCount = steppedRotors.filter(Boolean).length;
    foley.playKeyClack();
    foley.playRotorRatchet(steppedCount);
    foley.playLampRelay();

    const token = ++keyPressToken;
    const trace = (state.lastCipherTrace + outputLetter).slice(-44);

    set({
      livePositions: nextPositions,
      pressedKey: letter,
      activeLamp: outputLetter,
      lastCipherTrace: trace,
    });

    setTimeout(() => {
      if (keyPressToken === token) {
        set({ pressedKey: null });
      }
    }, holdMs);

    setTimeout(() => {
      if (keyPressToken === token) {
        set({ activeLamp: null });
      }
    }, Math.max(holdMs + 180, 450));
  },

  setPlaintextInput: (plaintextInput) => set({ plaintextInput, encryptError: null }),

  setPassphrase: (passphrase) => set({ passphrase, decryptError: null }),

  setIncomingHash: (rawHash) => {
    const trimmed = rawHash.trim();
    const hashIdx = trimmed.indexOf('#');
    const normalized =
      hashIdx !== -1
        ? trimmed.slice(hashIdx)
        : trimmed.startsWith('v1.')
          ? `#${trimmed}`
          : trimmed;

    let telemetry = get().telemetry;
    let decryptError: string | null = null;
    if (normalized.startsWith('#v1.')) {
      try {
        telemetry = inspectHashMetadata(normalized, get().keyConfig);
      } catch (err) {
        decryptError = err instanceof Error ? err.message : 'Invalid #v1. payload.';
      }
    }

    set({
      incomingHash: normalized || null,
      decryptedPlaintext: null,
      decryptError,
      telemetry,
    });
  },

  pasteEnvDemo: () => {
    set({
      plaintextInput: ENV_DEMO_SECRET,
      encryptError: null,
    });
  },

  encryptAndBuildLink: async () => {
    const state = get();
    clearReplayTimer();
    set({
      isProcessing: true,
      isReplaying: false,
      encryptError: null,
      livePositions: [...state.keyConfig.positions],
      lastCipherTrace: '',
    });

    const letters = Array.from(state.plaintextInput.toUpperCase()).filter(isLetter);
    const burst =
      letters.length > 0
        ? letters.slice(0, 10)
        : (['E', 'N', 'I', 'G', 'M', 'A', 'Z', 'K'] as Letter[]);

    const animationPromise = (async () => {
      for (const ch of burst) {
        if (!get().isProcessing) break;
        get().pressPhysicalKey(ch, 75);
        await new Promise((resolve) => setTimeout(resolve, 95));
      }
    })();

    try {
      const cryptoPromise = encryptSecret(
        state.plaintextInput,
        state.keyConfig,
        state.passphrase
      );

      const [result] = await Promise.all([cryptoPromise, animationPromise]);

      const baseUrl =
        typeof window !== 'undefined'
          ? `${window.location.origin}${window.location.pathname}`
          : '';
      const fullUrl = `${baseUrl}${result.hash}`;

      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', result.hash);
      }

      set({
        generatedUrl: fullUrl,
        exceedsSoftUrlLimit: result.exceedsSoftUrlLimit,
        telemetry: result.telemetry,
        isProcessing: false,
      });
      foley.playUnlockChime();
    } catch (err) {
      set({
        encryptError: err instanceof Error ? err.message : 'Encryption failed.',
        isProcessing: false,
      });
    }
  },

  decryptIncomingHash: async () => {
    const state = get();
    if (!state.incomingHash) {
      set({ decryptError: 'Paste an Enigma ZK #v1. link or open a shared URL first.' });
      return;
    }
    if (state.isProcessing) return;

    clearReplayTimer();
    const targetPositions: [Letter, Letter, Letter] = [...state.keyConfig.positions];

    // Phase A: Mechanical rotor alignment setup (-2 steps -> snap into dialed key position)
    const preAlignPositions: [Letter, Letter, Letter] = [
      stepLetter(targetPositions[0], -2),
      stepLetter(targetPositions[1], -2),
      stepLetter(targetPositions[2], -2),
    ];

    set({
      isProcessing: true,
      isReplaying: false,
      decryptError: null,
      decryptedPlaintext: null,
      lastCipherTrace: '',
      livePositions: preAlignPositions,
    });
    foley.playRotorRatchet(2);

    type DecryptOutcome =
      | { ok: true; result: Awaited<ReturnType<typeof decryptSecret>> }
      | { ok: false; err: unknown };

    const cryptoPromise: Promise<DecryptOutcome> = decryptSecret(
      state.incomingHash,
      state.keyConfig,
      state.passphrase
    ).then(
      (result) => ({ ok: true as const, result }),
      (err) => ({ ok: false as const, err })
    );

    const payloadBody = state.incomingHash.replace(/^#?v1\./, '');
    const hashLetters = Array.from(payloadBody.toUpperCase()).filter(isLetter);
    const burst =
      hashLetters.length >= 8
        ? hashLetters.slice(0, 8)
        : (['D', 'E', 'C', 'R', 'Y', 'P', 'T', 'Z'] as Letter[]);

    const animationPromise = (async () => {
      await new Promise((resolve) => setTimeout(resolve, 100));
      set({ livePositions: [...targetPositions] });
      foley.playRotorRatchet(3);
      await new Promise((resolve) => setTimeout(resolve, 140));

      // Phase B: Decoding keystroke burst across 3D keyboard, rotors & lamps
      for (const ch of burst) {
        if (!get().isProcessing) break;
        get().pressPhysicalKey(ch, 65);
        await new Promise((resolve) => setTimeout(resolve, 85));
      }
    })();

    const [outcome] = await Promise.all([cryptoPromise, animationPromise]);

    if (outcome.ok) {
      foley.playUnlockChime();
      set({
        decryptedPlaintext: outcome.result.plaintext,
        telemetry: outcome.result.telemetry,
        isProcessing: false,
      });
    } else {
      foley.playRejectClunk();
      set({
        livePositions: [...targetPositions],
        decryptError:
          outcome.err instanceof Error
            ? outcome.err.message
            : 'Decryption failed: mechanical rotor/plugboard configuration or passphrase does not match.',
        isProcessing: false,
      });
    }
  },

  startAutoTypeReplay: () => {
    const state = get();
    if (state.isReplaying) {
      get().stopAutoTypeReplay();
      return;
    }

    const letters = Array.from(state.plaintextInput.toUpperCase()).filter(isLetter);
    if (letters.length === 0) return;

    const queue = letters.slice(0, 64);
    clearReplayTimer();

    set({
      livePositions: [...state.keyConfig.positions],
      lastCipherTrace: '',
      activeLamp: null,
      pressedKey: null,
      isReplaying: true,
    });

    let index = 0;
    const tick = () => {
      if (!get().isReplaying || index >= queue.length) {
        clearReplayTimer();
        set({ isReplaying: false });
        return;
      }
      const ch = queue[index++];
      get().pressPhysicalKey(ch);
      replayTimer = setTimeout(tick, 185);
    };

    replayTimer = setTimeout(tick, 80);
  },

  stopAutoTypeReplay: () => {
    clearReplayTimer();
    set({ isReplaying: false, pressedKey: null });
  },

  setCameraPreset: (cameraPreset) => set({ cameraPreset }),

  toggleMute: () => {
    const nextMuted = !get().isMuted;
    foley.setMuted(nextMuted);
    set({ isMuted: nextMuted });
  },

  toggleInspector: () => set({ isInspectorOpen: !get().isInspectorOpen }),

  initFromUrlHash: (hash) => {
    if (!hash || !hash.startsWith('#v1.')) return;
    try {
      const telemetry = inspectHashMetadata(hash, get().keyConfig);
      set({
        mode: 'decrypt',
        incomingHash: hash,
        decryptedPlaintext: null,
        decryptError: null,
        telemetry,
      });
    } catch (err) {
      set({
        mode: 'decrypt',
        incomingHash: hash,
        decryptedPlaintext: null,
        decryptError: err instanceof Error ? err.message : 'Invalid #v1. payload.',
      });
    }
  },
}));
