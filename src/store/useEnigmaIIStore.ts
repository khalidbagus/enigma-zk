import { create } from 'zustand';
import { foley } from '../audio/foley';
import {
  decryptAesGcm,
  encryptAesGcm,
  generateAesCartridge,
  tamperLastByte,
  type AesCartridge,
} from '../crypto/aesGcm';
import {
  MAX_PLUGBOARD_PAIRS,
  stepAndEncipher,
  stepLetter,
  type Letter,
  type RotorId,
} from '../enigma/engine';

export type AesPhase =
  | 'IDLE'
  | 'BOOTING'
  | 'ADD_ROUND_KEY_0'
  | 'ROUNDS_1_13'
  | 'FINAL_ROUND_14_NO_MIX'
  | 'GHASH'
  | 'COMPLETE'
  | 'PAUSED'
  | 'ERROR';

export type GhashState = 'IDLE' | 'ACTIVE' | 'SEQUENCING' | 'SUCCESS' | 'FAILURE';

export type KeyCartridgeStatus = 'EJECTED' | 'INSERTING' | 'LOCKED_READY';

export const DEFAULT_ENIGMA_II_PLAINTEXT = `ENIGMA-II-AES-256-GCM
KEY_MODE="CSPRNG-NON-EXTRACTABLE"
INTEGRITY="GHASH-128-BIT"`;

export function describeAesRound(round: number): string {
  if (round <= 0) {
    return 'Conceptual: Initial AddRoundKey (Round 0 whitening)';
  }
  if (round < 14) {
    return `Conceptual Round ${round}/14: SubBytes -> ShiftRows -> MixColumns -> AddRoundKey`;
  }
  return 'Conceptual Final Round 14/14: SubBytes -> ShiftRows -> AddRoundKey (no MixColumns)';
}

interface EnigmaIIStoreState {
  // Cryptographic payload & key cartridge (CSPRNG Web Crypto, independent of rotors)
  mode: 'encrypt' | 'decrypt';
  plaintext: string;
  aad: string;
  cartridge: AesCartridge | null;
  keyInserted: boolean;
  keyCartridgeStatus: KeyCartridgeStatus;
  ciphertextWithTag: Uint8Array | null;
  ivBytes: Uint8Array | null;
  ciphertextHex: string;
  authTagHex: string;
  ivHex: string;
  decryptedText: string | null;
  authStatus: 'IDLE' | 'ENCRYPTED' | 'VERIFIED' | 'REJECTED';
  error: string | null;
  isCryptoBusy: boolean;

  // AES-256 14-round visualization state machine
  aesPhase: AesPhase;
  currentRound: number;
  highlightedRound: number | null;
  roundLabel: string;
  isSequencePlaying: boolean;
  isSequencePaused: boolean;

  // GHASH 4x4 visualization state machine
  ghashState: GhashState;
  ghashActiveCells: number;

  // Inherited mechanical visualization controls (non-entropy educational layer)
  rotorPositions: [Letter, Letter, Letter];
  rotorRoles: readonly [string, string, string];
  pressedKey: Letter | null;
  activeLamp: Letter | null;
  plugboard: [Letter, Letter][];
  pendingPlugSocket: Letter | null;
  lastCipherTrace: string;

  // Actions — Crypto & Key Cartridge
  setMode: (mode: 'encrypt' | 'decrypt') => void;
  setPlaintext: (text: string) => void;
  setAad: (aad: string) => void;
  insertKeyCartridge: () => Promise<AesCartridge>;
  ejectKeyCartridge: () => void;
  rotateKeyCartridge: () => Promise<AesCartridge>;
  getKeyCartridgeStatus: () => KeyCartridgeStatus;

  // Actions — AES Engine State Machine
  aesSystemBoot: () => void;
  aesRoundHighlight: (round: number | null) => void;
  aesRoundSequence: () => void;
  aesRoundPause: () => void;
  aesRoundStep: () => void;
  aesRoundReset: () => void;

  // Actions — GHASH State Machine
  ghashActivate: () => void;
  ghashCellSequence: (onComplete?: () => void) => void;
  ghashAuthSuccess: () => void;
  ghashAuthFailure: () => void;
  ghashReset: () => void;

  // Actions — Transport & End-to-End Crypto Operations
  runEncrypt: () => Promise<void>;
  runDecrypt: () => Promise<void>;
  runTamperTest: () => Promise<void>;
  replaySequence: () => void;
  pauseSequence: () => void;
  stepSequence: () => void;
  resetAll: () => void;

  // Actions — Inherited Mechanical Controls
  pressPhysicalKey: (letter: Letter, holdMs?: number) => void;
  stepRotor: (slot: 0 | 1 | 2, delta: number) => void;
  clickPlugSocket: (letter: Letter) => void;
  clearPlugboard: () => void;
}

const EDUCATIONAL_ROTORS: [RotorId, RotorId, RotorId] = ['I', 'II', 'III'];

let iiKeyToken = 0;
let aesTimer: ReturnType<typeof setTimeout> | null = null;
let ghashTimer: ReturnType<typeof setTimeout> | null = null;

function clearAesTimer(): void {
  if (aesTimer !== null) {
    clearTimeout(aesTimer);
    aesTimer = null;
  }
}

function clearGhashTimer(): void {
  if (ghashTimer !== null) {
    clearTimeout(ghashTimer);
    ghashTimer = null;
  }
}

export const useEnigmaIIStore = create<EnigmaIIStoreState>((set, get) => ({
  mode: 'encrypt',
  plaintext: DEFAULT_ENIGMA_II_PLAINTEXT,
  aad: 'ENIGMA-II|AES-256-GCM',
  cartridge: null,
  keyInserted: false,
  keyCartridgeStatus: 'EJECTED',
  ciphertextWithTag: null,
  ivBytes: null,
  ciphertextHex: '',
  authTagHex: '',
  ivHex: '',
  decryptedText: null,
  authStatus: 'IDLE',
  error: null,
  isCryptoBusy: false,

  aesPhase: 'IDLE',
  currentRound: 0,
  highlightedRound: null,
  roundLabel: 'Standby — Insert 256-bit Key Cartridge and press RUN',
  isSequencePlaying: false,
  isSequencePaused: false,

  ghashState: 'IDLE',
  ghashActiveCells: 0,

  rotorPositions: ['A', 'A', 'A'],
  rotorRoles: ['Operation', 'Input Mode', 'Inspection'],
  pressedKey: null,
  activeLamp: null,
  plugboard: [],
  pendingPlugSocket: null,
  lastCipherTrace: '',

  setMode: (mode) => set({ mode, error: null }),
  setPlaintext: (plaintext) => set({ plaintext, error: null }),
  setAad: (aad) => set({ aad, error: null }),

  insertKeyCartridge: async () => {
    const existing = get().cartridge;
    const cartridge = existing ?? (await generateAesCartridge());
    foley.playCartridgeInsert(true);
    set({
      cartridge,
      keyInserted: true,
      keyCartridgeStatus: 'LOCKED_READY',
      error: null,
    });
    return cartridge;
  },

  ejectKeyCartridge: () => {
    foley.playCartridgeInsert(false);
    set({
      keyInserted: false,
      keyCartridgeStatus: 'EJECTED',
    });
  },

  rotateKeyCartridge: async () => {
    const cartridge = await generateAesCartridge();
    foley.playCartridgeInsert(true);
    set({
      cartridge,
      keyInserted: true,
      keyCartridgeStatus: 'LOCKED_READY',
      ciphertextWithTag: null,
      ivBytes: null,
      ciphertextHex: '',
      authTagHex: '',
      ivHex: '',
      decryptedText: null,
      authStatus: 'IDLE',
      error: null,
    });
    return cartridge;
  },

  getKeyCartridgeStatus: () => get().keyCartridgeStatus,

  aesSystemBoot: () => {
    clearAesTimer();
    clearGhashTimer();
    foley.playAesBoot();
    set({
      aesPhase: 'BOOTING',
      currentRound: 0,
      highlightedRound: null,
      roundLabel: describeAesRound(0),
      isSequencePlaying: false,
      isSequencePaused: false,
      ghashState: 'IDLE',
      ghashActiveCells: 0,
    });
  },

  aesRoundHighlight: (round) => {
    if (round === null) {
      set({ highlightedRound: null });
      return;
    }
    const clamped = Math.max(1, Math.min(14, round));
    foley.playAesRoundTick(clamped);
    set({
      highlightedRound: clamped,
      currentRound: clamped,
      aesPhase: clamped === 14 ? 'FINAL_ROUND_14_NO_MIX' : 'ROUNDS_1_13',
      roundLabel: describeAesRound(clamped),
    });
  },

  aesRoundSequence: () => {
    clearAesTimer();
    const state = get();
    const startRound = state.isSequencePaused && state.currentRound > 0 ? state.currentRound : 0;

    if (startRound === 0) {
      foley.playAesBoot();
      set({
        aesPhase: 'ADD_ROUND_KEY_0',
        currentRound: 0,
        highlightedRound: null,
        roundLabel: describeAesRound(0),
        isSequencePlaying: true,
        isSequencePaused: false,
      });
    } else {
      set({
        isSequencePlaying: true,
        isSequencePaused: false,
      });
    }

    const advance = () => {
      const cur = get();
      if (!cur.isSequencePlaying || cur.isSequencePaused) return;
      const next = cur.currentRound + 1;
      if (next <= 14) {
        foley.playAesRoundTick(next);
        set({
          currentRound: next,
          highlightedRound: next,
          aesPhase: next === 14 ? 'FINAL_ROUND_14_NO_MIX' : 'ROUNDS_1_13',
          roundLabel: describeAesRound(next),
        });
        aesTimer = setTimeout(advance, 95);
      } else {
        set({
          isSequencePlaying: false,
          isSequencePaused: false,
          aesPhase: 'GHASH',
          roundLabel: 'Conceptual: 14 AES rounds complete -> computing 128-bit GHASH tag',
        });
        get().ghashCellSequence(() => {
          const authState = get().authStatus;
          if (authState === 'REJECTED') {
            get().ghashAuthFailure();
          } else {
            get().ghashAuthSuccess();
          }
        });
      }
    };

    aesTimer = setTimeout(advance, startRound === 0 ? 140 : 95);
  },

  aesRoundPause: () => {
    clearAesTimer();
    clearGhashTimer();
    set((s) => ({
      isSequencePlaying: false,
      isSequencePaused: true,
      aesPhase: s.currentRound > 0 ? 'PAUSED' : s.aesPhase,
      roundLabel: `Paused at Round ${s.currentRound}/14 — Press STEP or RUN to continue`,
    }));
  },

  aesRoundStep: () => {
    clearAesTimer();
    const s = get();
    if (s.currentRound < 14) {
      const next = s.currentRound + 1;
      foley.playAesRoundTick(next);
      set({
        currentRound: next,
        highlightedRound: next,
        isSequencePlaying: false,
        isSequencePaused: true,
        aesPhase: next === 14 ? 'FINAL_ROUND_14_NO_MIX' : 'ROUNDS_1_13',
        roundLabel: describeAesRound(next),
      });
    } else {
      get().ghashActivate();
      if (s.ghashActiveCells < 16) {
        const nextCell = s.ghashActiveCells + 4;
        foley.playGhashConfirm();
        set({
          ghashState: 'SEQUENCING',
          ghashActiveCells: Math.min(16, nextCell),
          aesPhase: 'GHASH',
          roundLabel: `Conceptual GHASH accumulator: ${Math.min(16, nextCell)}/16 cells`,
        });
      } else {
        get().ghashAuthSuccess();
      }
    }
  },

  aesRoundReset: () => {
    clearAesTimer();
    set({
      aesPhase: 'IDLE',
      currentRound: 0,
      highlightedRound: null,
      roundLabel: 'Standby — Ready for AES-256-GCM execution',
      isSequencePlaying: false,
      isSequencePaused: false,
    });
  },

  ghashActivate: () => {
    foley.playGhashConfirm();
    set({ ghashState: 'ACTIVE', ghashActiveCells: 1 });
  },

  ghashCellSequence: (onComplete) => {
    clearGhashTimer();
    set({ ghashState: 'SEQUENCING', ghashActiveCells: 0 });
    let count = 0;
    const step = () => {
      count += 1;
      set({ ghashActiveCells: count });
      if (count % 4 === 0) {
        foley.playGhashConfirm();
      }
      if (count < 16) {
        ghashTimer = setTimeout(step, 38);
      } else {
        onComplete?.();
      }
    };
    ghashTimer = setTimeout(step, 40);
  },

  ghashAuthSuccess: () => {
    clearGhashTimer();
    foley.playAuthSuccess();
    set({
      ghashState: 'SUCCESS',
      ghashActiveCells: 16,
      aesPhase: 'COMPLETE',
      roundLabel: 'AES-256-GCM Verified (14 rounds + 128-bit GHASH Tag OK)',
    });
  },

  ghashAuthFailure: () => {
    clearGhashTimer();
    foley.playAuthReject();
    set({
      ghashState: 'FAILURE',
      ghashActiveCells: 16,
      aesPhase: 'ERROR',
      roundLabel: 'GHASH Tag Verification FAILED — Plaintext withheld',
    });
  },

  ghashReset: () => {
    clearGhashTimer();
    set({ ghashState: 'IDLE', ghashActiveCells: 0 });
  },

  runEncrypt: async () => {
    const state = get();
    if (state.isCryptoBusy) return;
    set({ isCryptoBusy: true, error: null, decryptedText: null });

    try {
      const cartridge = state.keyInserted && state.cartridge
        ? state.cartridge
        : await get().insertKeyCartridge();

      const res = await encryptAesGcm(state.plaintext, cartridge, state.aad);
      set({
        ciphertextWithTag: res.ciphertextWithTag,
        ivBytes: res.iv,
        ciphertextHex: res.ciphertextHex,
        authTagHex: res.authTagHex,
        ivHex: res.ivHex,
        authStatus: 'ENCRYPTED',
        isCryptoBusy: false,
      });
      get().aesSystemBoot();
      get().aesRoundSequence();
    } catch (err) {
      foley.playAuthReject();
      set({
        error: err instanceof Error ? err.message : 'AES-256-GCM encryption failed.',
        authStatus: 'REJECTED',
        isCryptoBusy: false,
      });
    }
  },

  runDecrypt: async () => {
    const state = get();
    if (state.isCryptoBusy) return;
    if (!state.ciphertextWithTag || !state.ivBytes) {
      set({ error: 'Encrypt a payload first so ciphertext, IV, and 128-bit GCM tag exist.' });
      return;
    }
    if (!state.keyInserted || !state.cartridge) {
      foley.playAuthReject();
      set({
        authStatus: 'REJECTED',
        error: 'Key cartridge is ejected. Insert the matching 256-bit key cartridge to decrypt.',
      });
      get().ghashAuthFailure();
      return;
    }

    set({ isCryptoBusy: true, error: null, decryptedText: null });
    try {
      const plaintext = await decryptAesGcm(
        state.ciphertextWithTag,
        state.ivBytes,
        state.cartridge,
        state.aad
      );
      set({
        decryptedText: plaintext,
        authStatus: 'VERIFIED',
        isCryptoBusy: false,
      });
      get().aesSystemBoot();
      get().aesRoundSequence();
    } catch (err) {
      set({
        decryptedText: null,
        authStatus: 'REJECTED',
        error: err instanceof Error ? err.message : 'GCM authentication failed.',
        isCryptoBusy: false,
      });
      get().ghashAuthFailure();
    }
  },

  runTamperTest: async () => {
    const state = get();
    if (!state.ciphertextWithTag || !state.ivBytes || !state.cartridge) {
      set({ error: 'Run Encrypt first before testing authentication tag rejection.' });
      return;
    }

    const tampered = tamperLastByte(state.ciphertextWithTag);
    try {
      await decryptAesGcm(tampered, state.ivBytes, state.cartridge, state.aad);
    } catch (err) {
      set({
        decryptedText: null,
        authStatus: 'REJECTED',
        error: err instanceof Error ? err.message : 'Tampered auth tag rejected.',
      });
      get().ghashAuthFailure();
    }
  },

  replaySequence: () => {
    get().aesRoundReset();
    get().ghashReset();
    get().aesSystemBoot();
    get().aesRoundSequence();
  },

  pauseSequence: () => get().aesRoundPause(),
  stepSequence: () => get().aesRoundStep(),

  resetAll: () => {
    clearAesTimer();
    clearGhashTimer();
    foley.playRotorRatchet(1);
    set({
      aesPhase: 'IDLE',
      currentRound: 0,
      highlightedRound: null,
      roundLabel: 'Standby — Insert 256-bit Key Cartridge and press RUN',
      isSequencePlaying: false,
      isSequencePaused: false,
      ghashState: 'IDLE',
      ghashActiveCells: 0,
      authStatus: 'IDLE',
      decryptedText: null,
      error: null,
      activeLamp: null,
      pressedKey: null,
      lastCipherTrace: '',
    });
  },

  pressPhysicalKey: (letter, holdMs = 190) => {
    const state = get();
    const { nextPositions, outputLetter, steppedRotors } = stepAndEncipher(
      EDUCATIONAL_ROTORS,
      state.rotorPositions,
      state.plugboard,
      letter
    );
    const steppedCount = steppedRotors.filter(Boolean).length;
    foley.playKeyClack();
    foley.playRotorRatchet(steppedCount);
    foley.playLampRelay();

    const token = ++iiKeyToken;
    set({
      rotorPositions: nextPositions,
      pressedKey: letter,
      activeLamp: outputLetter,
      lastCipherTrace: (state.lastCipherTrace + outputLetter).slice(-32),
    });

    setTimeout(() => {
      if (iiKeyToken === token) {
        set({ pressedKey: null });
      }
    }, holdMs);

    setTimeout(() => {
      if (iiKeyToken === token) {
        set({ activeLamp: null });
      }
    }, Math.max(holdMs + 180, 420));
  },

  stepRotor: (slot, delta) => {
    const state = get();
    const next: [Letter, Letter, Letter] = [...state.rotorPositions];
    next[slot] = stepLetter(next[slot], delta);
    foley.playRotorRatchet(1);
    set({ rotorPositions: next });
  },

  clickPlugSocket: (letter) => {
    const state = get();
    const existingIdx = state.plugboard.findIndex(([a, b]) => a === letter || b === letter);
    if (existingIdx !== -1) {
      foley.playPlugSnap();
      set({
        plugboard: state.plugboard.filter((_, i) => i !== existingIdx),
        pendingPlugSocket: null,
      });
      return;
    }

    if (state.pendingPlugSocket === null) {
      if (state.plugboard.length >= MAX_PLUGBOARD_PAIRS) return;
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
    foley.playPlugSnap();
    set({
      plugboard: [...state.plugboard, pair],
      pendingPlugSocket: null,
    });
  },

  clearPlugboard: () => {
    if (get().plugboard.length === 0 && !get().pendingPlugSocket) return;
    foley.playPlugSnap();
    set({ plugboard: [], pendingPlugSocket: null });
  },
}));
