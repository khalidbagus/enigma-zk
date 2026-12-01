import type * as THREE from 'three';
import type { QuantumStateId } from '../quantum/types';
import type { QuantumConceptId, QuantumControlButtonId } from '../store/useQuantumStore';
import { REQUIRED_MESH_NAMES, type MeshContractReport } from './meshContract';

export const Q_KEY_BIT_NAMES: readonly string[] = Array.from(
  { length: 16 },
  (_, idx) => `Q_KEY_BIT_${String(idx + 1).padStart(2, '0')}`
);

export const Q_SIFT_LED_NAMES = [
  'Q_SIFT_RAW_LED',
  'Q_SIFT_BASIS_LED',
  'Q_SIFT_ACCEPT_LED',
  'Q_SIFT_DISCARD_LED',
  'Q_SIFT_ERROR_LED',
] as const;

export const Q_BUTTON_NAMES: readonly QuantumControlButtonId[] = [
  'Q_BTN_RUN',
  'Q_BTN_PAUSE',
  'Q_BTN_STEP',
  'Q_BTN_RESET',
  'Q_BTN_AUTO',
  'Q_BTN_MANUAL',
  'Q_BTN_BASIS_Z',
  'Q_BTN_BASIS_X',
] as const;

export const Q_OPTICAL_GLASS_NAMES = [
  'Q_BLOCH_SPHERE',
  'Q_OPTICAL_TUBE_LEFT',
  'Q_OPTICAL_TUBE_RIGHT',
  'Q_EVE_WINDOW',
  'Q_QRNG_TUBE',
  'Q_SIFT_WINDOW',
  'Q_KEY_MATRIX_WINDOW',
  'Q_BOB_BEAM_SPLITTER',
  'Q_EVE_PRISM',
] as const;

export const Q_REQUIRED_NODES: readonly string[] = [
  'Q_OPTICAL_GANTRY',
  'Q_ALICE_EMITTER',
  'Q_ALICE_APERTURE',
  'Q_ALICE_BASIS_SELECTOR',
  'Q_ALICE_STATE_LED',
  'Q_ALICE_OPTICAL_OUT',
  'Q_BOB_OPTICAL_IN',
  'Q_BOB_ANALYZER',
  'Q_BOB_BEAM_SPLITTER',
  'Q_BOB_DETECTOR_0',
  'Q_BOB_DETECTOR_0_LED',
  'Q_BOB_DETECTOR_1',
  'Q_BOB_DETECTOR_1_LED',
  'Q_BOB_STATUS_WINDOW',
  'Q_EVE_CARRIAGE',
  'Q_EVE_BASIS_SELECTOR',
  'Q_EVE_RESENDER',
  'Q_EVE_WARNING_LED',
  'Q_EVE_SWITCH',
  'Q_BLOCH_SPHERE',
  'Q_BLOCH_EQUATOR',
  'Q_BLOCH_VECTOR',
  'Q_BLOCH_PIVOT',
  'Q_STATE_H',
  'Q_STATE_V',
  'Q_STATE_D',
  'Q_STATE_A',
  'Q_PHOTON_PATH_DIRECT',
  'Q_PHOTON_PATH_EVE',
  'Q_BTN_RUN',
  'Q_BTN_PAUSE',
  'Q_BTN_STEP',
  'Q_BTN_RESET',
  'Q_BTN_AUTO',
  'Q_BTN_MANUAL',
  'Q_BTN_BASIS_Z',
  'Q_BTN_BASIS_X',
  'Q_EXPERIMENT_DISPLAY',
  'Q_QBER_DISPLAY',
  'Q_SIFT_RAW_LED',
  'Q_SIFT_BASIS_LED',
  'Q_SIFT_ACCEPT_LED',
  'Q_SIFT_DISCARD_LED',
  'Q_SIFT_ERROR_LED',
  'Q_EVE_PRISM',
  'Q_MODE_DIAL_KNOB',
  'Q_QRNG_CORE',
  ...Q_KEY_BIT_NAMES,
  'Q_LID_ARCH_PLATE',
  'Q_LID_NAMEPLATE',
  'Q_ANCHOR_PHOTON_EMIT',
  'Q_ANCHOR_PATH_DIRECT_START',
  'Q_ANCHOR_PATH_DIRECT_MID',
  'Q_ANCHOR_PATH_DIRECT_END',
  'Q_ANCHOR_EVE_INTERCEPT',
  'Q_ANCHOR_EVE_BYPASS',
  'Q_ANCHOR_EVE_MEASURE',
  'Q_ANCHOR_EVE_RESEND',
  'Q_ANCHOR_BOB_MEASURE',
  'Q_ANCHOR_DETECTOR_0',
  'Q_ANCHOR_DETECTOR_1',
  'Q_ANCHOR_BLOCH_CENTER',
] as const;

export const Q_ALL_CONTRACT_NAMES: readonly string[] = [
  ...REQUIRED_MESH_NAMES,
  ...Q_REQUIRED_NODES,
];

const EXACT_KEY_RE = /^Key_[A-Z]$/;
const EXACT_ROTOR_RE = /^Rotor_[012]$/;
const EXACT_SOCKET_RE = /^Socket_[A-Z]$/;
const EXACT_STATE_RE = /^Q_STATE_(H|V|D|A)$/;
const EXACT_KEY_BIT_RE = /^Q_KEY_BIT_(?:0[1-9]|1[0-6])$/;

const BUTTON_SET = new Set<string>(Q_BUTTON_NAMES);
const SIFT_SET = new Set<string>(Q_SIFT_LED_NAMES);

const EXACT_CONCEPT_MAP: Record<string, QuantumConceptId> = {
  Q_ALICE_EMITTER: 'alice',
  Q_ALICE_BARREL: 'alice',
  Q_ALICE_APERTURE: 'alice',
  Q_ALICE_STATE_LED: 'alice',
  Q_ALICE_LABEL: 'alice',
  Q_BOB_HOUSING: 'bob',
  Q_BOB_BEAM_SPLITTER: 'measurement',
  Q_BOB_DETECTOR_0: 'measurement',
  Q_BOB_DETECTOR_0_LED: 'measurement',
  Q_BOB_DETECTOR_1: 'measurement',
  Q_BOB_DETECTOR_1_LED: 'measurement',
  Q_BOB_STATUS_WINDOW: 'bob',
  Q_BOB_LABEL: 'bob',
  Q_EVE_CARRIAGE: 'eve',
  Q_EVE_WINDOW: 'eve',
  Q_EVE_PRISM: 'eve',
  Q_EVE_WARNING_LED: 'eve',
  Q_EVE_RESENDER: 'eve',
  Q_EVE_LABEL: 'eve',
  Q_BLOCH_SPHERE: 'bloch',
  Q_BLOCH_EQUATOR: 'bloch',
  Q_BLOCH_VECTOR: 'bloch',
  Q_BLOCH_PIVOT: 'bloch',
  Q_QRNG_TUBE: 'qrng',
  Q_QRNG_CORE: 'qrng',
  Q_QRNG_HOUSING: 'qrng',
  Q_QRNG_LABEL: 'qrng',
  Q_OPTICAL_GANTRY: 'channel',
  Q_OPTICAL_TUBE_LEFT: 'channel',
  Q_OPTICAL_TUBE_RIGHT: 'channel',
  Q_PHOTON_PATH_DIRECT: 'channel',
  Q_PHOTON_PATH_EVE: 'eve',
  Q_EXPERIMENT_DISPLAY: 'reconciliation',
  Q_QBER_DISPLAY: 'qber',
  Q_KEY_MATRIX_HOUSING: 'privacy',
  Q_KEY_MATRIX_HEADER: 'privacy',
  Q_KEY_MATRIX_WINDOW: 'privacy',
  Q_SIFT_REGISTER_HOUSING: 'sifting',
  Q_SIFT_LEGEND: 'sifting',
  Q_SIFT_WINDOW: 'sifting',
};

export type QuantumInteractionTarget =
  | { kind: 'key'; letter: string; name: string; concept: QuantumConceptId }
  | { kind: 'rotor'; slot: 0 | 1 | 2; name: string; concept: QuantumConceptId }
  | { kind: 'socket'; letter: string; name: string; concept: QuantumConceptId }
  | { kind: 'button'; buttonId: QuantumControlButtonId; name: string; concept: QuantumConceptId }
  | { kind: 'eve_switch'; name: string; concept: 'eve' }
  | { kind: 'noise_dial'; name: string; concept: 'channel' }
  | { kind: 'alice_basis'; name: string; concept: 'alice' }
  | { kind: 'bob_basis'; name: string; concept: 'measurement' }
  | { kind: 'eve_basis'; name: string; concept: 'eve' }
  | { kind: 'bloch_state'; stateId: QuantumStateId; name: string; concept: 'bloch' }
  | { kind: 'inspect_only'; name: string; concept: QuantumConceptId };

/**
 * Classifies a single GLB node name strictly by exact regexes and exact-name Sets
 * (never broad startsWith matching).
 */
export function classifyQuantumNodeName(name: string): QuantumInteractionTarget | null {
  if (!name) return null;

  if (EXACT_KEY_RE.test(name)) {
    return { kind: 'key', letter: name.slice(4), name, concept: 'alice' };
  }
  if (EXACT_ROTOR_RE.test(name)) {
    const slot = Number(name.slice(6)) as 0 | 1 | 2;
    return {
      kind: 'rotor',
      slot,
      name,
      concept: slot === 2 ? 'measurement' : 'alice',
    };
  }
  if (EXACT_SOCKET_RE.test(name)) {
    return { kind: 'socket', letter: name.slice(7), name, concept: 'classical' };
  }
  if (BUTTON_SET.has(name)) {
    const buttonId = name as QuantumControlButtonId;
    const concept: QuantumConceptId =
      buttonId === 'Q_BTN_BASIS_Z' || buttonId === 'Q_BTN_BASIS_X' ? 'alice' : 'sifting';
    return { kind: 'button', buttonId, name, concept };
  }
  if (
    name === 'Q_EVE_SWITCH' ||
    name === 'Q_EVE_SWITCH_BASE' ||
    name === 'Q_EVE_SWITCH_FACEPLATE' ||
    name === 'Q_EVE_SWITCH_NUT' ||
    name === 'Q_EVE_GUARD_L' ||
    name === 'Q_EVE_GUARD_R'
  ) {
    return { kind: 'eve_switch', name, concept: 'eve' };
  }
  if (
    name === 'Q_MODE_DIAL_KNOB' ||
    name === 'Q_MODE_DIAL_PLATE' ||
    name === 'Q_MODE_DIAL_BASE' ||
    name === 'Q_MODE_DIAL_RING'
  ) {
    return { kind: 'noise_dial', name, concept: 'channel' };
  }
  if (name === 'Q_ALICE_BASIS_SELECTOR') {
    return { kind: 'alice_basis', name, concept: 'alice' };
  }
  if (name === 'Q_BOB_ANALYZER') {
    return { kind: 'bob_basis', name, concept: 'measurement' };
  }
  if (name === 'Q_EVE_BASIS_SELECTOR') {
    return { kind: 'eve_basis', name, concept: 'eve' };
  }
  const stateMatch = EXACT_STATE_RE.exec(name);
  if (stateMatch) {
    return {
      kind: 'bloch_state',
      stateId: stateMatch[1] as QuantumStateId,
      name,
      concept: 'bloch',
    };
  }
  if (SIFT_SET.has(name)) {
    return { kind: 'inspect_only', name, concept: 'sifting' };
  }
  if (EXACT_KEY_BIT_RE.test(name)) {
    return { kind: 'inspect_only', name, concept: 'privacy' };
  }
  const concept = EXACT_CONCEPT_MAP[name];
  if (concept) {
    return { kind: 'inspect_only', name, concept };
  }
  return null;
}

/**
 * Traverses ancestor hierarchy from an intersected Object3D to resolve
 * the exact named interactive node.
 */
export function resolveQuantumTarget(obj: THREE.Object3D | null): QuantumInteractionTarget | null {
  let curr: THREE.Object3D | null = obj;
  while (curr) {
    const matched = classifyQuantumNodeName(curr.name);
    if (matched) return matched;
    curr = curr.parent;
  }
  return null;
}

export function validateQuantumMeshContract(root: THREE.Object3D): MeshContractReport {
  const presentNames = new Set<string>();
  root.traverse((obj) => {
    if (obj.name) {
      presentNames.add(obj.name);
    }
  });

  const missing = Q_ALL_CONTRACT_NAMES.filter((name) => !presentNames.has(name));
  const report: MeshContractReport = {
    valid: missing.length === 0,
    foundCount: Q_ALL_CONTRACT_NAMES.length - missing.length,
    totalRequired: Q_ALL_CONTRACT_NAMES.length,
    missing,
  };

  if (!report.valid && import.meta.env.DEV) {
    console.warn(
      `[QuantumRig] Mesh contract incomplete (${report.foundCount}/${report.totalRequired}). Missing:`,
      report.missing
    );
  }

  return report;
}
