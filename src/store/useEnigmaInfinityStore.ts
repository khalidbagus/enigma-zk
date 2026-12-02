import { create } from 'zustand';
import { foley } from '../audio/foley';
import { isLetter, type Letter } from '../enigma/engine';
import { ALL_LETTERS } from '../scene/meshContract';
import { createInfinityEvent, appendInfinityEvent } from '../pqc/events';
import {
  createIdleMessageDemoResult,
  evaluateTamperOnDemoCopy,
  releaseDemoBundle,
  restoreUntamperedDemoResult,
  runCompletePqcMessageDemo,
} from '../pqc/messageDemo';
import {
  createEmptyKemMetadata,
  decapsulateForSession,
  encapsulateForSession,
  encryptLetterInKemSession,
  generateKemKeypair,
  releaseKemSession,
} from '../pqc/kem';
import {
  createEmptyDsaMetadata,
  generateDsaKeypair,
  releaseDsaSession,
  signWithSession,
  verifyWithSession,
} from '../pqc/signatures';
import {
  buildBasisMatrix,
  CANONICAL_LATTICE_NODES,
  evaluateLatticeGrid,
  vectorDifference3,
} from '../pqc/playground/lattice';
import { addPolynomialsMod, multiplyPolynomialsNegacyclic, type PolynomialComputationResult } from '../pqc/playground/polynomials';
import { solveToyLwe, type ToyLweResult } from '../pqc/playground/toyLwe';
import {
  applyNoisePerturbation,
  clampQueryPointMath,
  NOISE_LABELS,
  REST_QUERY_POINT_MATH,
} from '../pqc/playground/vectors';
import {
  buildPatchRoute,
  DEFAULT_PATCH_ROUTES,
  GUIDED_PATCH_PRESETS,
  PATCH_MAX_CABLES,
  validatePatchRoute,
} from '../pqc/playground/patchRouting';
import type {
  BasisMatrix,
  BasisPresetId,
  DsaPublicMetadata,
  InfinityEvent,
  InfinityExperienceId,
  InfinityOperationId,
  InfinityScenarioId,
  KemPublicMetadata,
  LatticePointSnapshot,
  MathLessonId,
  MessageDemoResult,
  MlDsaParamId,
  MlKemParamId,
  NoiseDetentLevel,
  PatchRoute,
  TamperTarget,
  Vec3Tuple,
  WorkflowStageId,
} from '../pqc/types';
import type { InfinityConceptId, InfinityControlButtonId } from '../scene/infinityMeshContract';

export interface InfinityScenarioSpec {
  readonly id: InfinityScenarioId;
  readonly title: string;
  readonly shortLabel: string;
  readonly experience: InfinityExperienceId;
  readonly description: string;
}

export const INFINITY_SCENARIOS: Record<InfinityScenarioId, InfinityScenarioSpec> = {
  A: {
    id: 'A',
    title: 'A — Explore a Lattice',
    shortLabel: 'Explore Lattice',
    experience: 'math_lab',
    description:
      'Inspect the 5×5×3 integer lattice, select nodes to measure vectors, highlight X/Y/Z basis arrows, shear the basis B, and observe finite-grid distance to the query point.',
  },
  B: {
    id: 'B',
    title: 'B — Introduce Noise',
    shortLabel: 'Noise & Perturbation',
    experience: 'math_lab',
    description:
      'Rotate the pedestal noise dial (OFF/LOW/MED/HIGH) to apply a bounded educational perturbation vector e and watch the nearest displayed lattice node shift.',
  },
  C: {
    id: 'C',
    title: 'C — Mathematical Computation',
    shortLabel: 'Toy LWE & Polynomials',
    experience: 'math_lab',
    description:
      'Run Toy LWE b = As + e mod q and 4-stage negacyclic polynomial multiplication in Z_q[x]/(x^4+1) across the geared rollers and 4×4 matrix register.',
  },
  D: {
    id: 'D',
    title: 'D — Establish a Shared Key',
    shortLabel: 'ML-KEM KeyGen/Encaps/Decaps',
    experience: 'ml_kem',
    description:
      'Run real FIPS 203 ML-KEM key generation, sender encapsulation, public ciphertext transfer, and independent recipient decapsulation to establish agreement locally.',
  },
  E: {
    id: 'E',
    title: 'E — Sign and Verify',
    shortLabel: 'ML-DSA Sign & Verify',
    experience: 'ml_dsa',
    description:
      'Generate a FIPS 204 ML-DSA signing keypair, mechanically stamp a signature over message bytes, and verify integrity against the trusted public key.',
  },
  F: {
    id: 'F',
    title: 'F — Complete Post-Quantum Message',
    shortLabel: 'Full 4-Stage Message',
    experience: 'ml_kem',
    description:
      'Execute the complete end-to-end demonstration: ML-KEM -> HKDF-SHA-256 -> AES-256-GCM -> ML-DSA -> Verified & Authenticated Recovery.',
  },
  G: {
    id: 'G',
    title: 'G — Tamper Challenge',
    shortLabel: 'Tamper Rejection',
    experience: 'ml_dsa',
    description:
      'Flip the guarded Tamper Switch to corrupt a copied artifact (signature, message, KEM ciphertext, or AES ciphertext) and verify layer-accurate rejection.',
  },
};

export const EXPERIENCE_OPTIONS: readonly InfinityExperienceId[] = ['math_lab', 'ml_kem', 'ml_dsa'];
export const KEM_PARAM_OPTIONS: readonly MlKemParamId[] = ['ML-KEM-512', 'ML-KEM-768', 'ML-KEM-1024'];
export const DSA_PARAM_OPTIONS: readonly MlDsaParamId[] = ['ML-DSA-44', 'ML-DSA-65', 'ML-DSA-87'];
export const MATH_LESSON_OPTIONS: readonly MathLessonId[] = ['lattice', 'toy_lwe', 'polynomials'];

export function getValidOperationsForExperience(
  exp: InfinityExperienceId
): readonly InfinityOperationId[] {
  if (exp === 'math_lab') return ['select', 'transform', 'calculate'];
  if (exp === 'ml_kem') return ['keygen', 'encapsulate', 'decapsulate'];
  return ['keygen', 'sign', 'verify'];
}

const DEFAULT_POLY_F = [3, 5, 2, 7] as const;
const DEFAULT_POLY_G = [2, 1, 6, 4] as const;
const DEFAULT_POLY_Q = 17;

function computeFullPlaygroundState(params: {
  basisPreset: BasisPresetId;
  basisShear: number;
  queryPoint: Vec3Tuple;
  noiseLevel: NoiseDetentLevel;
  selectedNodes: readonly string[];
  polyF: readonly number[];
  polyG: readonly number[];
  polyQ: number;
  polyOp: 'add' | 'multiply';
  lweSeed: number;
  lweNoiseEnabled: boolean;
}) {
  const basisMatrix = buildBasisMatrix(params.basisPreset, params.basisShear);
  const perturbation = applyNoisePerturbation(params.queryPoint, params.noiseLevel);
  const effectiveQuery =
    params.noiseLevel > 0 ? perturbation.perturbedQuery : perturbation.originalQuery;
  const grid = evaluateLatticeGrid(basisMatrix, effectiveQuery);

  let selectedDelta: { delta: Vec3Tuple; length: number } | null = null;
  if (params.selectedNodes.length >= 2) {
    const n0 = grid.nodes.find((n) => n.nodeId === params.selectedNodes[0]);
    const n1 = grid.nodes.find((n) => n.nodeId === params.selectedNodes[1]);
    if (n0 && n1) {
      selectedDelta = vectorDifference3(n0.worldMathPos, n1.worldMathPos);
    }
  }

  const toyLwe = solveToyLwe({
    q: params.polyQ,
    seed: params.lweSeed,
    noiseEnabled: params.lweNoiseEnabled,
  });

  const polyResult =
    params.polyOp === 'add'
      ? addPolynomialsMod(params.polyF, params.polyG, params.polyQ)
      : multiplyPolynomialsNegacyclic(params.polyF, params.polyG, params.polyQ);

  return {
    basisMatrix,
    perturbationVector: perturbation.perturbationVector,
    perturbedQueryPoint: perturbation.perturbedQuery,
    perturbationNorm: perturbation.perturbationNorm,
    latticeSnapshots: grid.nodes,
    nearestNode: grid.nearest,
    selectedDelta,
    toyLwe,
    polyResult,
  };
}

export interface EnigmaInfinityState {
  // Rotor selectors & high-level experience
  experience: InfinityExperienceId;
  scenario: InfinityScenarioId;
  mathLesson: MathLessonId;
  kemParamId: MlKemParamId;
  dsaParamId: MlDsaParamId;
  operation: InfinityOperationId;
  rotorDetents: [number, number, number];

  // Keyboard & lamp state
  messageText: string;
  pressedKey: Letter | null;
  activeLamp: Letter | null;
  pressedButton: InfinityControlButtonId | null;
  liveCipherMode: boolean;
  livePlainStream: string;
  liveCipherStream: string;
  liveCipherCounter: number;

  // Educational Lattice & Math Lab state
  basisPreset: BasisPresetId;
  basisShear: number;
  highlightedBasisAxis: 'X' | 'Y' | 'Z' | null;
  basisMatrix: BasisMatrix;
  queryPoint: Vec3Tuple;
  perturbedQueryPoint: Vec3Tuple;
  perturbationVector: Vec3Tuple;
  perturbationNorm: number;
  noiseLevel: NoiseDetentLevel;
  selectedNodes: string[];
  selectedDelta: { delta: Vec3Tuple; length: number } | null;
  latticeSnapshots: LatticePointSnapshot[];
  nearestNode: LatticePointSnapshot;
  polyF: readonly number[];
  polyG: readonly number[];
  polyQ: number;
  polyOp: 'add' | 'multiply';
  polyResult: PolynomialComputationResult;
  polyStageActive: 0 | 1 | 2 | 3 | 4;
  lweSeed: number;
  lweNoiseEnabled: boolean;
  toyLwe: ToyLweResult;
  patchRoutes: PatchRoute[];
  pendingPatchSocket: string | null;
  patchStatusMessage: string | null;

  // Cryptographic state (public metadata & opaque handles ONLY; zero raw secrets)
  standaloneKemMeta: KemPublicMetadata;
  standaloneDsaMeta: DsaPublicMetadata;
  demoId: string | null;
  demoResult: MessageDemoResult;
  workflowStage: WorkflowStageId;
  keyCapsuleInserted: boolean;
  keyCapsuleLatched: boolean;
  stampPulseCount: number;

  // Tamper challenge (always mutates copies, preserves original demo bundle)
  tamperEnabled: boolean;
  tamperTarget: TamperTarget;

  // Event-driven playback & UI flags
  isPlaying: boolean;
  isPaused: boolean;
  playbackCursor: number;
  playbackSteps: readonly WorkflowStageId[];
  playbackPhase: number;
  playbackSpeed: 0.5 | 1;
  isRunningCrypto: boolean;
  runToken: number;
  events: InfinityEvent[];
  activeConcept: InfinityConceptId;
  isInspectorOpen: boolean;
  reducedMotion: boolean;
  activePulseRouteId: string | null;

  // Actions
  setExperience: (exp: InfinityExperienceId) => void;
  setScenario: (id: InfinityScenarioId) => void;
  setMathLesson: (lesson: MathLessonId) => void;
  setKemParamId: (paramId: MlKemParamId) => void;
  setDsaParamId: (paramId: MlDsaParamId) => void;
  setOperation: (op: InfinityOperationId) => void;
  stepRotorSelector: (slot: 0 | 1 | 2, delta?: number) => void;

  setMessageText: (text: string) => void;
  setLiveCipherMode: (enabled: boolean) => void;
  clearLiveCipherStream: () => void;
  pressPhysicalKey: (letter: Letter, holdMs?: number) => void;
  backspaceMessage: () => void;
  triggerButtonPress: (btn: InfinityControlButtonId) => void;
  setActiveConcept: (concept: InfinityConceptId) => void;
  toggleInspector: () => void;
  setReducedMotion: (v: boolean) => void;
  setPlaybackSpeed: (speed: 0.5 | 1) => void;

  // Math Lab actions
  selectLatticeNode: (nodeId: string) => void;
  clearSelectedNodes: () => void;
  highlightBasisAxis: (axis: 'X' | 'Y' | 'Z' | null) => void;
  setBasisPreset: (preset: BasisPresetId, shear?: number) => void;
  setQueryPoint: (pos: Vec3Tuple) => void;
  resetLatticePlayground: () => void;
  setNoiseLevel: (level: NoiseDetentLevel) => void;
  cycleNoiseLevel: () => void;
  setPolyOperands: (f: readonly number[], g: readonly number[], q?: number, op?: 'add' | 'multiply') => void;
  stepPolynomialStage: () => void;
  regenerateToyLwe: (noiseEnabled?: boolean) => void;
  clickPatchSocket: (letter: string) => void;
  applyGuidedPatchPreset: (index: number) => void;
  resetPatchRoutes: () => void;
  clearAllPatchRoutes: () => void;
  cancelPendingPatch: () => void;
  toggleKeyCapsule: () => void;
  triggerSignatureStampVisual: () => void;

  // Cryptographic execution actions
  runKemKeygen: () => void;
  runKemEncapsulate: () => void;
  runKemDecapsulate: () => void;
  runDsaKeygen: () => void;
  runDsaSign: () => void;
  runDsaVerify: () => void;
  runCompleteMessageDemo: () => Promise<void>;
  setTamperTarget: (target: TamperTarget) => Promise<void>;
  toggleTamperSwitch: (force?: boolean) => Promise<void>;

  // Playback lifecycle
  pausePlayback: () => void;
  resumePlayback: () => void;
  stepPlayback: () => void;
  replayPlayback: () => void;
  advancePlayback: (dt: number) => void;
  resetAll: () => void;
}

const initialPlayground = computeFullPlaygroundState({
  basisPreset: 'orthogonal',
  basisShear: 0,
  queryPoint: REST_QUERY_POINT_MATH,
  noiseLevel: 0,
  selectedNodes: ['INF_LATTICE_NODE_X02_Y02_Z01'],
  polyF: DEFAULT_POLY_F,
  polyG: DEFAULT_POLY_G,
  polyQ: DEFAULT_POLY_Q,
  polyOp: 'multiply',
  lweSeed: 2026,
  lweNoiseEnabled: true,
});

const FULL_PLAYBACK_STEPS: readonly WorkflowStageId[] = [
  'kem_keygen',
  'kem_encapsulate',
  'kem_decapsulate',
  'aes_encrypt',
  'dsa_sign',
  'verify_and_open',
  'complete',
];

let infKeyHoldToken = 0;

export const useEnigmaInfinityStore = create<EnigmaInfinityState>((set, get) => {
  const pushEvent = (
    events: readonly InfinityEvent[],
    type: InfinityEvent['type'],
    label: string,
    detail: string,
    routeId?: string
  ) => appendInfinityEvent(events, createInfinityEvent(type, label, detail, routeId));

  const recomputeMath = (overrides?: {
    basisPreset?: BasisPresetId;
    basisShear?: number;
    queryPoint?: Vec3Tuple;
    noiseLevel?: NoiseDetentLevel;
    selectedNodes?: string[];
    polyF?: readonly number[];
    polyG?: readonly number[];
    polyQ?: number;
    polyOp?: 'add' | 'multiply';
    lweSeed?: number;
    lweNoiseEnabled?: boolean;
  }) => {
    const s = get();
    const basisPreset = overrides?.basisPreset ?? s.basisPreset;
    const basisShear = overrides?.basisShear ?? s.basisShear;
    const queryPoint = overrides?.queryPoint ?? s.queryPoint;
    const noiseLevel = overrides?.noiseLevel ?? s.noiseLevel;
    const selectedNodes = overrides?.selectedNodes ?? s.selectedNodes;
    const polyF = overrides?.polyF ?? s.polyF;
    const polyG = overrides?.polyG ?? s.polyG;
    const polyQ = overrides?.polyQ ?? s.polyQ;
    const polyOp = overrides?.polyOp ?? s.polyOp;
    const lweSeed = overrides?.lweSeed ?? s.lweSeed;
    const lweNoiseEnabled = overrides?.lweNoiseEnabled ?? s.lweNoiseEnabled;

    const computed = computeFullPlaygroundState({
      basisPreset,
      basisShear,
      queryPoint,
      noiseLevel,
      selectedNodes,
      polyF,
      polyG,
      polyQ,
      polyOp,
      lweSeed,
      lweNoiseEnabled,
    });

    set({
      basisPreset,
      basisShear,
      queryPoint,
      noiseLevel,
      selectedNodes,
      polyF,
      polyG,
      polyQ,
      polyOp,
      lweSeed,
      lweNoiseEnabled,
      ...computed,
    });
  };

  return {
    experience: 'ml_kem',
    scenario: 'F',
    mathLesson: 'lattice',
    kemParamId: 'ML-KEM-768',
    dsaParamId: 'ML-DSA-65',
    operation: 'keygen',
    rotorDetents: [1, 1, 0],

    messageText: 'HELLO',
    pressedKey: null,
    activeLamp: null,
    pressedButton: null,
    liveCipherMode: false,
    livePlainStream: '',
    liveCipherStream: '',
    liveCipherCounter: 0,

    basisPreset: 'orthogonal',
    basisShear: 0,
    highlightedBasisAxis: null,
    basisMatrix: initialPlayground.basisMatrix,
    queryPoint: REST_QUERY_POINT_MATH,
    perturbedQueryPoint: initialPlayground.perturbedQueryPoint,
    perturbationVector: initialPlayground.perturbationVector,
    perturbationNorm: initialPlayground.perturbationNorm,
    noiseLevel: 0,
    selectedNodes: ['INF_LATTICE_NODE_X02_Y02_Z01'],
    selectedDelta: initialPlayground.selectedDelta,
    latticeSnapshots: initialPlayground.latticeSnapshots,
    nearestNode: initialPlayground.nearestNode,
    polyF: DEFAULT_POLY_F,
    polyG: DEFAULT_POLY_G,
    polyQ: DEFAULT_POLY_Q,
    polyOp: 'multiply',
    polyResult: initialPlayground.polyResult,
    polyStageActive: 0,
    lweSeed: 2026,
    lweNoiseEnabled: true,
    toyLwe: initialPlayground.toyLwe,
    patchRoutes: [...DEFAULT_PATCH_ROUTES],
    pendingPatchSocket: null,
    patchStatusMessage: '3 default educational routes active.',

    standaloneKemMeta: createEmptyKemMetadata('ML-KEM-768', 'kem-init'),
    standaloneDsaMeta: createEmptyDsaMetadata('ML-DSA-65', 'dsa-init'),
    demoId: null,
    demoResult: createIdleMessageDemoResult('ML-KEM-768', 'ML-DSA-65'),
    workflowStage: 'idle',
    keyCapsuleInserted: false,
    keyCapsuleLatched: true,
    stampPulseCount: 0,

    tamperEnabled: false,
    tamperTarget: 'signature',

    isPlaying: false,
    isPaused: false,
    playbackCursor: 0,
    playbackSteps: FULL_PLAYBACK_STEPS,
    playbackPhase: 0,
    playbackSpeed: 1,
    isRunningCrypto: false,
    runToken: 1,
    events: [],
    activeConcept: 'lattice',
    isInspectorOpen: false,
    reducedMotion: false,
    activePulseRouteId: null,

    setExperience: (exp) => {
      const s = get();
      const validOps = getValidOperationsForExperience(exp);
      const nextOp = validOps.includes(s.operation) ? s.operation : validOps[0];
      const expIdx = EXPERIENCE_OPTIONS.indexOf(exp);
      set({
        experience: exp,
        operation: nextOp,
        rotorDetents: [
          expIdx,
          exp === 'math_lab'
            ? MATH_LESSON_OPTIONS.indexOf(s.mathLesson)
            : exp === 'ml_kem'
              ? KEM_PARAM_OPTIONS.indexOf(s.kemParamId)
              : DSA_PARAM_OPTIONS.indexOf(s.dsaParamId),
          validOps.indexOf(nextOp),
        ],
      });
    },

    setScenario: (id) => {
      const spec = INFINITY_SCENARIOS[id];
      const s = get();
      const validOps = getValidOperationsForExperience(spec.experience);
      set({
        scenario: id,
        experience: spec.experience,
        operation: validOps[0],
        activeConcept:
          id === 'A'
            ? 'lattice'
            : id === 'B'
              ? 'noise'
              : id === 'C'
                ? 'polynomial'
                : id === 'D' || id === 'F'
                  ? 'ml_kem'
                  : id === 'E'
                    ? 'ml_dsa'
                    : 'tamper',
      });
      if (id === 'B' && s.noiseLevel === 0) {
        get().setNoiseLevel(2);
      } else if (id === 'C') {
        set({ polyStageActive: 4 });
      }
      if (id === 'A') {
        set({ mathLesson: 'lattice' });
      } else if (id === 'C') {
        set({ mathLesson: 'polynomials' });
      }
    },

    setMathLesson: (mathLesson) => {
      const s = get();
      set({
        mathLesson,
        rotorDetents: [s.rotorDetents[0], MATH_LESSON_OPTIONS.indexOf(mathLesson), s.rotorDetents[2]],
      });
    },

    setKemParamId: (kemParamId) => {
      const s = get();
      // Invalidate dependent sessions and release secrets when algorithm changes
      releaseKemSession(s.standaloneKemMeta.sessionId);
      releaseDemoBundle(s.demoId);
      set({
        kemParamId,
        runToken: s.runToken + 1,
        standaloneKemMeta: createEmptyKemMetadata(kemParamId),
        liveCipherMode: false,
        livePlainStream: '',
        liveCipherStream: '',
        liveCipherCounter: 0,
        activeLamp: null,
        demoId: null,
        demoResult: createIdleMessageDemoResult(kemParamId, s.dsaParamId),
        workflowStage: 'idle',
        keyCapsuleInserted: false,
        tamperEnabled: false,
        isPlaying: false,
        isPaused: false,
        rotorDetents: [
          EXPERIENCE_OPTIONS.indexOf(s.experience),
          s.experience === 'ml_kem' ? KEM_PARAM_OPTIONS.indexOf(kemParamId) : s.rotorDetents[1],
          s.rotorDetents[2],
        ],
      });
    },

    setDsaParamId: (dsaParamId) => {
      const s = get();
      releaseDsaSession(s.standaloneDsaMeta.sessionId);
      releaseDemoBundle(s.demoId);
      set({
        dsaParamId,
        runToken: s.runToken + 1,
        standaloneDsaMeta: createEmptyDsaMetadata(dsaParamId),
        demoId: null,
        demoResult: createIdleMessageDemoResult(s.kemParamId, dsaParamId),
        workflowStage: 'idle',
        tamperEnabled: false,
        isPlaying: false,
        isPaused: false,
        rotorDetents: [
          EXPERIENCE_OPTIONS.indexOf(s.experience),
          s.experience === 'ml_dsa' ? DSA_PARAM_OPTIONS.indexOf(dsaParamId) : s.rotorDetents[1],
          s.rotorDetents[2],
        ],
      });
    },

    setOperation: (op) => {
      const s = get();
      const valid = getValidOperationsForExperience(s.experience);
      if (!valid.includes(op)) return;
      set({
        operation: op,
        rotorDetents: [s.rotorDetents[0], s.rotorDetents[1], valid.indexOf(op)],
      });
    },

    stepRotorSelector: (slot, delta = 1) => {
      foley.playEncoderDetent();
      const s = get();
      const nextStep = (idx: number, len: number) => (((idx + delta) % len) + len) % len;
      if (slot === 0) {
        const idx = nextStep(EXPERIENCE_OPTIONS.indexOf(s.experience), EXPERIENCE_OPTIONS.length);
        get().setExperience(EXPERIENCE_OPTIONS[idx]);
      } else if (slot === 1) {
        if (s.experience === 'math_lab') {
          const idx = nextStep(MATH_LESSON_OPTIONS.indexOf(s.mathLesson), MATH_LESSON_OPTIONS.length);
          get().setMathLesson(MATH_LESSON_OPTIONS[idx]);
        } else if (s.experience === 'ml_kem') {
          const idx = nextStep(KEM_PARAM_OPTIONS.indexOf(s.kemParamId), KEM_PARAM_OPTIONS.length);
          get().setKemParamId(KEM_PARAM_OPTIONS[idx]);
        } else {
          const idx = nextStep(DSA_PARAM_OPTIONS.indexOf(s.dsaParamId), DSA_PARAM_OPTIONS.length);
          get().setDsaParamId(DSA_PARAM_OPTIONS[idx]);
        }
      } else {
        const validOps = getValidOperationsForExperience(s.experience);
        const idx = nextStep(Math.max(0, validOps.indexOf(s.operation)), validOps.length);
        get().setOperation(validOps[idx]);
      }
    },

    setMessageText: (text) => {
      const s = get();
      if (text === s.messageText) return;
      // Dependent results invalidated when message input changes
      releaseDemoBundle(s.demoId);
      set({
        messageText: text,
        demoId: null,
        demoResult: createIdleMessageDemoResult(s.kemParamId, s.dsaParamId),
        workflowStage: 'idle',
        tamperEnabled: false,
        isPlaying: false,
        standaloneDsaMeta: s.standaloneDsaMeta.hasSignature
          ? { ...s.standaloneDsaMeta, verified: null, hasSignature: false, signatureFingerprint: null }
          : s.standaloneDsaMeta,
      });
    },

    setLiveCipherMode: (enabled) => {
      const s = get();
      if (enabled && s.standaloneKemMeta.secretsMatch !== true) {
        get().runKemDecapsulate();
      }
      foley.playEncoderDetent();
      set({
        liveCipherMode: enabled,
        activeLamp: null,
        activeConcept: 'ml_kem',
      });
    },

    clearLiveCipherStream: () => {
      set({
        livePlainStream: '',
        liveCipherStream: '',
        activeLamp: null,
      });
    },

    pressPhysicalKey: (letter, holdMs = 170) => {
      const upper = letter.toUpperCase();
      if (!isLetter(upper)) return;
      const typed = upper as Letter;
      foley.playModernKeySwitch();
      foley.playLampRelay();

      const token = ++infKeyHoldToken;
      const s = get();

      if (s.liveCipherMode) {
        if (s.standaloneKemMeta.secretsMatch !== true) {
          get().runKemDecapsulate();
        }
        const cur = get();
        const sessionId = cur.standaloneKemMeta.sessionId;
        const counterSnapshot = cur.liveCipherCounter;
        const runSnapshot = cur.runToken;

        releaseDemoBundle(cur.demoId);
        set({
          pressedKey: typed,
          livePlainStream: (cur.livePlainStream + typed).slice(-32),
          liveCipherCounter: counterSnapshot + 1,
          demoId: null,
          demoResult: createIdleMessageDemoResult(cur.kemParamId, cur.dsaParamId),
          workflowStage: 'idle',
          tamperEnabled: false,
        });

        setTimeout(() => {
          if (infKeyHoldToken === token) {
            set({ pressedKey: null });
          }
        }, holdMs);

        void encryptLetterInKemSession(sessionId, typed, counterSnapshot)
          .then(({ cipherByte, cipherHex }) => {
            const nowState = get();
            if (nowState.runToken !== runSnapshot || !nowState.liveCipherMode) return;
            const cipherChar = ALL_LETTERS[cipherByte % 26] ?? typed;
            set({
              activeLamp: cipherChar,
              liveCipherStream: (nowState.liveCipherStream + cipherChar).slice(-32),
              events: pushEvent(
                nowState.events,
                'PQC_AES_ENCRYPTED',
                `Live Key ${typed} -> ${cipherChar}`,
                `AES-256-GCM ciphertext byte 0x${cipherHex} (${cipherByte} mod 26)`
              ),
            });
          })
          .catch(() => {
            // Ignored if session reset/switched mid-encryption
          });
        return;
      }

      const nextMsg = (s.messageText + typed).slice(0, 64);
      releaseDemoBundle(s.demoId);

      set({
        messageText: nextMsg,
        pressedKey: typed,
        activeLamp: typed,
        demoId: null,
        demoResult: createIdleMessageDemoResult(s.kemParamId, s.dsaParamId),
        workflowStage: 'idle',
        tamperEnabled: false,
      });

      setTimeout(() => {
        if (infKeyHoldToken === token) {
          set({ pressedKey: null });
        }
      }, holdMs);
    },

    backspaceMessage: () => {
      const s = get();
      foley.playModernKeySwitch();
      if (s.liveCipherMode) {
        set({
          livePlainStream: s.livePlainStream.slice(0, -1),
          liveCipherStream: s.liveCipherStream.slice(0, -1),
          activeLamp: null,
        });
        return;
      }
      if (s.messageText.length === 0) return;
      releaseDemoBundle(s.demoId);
      set({
        messageText: s.messageText.slice(0, -1),
        activeLamp: null,
        demoId: null,
        demoResult: createIdleMessageDemoResult(s.kemParamId, s.dsaParamId),
        workflowStage: 'idle',
        tamperEnabled: false,
      });
    },

    triggerButtonPress: (btn) => {
      foley.playEncoderDetent();
      set({ pressedButton: btn });
      setTimeout(() => {
        if (get().pressedButton === btn) set({ pressedButton: null });
      }, 150);

      switch (btn) {
        case 'INF_BTN_RUN':
          void get().runCompleteMessageDemo();
          break;
        case 'INF_BTN_PAUSE':
          if (get().isPaused) get().resumePlayback();
          else get().pausePlayback();
          break;
        case 'INF_BTN_STEP':
          get().stepPlayback();
          break;
        case 'INF_BTN_RESET':
          get().resetAll();
          break;
        case 'INF_BTN_KEYGEN':
          if (get().experience === 'ml_dsa') get().runDsaKeygen();
          else get().runKemKeygen();
          break;
        case 'INF_BTN_SEND':
          get().runKemEncapsulate();
          break;
        case 'INF_BTN_SIGN':
          get().runDsaSign();
          break;
        case 'INF_BTN_VERIFY':
          if (get().experience === 'ml_kem') get().runKemDecapsulate();
          else get().runDsaVerify();
          break;
      }
    },

    setActiveConcept: (activeConcept) => set({ activeConcept }),
    toggleInspector: () => set((s) => ({ isInspectorOpen: !s.isInspectorOpen })),
    setReducedMotion: (reducedMotion) => set({ reducedMotion }),

    selectLatticeNode: (nodeId) => {
      if (!CANONICAL_LATTICE_NODES.some((n) => n.id === nodeId)) return;
      foley.playLatticePing();
      const s = get();
      const exists = s.selectedNodes.includes(nodeId);
      const next = exists
        ? s.selectedNodes.filter((id) => id !== nodeId)
        : [...s.selectedNodes, nodeId].slice(-2);
      recomputeMath({ selectedNodes: next });
      set({ activeConcept: 'lattice' });
    },

    clearSelectedNodes: () => recomputeMath({ selectedNodes: [] }),

    highlightBasisAxis: (axis) => {
      foley.playEncoderDetent();
      set((s) => ({
        highlightedBasisAxis: s.highlightedBasisAxis === axis ? null : axis,
        activeConcept: 'basis',
      }));
    },

    setBasisPreset: (basisPreset, basisShear) => {
      foley.playLatticePing();
      recomputeMath({
        basisPreset,
        basisShear: basisShear !== undefined ? basisShear : basisPreset === 'orthogonal' ? 0 : get().basisShear,
      });
      const s = get();
      set({
        activeConcept: 'basis',
        events: pushEvent(
          s.events,
          'PLAYGROUND_BASIS_CHANGED',
          'Lattice Basis Updated',
          `${s.basisMatrix.label} (nearest ${s.nearestNode.nodeId})`,
          'mathematical_processing'
        ),
      });
    },

    setQueryPoint: (pos) => {
      const clamped = clampQueryPointMath(pos);
      recomputeMath({ queryPoint: clamped });
      const s = get();
      set({
        events: pushEvent(
          s.events,
          'PLAYGROUND_QUERY_MOVED',
          'Query Vector Moved',
          `t=[${clamped.join(', ')}] -> nearest ${s.nearestNode.nodeId} (d=${s.nearestNode.distanceToQuery})`,
          'noise_visualization'
        ),
      });
    },

    resetLatticePlayground: () => {
      foley.playLatticePing();
      recomputeMath({
        basisPreset: 'orthogonal',
        basisShear: 0,
        queryPoint: REST_QUERY_POINT_MATH,
        noiseLevel: 0,
        selectedNodes: ['INF_LATTICE_NODE_X02_Y02_Z01'],
      });
      set({ highlightedBasisAxis: null });
    },

    setNoiseLevel: (noiseLevel) => {
      foley.playNoiseBurst();
      recomputeMath({ noiseLevel });
      const s = get();
      set({
        activeConcept: 'noise',
        activePulseRouteId: 'noise_visualization',
        events: pushEvent(
          s.events,
          'PLAYGROUND_NOISE_APPLIED',
          `Perturbation Dial: ${NOISE_LABELS[noiseLevel]}`,
          `||e||=${s.perturbationNorm} (educational math only) -> nearest ${s.nearestNode.nodeId}`,
          'noise_visualization'
        ),
      });
    },

    cycleNoiseLevel: () => {
      const next = (((get().noiseLevel + 1) % 4) as NoiseDetentLevel);
      get().setNoiseLevel(next);
    },

    setPolyOperands: (polyF, polyG, polyQ, polyOp) => {
      foley.playGearTick();
      recomputeMath({ polyF, polyG, polyQ, polyOp });
      const s = get();
      set({
        polyStageActive: 4,
        activeConcept: 'polynomial',
        activePulseRouteId: 'mathematical_processing',
        events: pushEvent(
          s.events,
          'PLAYGROUND_POLYNOMIAL_RESULT',
          `Z_${s.polyQ}[x]/(x^4+1) ${s.polyOp}`,
          `Result ${s.polyResult.formatted}`,
          'mathematical_processing'
        ),
      });
    },

    stepPolynomialStage: () => {
      foley.playGearTick();
      const s = get();
      const nextStage = (((s.polyStageActive % 4) + 1) as 1 | 2 | 3 | 4);
      set({
        polyStageActive: nextStage,
        activeConcept: 'polynomial',
        activePulseRouteId: 'mathematical_processing',
      });
    },

    regenerateToyLwe: (noiseEnabled) => {
      foley.playGearTick();
      const s = get();
      recomputeMath({
        lweSeed: (s.lweSeed + 17) % 99991,
        lweNoiseEnabled: noiseEnabled ?? s.lweNoiseEnabled,
      });
      set({ activeConcept: 'matrix' });
    },

    clickPatchSocket: (letter) => {
      const upper = letter.toUpperCase();
      const s = get();
      // Disconnect existing cable plugged into this socket
      const existingIdx = s.patchRoutes.findIndex(
        (r) => r.fromSocket === upper || r.toSocket === upper
      );
      if (existingIdx !== -1) {
        foley.playPlugSnap();
        const removed = s.patchRoutes[existingIdx];
        const nextRoutes = s.patchRoutes.filter((_, i) => i !== existingIdx);
        set({
          patchRoutes: nextRoutes,
          pendingPatchSocket: null,
          patchStatusMessage: `Disconnected cable ${removed.fromSocket}-${removed.toSocket}.`,
          activeConcept: 'patchbay',
        });
        return;
      }

      if (!s.pendingPatchSocket) {
        foley.playEncoderDetent();
        set({
          pendingPatchSocket: upper,
          patchStatusMessage: `Pending patch from [${upper}] — select destination socket.`,
          activeConcept: 'patchbay',
        });
        return;
      }

      if (s.pendingPatchSocket === upper) {
        set({ pendingPatchSocket: null, patchStatusMessage: 'Patch selection cancelled.' });
        return;
      }

      if (s.patchRoutes.length >= PATCH_MAX_CABLES) {
        foley.playTamperReject();
        set({
          pendingPatchSocket: null,
          patchStatusMessage: '3-cable patchbay capacity reached. Unplug an existing jack first.',
        });
        return;
      }

      const check = validatePatchRoute(s.pendingPatchSocket, upper);
      if (!check.valid) {
        foley.playTamperReject();
        set({
          pendingPatchSocket: null,
          patchStatusMessage: `Rejected route ${s.pendingPatchSocket}-${upper}: ${check.reason}`,
        });
        return;
      }

      const route = buildPatchRoute(s.pendingPatchSocket, upper);
      foley.playPlugSnap();
      set({
        patchRoutes: [...s.patchRoutes, route],
        pendingPatchSocket: null,
        patchStatusMessage: `Patched ${route.fromSocket} -> ${route.toSocket} (${route.description}).`,
        events: pushEvent(
          s.events,
          'PLAYGROUND_ROUTE_CHANGED',
          `Patch ${route.fromSocket} -> ${route.toSocket}`,
          route.description
        ),
        activeConcept: 'patchbay',
      });
    },

    applyGuidedPatchPreset: (index) => {
      const preset = GUIDED_PATCH_PRESETS[index];
      if (!preset) return;
      foley.playPlugSnap();
      const routes = preset.routes.map(([a, b]) => buildPatchRoute(a, b));
      set((s) => ({
        patchRoutes: routes,
        pendingPatchSocket: null,
        patchStatusMessage: `Loaded preset: ${preset.label}`,
        events: pushEvent(s.events, 'PLAYGROUND_ROUTE_CHANGED', preset.label, 'Applied 3-cable guided routing'),
        activeConcept: 'patchbay',
      }));
    },

    resetPatchRoutes: () => {
      foley.playPlugSnap();
      set({
        patchRoutes: [...DEFAULT_PATCH_ROUTES],
        pendingPatchSocket: null,
        patchStatusMessage: 'Restored default 3-cable educational routing.',
      });
    },

    clearAllPatchRoutes: () => {
      foley.playPlugSnap();
      set({
        patchRoutes: [],
        pendingPatchSocket: null,
        patchStatusMessage: 'Unplugged all patchbay cables — click any two sockets (A–Z) to patch.',
      });
    },

    cancelPendingPatch: () => {
      const s = get();
      if (!s.pendingPatchSocket) return;
      foley.playEncoderDetent();
      set({
        pendingPatchSocket: null,
        patchStatusMessage: 'Patch selection cancelled.',
      });
    },

    toggleKeyCapsule: () => {
      foley.playCapsuleSlide();
      set((s) => ({
        keyCapsuleInserted: !s.keyCapsuleInserted,
        keyCapsuleLatched: !s.keyCapsuleInserted,
        activeConcept: 'key_capsule',
      }));
    },

    triggerSignatureStampVisual: () => {
      foley.playSignatureStamp();
      set((s) => ({ stampPulseCount: s.stampPulseCount + 1, activeConcept: 'ml_dsa' }));
    },

    runKemKeygen: () => {
      const s = get();
      releaseKemSession(s.standaloneKemMeta.sessionId);
      const meta = generateKemKeypair(s.kemParamId);
      foley.playEncoderDetent();
      set({
        standaloneKemMeta: meta,
        workflowStage: 'kem_keygen',
        keyCapsuleInserted: false,
        activePulseRouteId: 'key_generation',
        events: pushEvent(
          s.events,
          'PQC_KEYGEN_COMPLETED',
          `${s.kemParamId} KeyGen`,
          `Recipient ek=${meta.publicKeyBytesLen} B, dk=${meta.secretKeyBytesLen} B (local only), fp=${meta.publicKeyFingerprint}`,
          'public_key_transfer'
        ),
      });
    },

    runKemEncapsulate: () => {
      const s = get();
      if (!s.standaloneKemMeta.hasKeypair) {
        get().runKemKeygen();
      }
      const cur = get();
      const meta = encapsulateForSession(cur.standaloneKemMeta.sessionId);
      foley.playVerifyChime();
      set({
        standaloneKemMeta: meta,
        workflowStage: 'kem_encapsulate',
        activePulseRouteId: 'kem_ciphertext_transfer',
        events: pushEvent(
          cur.events,
          'PQC_ENCAPSULATION_COMPLETED',
          `${cur.kemParamId} Encapsulate`,
          `CT=${meta.ciphertextBytesLen} B (fp=${meta.ciphertextFingerprint}); Sender shared secret K_S held locally`,
          'kem_ciphertext_transfer'
        ),
      });
    },

    runKemDecapsulate: () => {
      const s = get();
      if (!s.standaloneKemMeta.hasCiphertext) {
        get().runKemEncapsulate();
      }
      const cur = get();
      const meta = decapsulateForSession(cur.standaloneKemMeta.sessionId);
      if (meta.secretsMatch) {
        foley.playVerifyChime();
        foley.playCapsuleSlide();
      } else {
        foley.playTamperReject();
      }
      set({
        standaloneKemMeta: meta,
        workflowStage: meta.secretsMatch ? 'kem_decapsulate' : 'rejected',
        keyCapsuleInserted: Boolean(meta.secretsMatch),
        keyCapsuleLatched: true,
        activePulseRouteId: 'shared_secret_confirmation',
        events: pushEvent(
          cur.events,
          meta.secretsMatch ? 'PQC_SECRET_AGREEMENT' : 'PQC_AUTHENTICATION_FAILED',
          meta.secretsMatch ? `${cur.kemParamId} Shared Secret Agreed` : `${cur.kemParamId} Decap Mismatch`,
          meta.secretsMatch
            ? `Independent K_R == K_S (fp=${meta.recipientSharedFingerprint}); capsule seated locally`
            : meta.error ?? 'Secret mismatch',
          'shared_secret_confirmation'
        ),
      });
    },

    runDsaKeygen: () => {
      const s = get();
      releaseDsaSession(s.standaloneDsaMeta.sessionId);
      const meta = generateDsaKeypair(s.dsaParamId);
      foley.playEncoderDetent();
      set({
        standaloneDsaMeta: meta,
        workflowStage: 'idle',
        events: pushEvent(
          s.events,
          'PQC_KEYGEN_COMPLETED',
          `${s.dsaParamId} Signing KeyGen`,
          `Trusted pk=${meta.publicKeyBytesLen} B, sk=${meta.secretKeyBytesLen} B, fp=${meta.publicKeyFingerprint}`
        ),
      });
    },

    runDsaSign: () => {
      const s = get();
      if (!s.standaloneDsaMeta.hasKeypair) {
        get().runDsaKeygen();
      }
      const cur = get();
      const msgBytes = new TextEncoder().encode(cur.messageText);
      const meta = signWithSession(cur.standaloneDsaMeta.sessionId, msgBytes);
      foley.playSignatureStamp();
      set({
        standaloneDsaMeta: meta,
        workflowStage: 'dsa_sign',
        stampPulseCount: cur.stampPulseCount + 1,
        activePulseRouteId: 'signing',
        events: pushEvent(
          cur.events,
          'PQC_SIGNATURE_CREATED',
          `${cur.dsaParamId} Signed`,
          `sig=${meta.signatureBytesLen} B (fp=${meta.signatureFingerprint}) over ${msgBytes.byteLength} message bytes`,
          'signing'
        ),
      });
    },

    runDsaVerify: () => {
      const s = get();
      if (!s.standaloneDsaMeta.hasSignature) {
        get().runDsaSign();
      }
      const cur = get();
      const msgBytes = new TextEncoder().encode(cur.messageText);
      const meta = verifyWithSession(cur.standaloneDsaMeta.sessionId, msgBytes);
      if (meta.verified) foley.playVerifyChime();
      else foley.playTamperReject();
      set({
        standaloneDsaMeta: meta,
        workflowStage: meta.verified ? 'complete' : 'rejected',
        activePulseRouteId: 'verification',
        events: pushEvent(
          cur.events,
          meta.verified ? 'PQC_SIGNATURE_VERIFIED' : 'PQC_AUTHENTICATION_FAILED',
          meta.verified ? `${cur.dsaParamId}: VALID` : `${cur.dsaParamId}: INVALID`,
          meta.verified
            ? `Signature matches trusted pk (${meta.publicKeyFingerprint})`
            : meta.error ?? 'Signature verification failed',
          'verification'
        ),
      });
    },

    runCompleteMessageDemo: async () => {
      const s = get();
      if (!s.messageText.trim()) return;
      const myToken = s.runToken + 1;
      releaseDemoBundle(s.demoId);
      set({
        runToken: myToken,
        isRunningCrypto: true,
        activeLamp: null,
        tamperEnabled: false,
        workflowStage: 'kem_keygen',
        isPlaying: false,
        isPaused: false,
        playbackCursor: 0,
        playbackPhase: 0,
      });

      let demoBundle: Awaited<ReturnType<typeof runCompletePqcMessageDemo>>;
      try {
        demoBundle = await runCompletePqcMessageDemo({
          plaintext: s.messageText,
          kemParamId: s.kemParamId,
          dsaParamId: s.dsaParamId,
        });
      } catch (err) {
        if (get().runToken !== myToken) {
          return;
        }
        set({ isRunningCrypto: false });
        throw err;
      }

      const { demoId, result } = demoBundle;

      // Run-token guard: discard stale completion if user reset/changed algorithm mid-flight
      if (get().runToken !== myToken) {
        releaseDemoBundle(demoId);
        return;
      }

      const cur = get();
      const firstStage: WorkflowStageId = cur.reducedMotion ? 'complete' : 'kem_keygen';
      if (cur.reducedMotion) {
        foley.playVerifyChime();
      } else {
        foley.playCapsuleSlide();
      }

      let ev = cur.events;
      ev = pushEvent(
        ev,
        'PQC_SECRET_AGREEMENT',
        `${cur.kemParamId} Shared Secret Agreed`,
        `ek=${result.kem.publicKeyBytesLen} B, ct=${result.kem.ciphertextBytesLen} B, K_R==K_S fp=${result.kem.recipientSharedFingerprint}`,
        'kem_ciphertext_transfer'
      );
      ev = pushEvent(
        ev,
        'PQC_AES_ENCRYPTED',
        'HKDF-SHA-256 -> AES-256-GCM',
        `Envelope=${result.envelope?.totalEnvelopeBytes ?? 0} B, CT=${result.envelope?.aesCiphertextBytesLen ?? 0} B + 16 B tag`,
        'aes_gcm_message_demo'
      );
      ev = pushEvent(
        ev,
        'PQC_SIGNATURE_CREATED',
        `${cur.dsaParamId} Envelope Signed`,
        `sig=${result.dsa.signatureBytesLen} B (fp=${result.dsa.signatureFingerprint})`,
        'signing'
      );
      ev = pushEvent(
        ev,
        'PQC_MESSAGE_RECOVERED',
        'Signature Valid · GCM Verified',
        `Recovered message via authenticated decryption`,
        'verification'
      );

      set({
        demoId,
        demoResult: result,
        standaloneKemMeta: result.kem,
        standaloneDsaMeta: result.dsa,
        isRunningCrypto: false,
        workflowStage: firstStage,
        keyCapsuleInserted: true,
        keyCapsuleLatched: true,
        stampPulseCount: cur.stampPulseCount + 1,
        isPlaying: !cur.reducedMotion,
        isPaused: false,
        playbackCursor: cur.reducedMotion ? FULL_PLAYBACK_STEPS.length - 1 : 0,
        playbackPhase: 0,
        activePulseRouteId: cur.reducedMotion ? 'verification' : 'public_key_transfer',
        events: ev,
      });
    },

    setTamperTarget: async (tamperTarget) => {
      set({ tamperTarget });
      if (get().tamperEnabled) {
        await get().toggleTamperSwitch(true);
      }
    },

    toggleTamperSwitch: async (force) => {
      const s = get();
      const next = force !== undefined ? force : !s.tamperEnabled;
      if (!s.demoId) {
        foley.playEncoderDetent();
        set({ tamperEnabled: next, activeConcept: 'tamper' });
        return;
      }

      if (!next) {
        const restored = restoreUntamperedDemoResult(s.demoId);
        if (restored) {
          foley.playVerifyChime();
          set({
            tamperEnabled: false,
            demoResult: restored,
            standaloneKemMeta: restored.kem,
            standaloneDsaMeta: restored.dsa,
            workflowStage: restored.stage,
            keyCapsuleInserted: Boolean(restored.secretAgreed),
            activePulseRouteId: 'verification',
            events: pushEvent(
              s.events,
              'PQC_MESSAGE_RECOVERED',
              'Tamper Off · Original Restored',
              'Restored verified original envelope cleanly.'
            ),
          });
        }
        return;
      }

      const rejected = await evaluateTamperOnDemoCopy(s.demoId, s.tamperTarget);
      foley.playTamperReject();
      set({
        tamperEnabled: true,
        activeLamp: null,
        demoResult: rejected,
        standaloneKemMeta: rejected.kem,
        standaloneDsaMeta: rejected.dsa,
        workflowStage: 'rejected',
        keyCapsuleInserted: Boolean(rejected.secretAgreed),
        isPlaying: false,
        activePulseRouteId: 'verification',
        events: pushEvent(
          s.events,
          'PQC_AUTHENTICATION_FAILED',
          `Tamper Rejected (${rejected.failureLayer.toUpperCase()})`,
          rejected.failureReason ?? 'Verification failed cleanly.'
        ),
      });
    },

    pausePlayback: () => set({ isPaused: true }),
    resumePlayback: () =>
      set((s) => ({ isPaused: false, isPlaying: s.playbackCursor < s.playbackSteps.length - 1 })),

    stepPlayback: () => {
      const s = get();
      if (!s.demoId) {
        void get().runCompleteMessageDemo();
        return;
      }
      const nextIdx = Math.min(s.playbackSteps.length - 1, s.playbackCursor + 1);
      const nextStage = s.playbackSteps[nextIdx];
      if (nextStage === 'dsa_sign') foley.playSignatureStamp();
      else if (nextStage === 'complete') foley.playVerifyChime();
      else foley.playGearTick();
      set({
        playbackCursor: nextIdx,
        playbackPhase: 0,
        workflowStage: nextStage,
        isPaused: nextIdx < s.playbackSteps.length - 1,
        isPlaying: nextIdx < s.playbackSteps.length - 1,
      });
    },

    replayPlayback: () => {
      const s = get();
      if (!s.demoId) return;
      foley.playCapsuleSlide();
      set({
        playbackCursor: 0,
        playbackPhase: 0,
        workflowStage: s.playbackSteps[0],
        isPlaying: true,
        isPaused: false,
      });
    },

    setPlaybackSpeed: (playbackSpeed) => set({ playbackSpeed }),

    advancePlayback: (dt) => {
      const s = get();
      if (!s.isPlaying || s.isPaused) return;
      const stageDurations: Record<WorkflowStageId, number> = {
        idle: 1.0,
        kem_keygen: 1.6,
        kem_encapsulate: 1.8,
        kem_decapsulate: 1.8,
        aes_encrypt: 2.6,
        dsa_sign: 1.8,
        verify_and_open: 2.6,
        complete: 0.8,
        rejected: 1.0,
      };
      const currStage = s.playbackSteps[s.playbackCursor] ?? s.workflowStage;
      const stageDur = (stageDurations[currStage] ?? 1.8) / s.playbackSpeed;
      const nextPhase = s.playbackPhase + dt / stageDur;
      if (nextPhase < 1) {
        set({ playbackPhase: nextPhase });
        return;
      }
      const nextCursor = s.playbackCursor + 1;
      if (nextCursor >= s.playbackSteps.length) {
        set({
          playbackCursor: s.playbackSteps.length - 1,
          playbackPhase: 1,
          workflowStage: 'complete',
          isPlaying: false,
          activePulseRouteId: 'verification',
        });
        return;
      }
      const nextStage = s.playbackSteps[nextCursor];
      if (nextStage === 'dsa_sign') foley.playSignatureStamp();
      else if (nextStage === 'complete') foley.playVerifyChime();
      else foley.playGearTick();

      const routeMap: Partial<Record<WorkflowStageId, string>> = {
        kem_keygen: 'public_key_transfer',
        kem_encapsulate: 'kem_ciphertext_transfer',
        kem_decapsulate: 'shared_secret_confirmation',
        aes_encrypt: 'aes_gcm_message_demo',
        dsa_sign: 'signing',
        verify_and_open: 'verification',
        complete: 'verification',
      };

      set({
        playbackCursor: nextCursor,
        playbackPhase: 0,
        workflowStage: nextStage,
        isPlaying: nextStage !== 'complete',
        activePulseRouteId: routeMap[nextStage] ?? null,
      });
    },

    resetAll: () => {
      const s = get();
      releaseKemSession(s.standaloneKemMeta.sessionId);
      releaseDsaSession(s.standaloneDsaMeta.sessionId);
      releaseDemoBundle(s.demoId);
      foley.playCapsuleSlide();

      const resetPlay = computeFullPlaygroundState({
        basisPreset: 'orthogonal',
        basisShear: 0,
        queryPoint: REST_QUERY_POINT_MATH,
        noiseLevel: 0,
        selectedNodes: ['INF_LATTICE_NODE_X02_Y02_Z01'],
        polyF: DEFAULT_POLY_F,
        polyG: DEFAULT_POLY_G,
        polyQ: DEFAULT_POLY_Q,
        polyOp: 'multiply',
        lweSeed: 2026,
        lweNoiseEnabled: true,
      });

      set({
        runToken: s.runToken + 1,
        pressedKey: null,
        activeLamp: null,
        pressedButton: null,
        liveCipherMode: false,
        livePlainStream: '',
        liveCipherStream: '',
        liveCipherCounter: 0,
        basisPreset: 'orthogonal',
        basisShear: 0,
        highlightedBasisAxis: null,
        queryPoint: REST_QUERY_POINT_MATH,
        noiseLevel: 0,
        selectedNodes: ['INF_LATTICE_NODE_X02_Y02_Z01'],
        polyF: DEFAULT_POLY_F,
        polyG: DEFAULT_POLY_G,
        polyQ: DEFAULT_POLY_Q,
        polyOp: 'multiply',
        polyStageActive: 0,
        lweSeed: 2026,
        lweNoiseEnabled: true,
        ...resetPlay,
        patchRoutes: [...DEFAULT_PATCH_ROUTES],
        pendingPatchSocket: null,
        patchStatusMessage: 'Reset to default 3-cable educational routing.',
        standaloneKemMeta: createEmptyKemMetadata(s.kemParamId),
        standaloneDsaMeta: createEmptyDsaMetadata(s.dsaParamId),
        demoId: null,
        demoResult: createIdleMessageDemoResult(s.kemParamId, s.dsaParamId),
        workflowStage: 'idle',
        keyCapsuleInserted: false,
        keyCapsuleLatched: true,
        tamperEnabled: false,
        isPlaying: false,
        isPaused: false,
        playbackCursor: 0,
        playbackPhase: 0,
        isRunningCrypto: false,
        activePulseRouteId: null,
        events: [],
      });
    },
  };
});
