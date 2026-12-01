import type * as THREE from 'three';
import { CANONICAL_LATTICE_NODES } from '../pqc/playground/lattice';
import { ALL_LETTERS, REQUIRED_MESH_NAMES, type MeshContractReport } from './meshContract';

export const INF_BUTTON_NAMES = [
  'INF_BTN_RUN',
  'INF_BTN_PAUSE',
  'INF_BTN_STEP',
  'INF_BTN_RESET',
  'INF_BTN_KEYGEN',
  'INF_BTN_SEND',
  'INF_BTN_SIGN',
  'INF_BTN_VERIFY',
] as const;

export type InfinityControlButtonId = (typeof INF_BUTTON_NAMES)[number];

export const INF_MATRIX_CELL_NAMES: readonly string[] = Array.from(
  { length: 16 },
  (_, idx) => `INF_MATRIX_CELL_${String(idx + 1).padStart(2, '0')}`
);

export const INF_POLY_ROLLER_NAMES = [
  'INF_POLY_ROLLER_01',
  'INF_POLY_ROLLER_02',
  'INF_POLY_ROLLER_03',
  'INF_POLY_ROLLER_04',
] as const;

export const INF_POLY_STAGE_LED_NAMES = [
  'INF_POLY_STAGE_LED_01',
  'INF_POLY_STAGE_LED_02',
  'INF_POLY_STAGE_LED_03',
  'INF_POLY_STAGE_LED_04',
] as const;

export const INF_POLY_SENSOR_NAMES = [
  'INF_POLY_SENSOR_01',
  'INF_POLY_SENSOR_02',
  'INF_POLY_SENSOR_03',
  'INF_POLY_SENSOR_04',
] as const;

export const INF_ROTOR_WIN_TRIM_NAMES = [
  'INF_ROTOR_WIN_TRIM_0',
  'INF_ROTOR_WIN_TRIM_1',
  'INF_ROTOR_WIN_TRIM_2',
] as const;

export const INF_ROTOR_MARKER_NAMES = [
  'INF_ROTOR_MARKER_0',
  'INF_ROTOR_MARKER_1',
  'INF_ROTOR_MARKER_2',
] as const;

export const INF_GLASS_NAMES = ['INF_NOISE_WINDOW'] as const;

export const INF_BAKED_PATCH_MESHES = [
  'INF_PATCH_CABLE_01',
  'INF_PATCH_CABLE_02',
  'INF_PATCH_CABLE_03',
  'INF_PATCH_PLUG_01_A',
  'INF_PATCH_PLUG_01_B',
  'INF_PATCH_PLUG_02_A',
  'INF_PATCH_PLUG_02_B',
  'INF_PATCH_PLUG_03_A',
  'INF_PATCH_PLUG_03_B',
] as const;

export const INF_ANCHOR_NAMES = [
  'INF_ANCHOR_LATTICE_ORIGIN',
  'INF_ANCHOR_POLY_IN',
  'INF_ANCHOR_POLY_OUT',
  'INF_ANCHOR_MATRIX_IN',
  'INF_ANCHOR_MATRIX_OUT',
  'INF_ANCHOR_NOISE_EMIT',
  'INF_ANCHOR_KEY_INSERTED',
  'INF_ANCHOR_KEY_EJECTED',
  'INF_ANCHOR_STAMP_REST',
  'INF_ANCHOR_STAMP_PRESS',
  'INF_ANCHOR_RECIPIENT_KEYGEN',
  'INF_ANCHOR_PK_OUT',
  'INF_ANCHOR_PK_IN',
  'INF_ANCHOR_SENDER_ENCAPS',
  'INF_ANCHOR_CT_OUT',
  'INF_ANCHOR_CT_IN',
  'INF_ANCHOR_RECIPIENT_DECAPS',
  'INF_ANCHOR_SECRET_LOCAL_SENDER',
  'INF_ANCHOR_SECRET_LOCAL_RECIPIENT',
] as const;

export const INF_REQUIRED_NODES: readonly string[] = [
  ...CANONICAL_LATTICE_NODES.map((n) => n.id),
  'INF_LATTICE_FRAME',
  'INF_LATTICE_BASE',
  'INF_LATTICE_EDGES_X',
  'INF_LATTICE_EDGES_Y',
  'INF_LATTICE_EDGES_Z',
  'INF_LATTICE_VECTOR_X',
  'INF_LATTICE_VECTOR_Y',
  'INF_LATTICE_VECTOR_Z',
  'INF_QUERY_POINT',
  'INF_PERTURBATION_POINT',
  'INF_NEAREST_POINT_MARKER',
  'INF_ANCHOR_LATTICE_ORIGIN',
  ...INF_POLY_ROLLER_NAMES,
  ...INF_POLY_STAGE_LED_NAMES,
  'INF_ANCHOR_POLY_IN',
  'INF_ANCHOR_POLY_OUT',
  ...INF_MATRIX_CELL_NAMES,
  'INF_MATRIX_DISPLAY',
  'INF_MATRIX_STATUS_LED',
  'INF_ANCHOR_MATRIX_IN',
  'INF_ANCHOR_MATRIX_OUT',
  'INF_NOISE_CHAMBER',
  'INF_NOISE_WINDOW',
  'INF_NOISE_CORE',
  'INF_NOISE_DIAL',
  'INF_NOISE_EMITTER',
  'INF_NOISE_LEVEL_LED',
  'INF_ANCHOR_NOISE_EMIT',
  'INF_SENDER_STATION',
  'INF_RECIPIENT_STATION',
  'INF_PUBLIC_KEY_LED',
  'INF_ENCAPSULATE_LED',
  'INF_DECAPSULATE_LED',
  'INF_SENDER_SECRET_LED',
  'INF_RECIPIENT_SECRET_LED',
  'INF_SECRET_MATCH_LED',
  'INF_KEY_CAPSULE',
  'INF_KEY_CAPSULE_SLOT',
  'INF_KEY_CAPSULE_LATCH',
  'INF_KEY_CAPSULE_LED',
  'INF_ANCHOR_KEY_INSERTED',
  'INF_ANCHOR_KEY_EJECTED',
  'INF_SIGNATURE_STAMP',
  'INF_SIGNATURE_GUIDE',
  'INF_SIGNATURE_OUTPUT',
  'INF_SIGNATURE_VALID_LED',
  'INF_SIGNATURE_INVALID_LED',
  'INF_ANCHOR_STAMP_REST',
  'INF_ANCHOR_STAMP_PRESS',
  'INF_TAMPER_SWITCH',
  'INF_TAMPER_SWITCH_LED',
  'INF_TAMPER_GUARD_L',
  'INF_TAMPER_GUARD_R',
  ...INF_BUTTON_NAMES,
  'INF_OPERATION_DISPLAY',
  'INF_OUTPUT_DISPLAY',
  'INF_FRONT_TELEMETRY_DISPLAY',
  'INF_LID_ARCH_PLATE',
  'INF_LID_NAMEPLATE',
  'INF_ANCHOR_RECIPIENT_KEYGEN',
  'INF_ANCHOR_PK_OUT',
  'INF_ANCHOR_PK_IN',
  'INF_ANCHOR_SENDER_ENCAPS',
  'INF_ANCHOR_CT_OUT',
  'INF_ANCHOR_CT_IN',
  'INF_ANCHOR_RECIPIENT_DECAPS',
  'INF_ANCHOR_SECRET_LOCAL_SENDER',
  'INF_ANCHOR_SECRET_LOCAL_RECIPIENT',
] as const;

export const INF_ALL_CONTRACT_NAMES: readonly string[] = [
  ...REQUIRED_MESH_NAMES,
  ...INF_REQUIRED_NODES,
];

export type InfinityConceptId =
  | 'lattice'
  | 'basis'
  | 'noise'
  | 'polynomial'
  | 'matrix'
  | 'patchbay'
  | 'ml_kem'
  | 'key_capsule'
  | 'ml_dsa'
  | 'tamper'
  | 'telemetry'
  | 'rotors'
  | 'controls';

export type InfinityInteractionTarget =
  | { kind: 'key'; letter: (typeof ALL_LETTERS)[number]; name: string; concept: InfinityConceptId }
  | { kind: 'rotor'; slot: 0 | 1 | 2; name: string; concept: 'rotors' }
  | { kind: 'socket'; letter: (typeof ALL_LETTERS)[number]; name: string; concept: 'patchbay' }
  | { kind: 'button'; buttonId: InfinityControlButtonId; name: string; concept: 'controls' }
  | { kind: 'noise_dial'; name: string; concept: 'noise' }
  | { kind: 'tamper_switch'; name: string; concept: 'tamper' }
  | { kind: 'key_capsule'; name: string; concept: 'key_capsule' }
  | { kind: 'signature_stamp'; name: string; concept: 'ml_dsa' }
  | { kind: 'lattice_node'; nodeId: string; name: string; concept: 'lattice' }
  | { kind: 'lattice_vector'; axis: 'X' | 'Y' | 'Z'; name: string; concept: 'basis' }
  | { kind: 'query_point'; name: string; concept: 'lattice' }
  | { kind: 'poly_roller'; rollerIndex: number; name: string; concept: 'polynomial' }
  | { kind: 'matrix_cell'; cellIndex: number; name: string; concept: 'matrix' }
  | { kind: 'inspect_only'; name: string; concept: InfinityConceptId };

const EXACT_KEY_RE = /^Key_([A-Z])$/;
const EXACT_KEY_LEGEND_RE = /^INF_KEY_LEGEND_([A-Z])$/;
const EXACT_ROTOR_RE = /^Rotor_([012])$/;
const EXACT_SOCKET_RE = /^Socket_([A-Z])$/;
const EXACT_LATTICE_NODE_RE = /^INF_LATTICE_NODE_X0[0-4]_Y0[0-4]_Z0[0-2]$/;
const EXACT_MATRIX_CELL_RE = /^INF_MATRIX_CELL_(0[1-9]|1[0-6])$/;
const EXACT_POLY_ROLLER_RE = /^INF_POLY_ROLLER_0([1-4])$/;
const EXACT_VECTOR_RE = /^INF_LATTICE_VECTOR_([XYZ])$/;
const BUTTON_SET = new Set<string>(INF_BUTTON_NAMES);

const INSPECT_CONCEPT_MAP: Record<string, InfinityConceptId> = {
  INF_LATTICE_FRAME: 'lattice',
  INF_LATTICE_BASE: 'lattice',
  INF_LATTICE_LABEL: 'lattice',
  INF_NEAREST_POINT_MARKER: 'lattice',
  INF_PERTURBATION_POINT: 'noise',
  INF_NOISE_CHAMBER: 'noise',
  INF_NOISE_CORE: 'noise',
  INF_NOISE_EMITTER: 'noise',
  INF_NOISE_LABEL: 'noise',
  INF_POLY_RACK: 'polynomial',
  INF_POLY_READHEAD_BAR: 'polynomial',
  INF_POLY_LABEL: 'polynomial',
  INF_MATRIX_HOUSING: 'matrix',
  INF_MATRIX_DISPLAY: 'matrix',
  INF_MATRIX_LABEL: 'matrix',
  INF_PATCHBAY_HOUSING: 'patchbay',
  INF_PATCHBAY_LABEL: 'patchbay',
  INF_RECIPIENT_STATION: 'ml_kem',
  INF_RECIPIENT_LABEL: 'ml_kem',
  INF_SENDER_STATION: 'ml_kem',
  INF_SENDER_LABEL: 'ml_kem',
  INF_SECRET_MATCH_LED: 'ml_kem',
  INF_SECRET_MATCH_BOSS: 'ml_kem',
  INF_SIGNATURE_BASE: 'ml_dsa',
  INF_SIGNATURE_GUIDE: 'ml_dsa',
  INF_SIGNATURE_OUTPUT: 'ml_dsa',
  INF_SIGNATURE_LABEL: 'ml_dsa',
  INF_OPERATION_DISPLAY: 'telemetry',
  INF_OUTPUT_DISPLAY: 'telemetry',
  INF_FRONT_TELEMETRY_DISPLAY: 'telemetry',
  INF_FRONT_CONSOLE_HOUSING: 'telemetry',
  INF_LID_ARCH_PLATE: 'ml_kem',
  INF_LID_NAMEPLATE: 'telemetry',
  INF_ROTOR_BAY_HOUSING: 'rotors',
  INF_ROTOR_LEGEND: 'rotors',
};

export function classifyInfinityNodeName(name: string): InfinityInteractionTarget | null {
  if (!name) return null;

  const km = EXACT_KEY_RE.exec(name);
  if (km) {
    return { kind: 'key', letter: km[1] as (typeof ALL_LETTERS)[number], name, concept: 'controls' };
  }
  const klm = EXACT_KEY_LEGEND_RE.exec(name);
  if (klm) {
    return {
      kind: 'key',
      letter: klm[1] as (typeof ALL_LETTERS)[number],
      name: `Key_${klm[1]}`,
      concept: 'controls',
    };
  }
  const rm = EXACT_ROTOR_RE.exec(name);
  if (rm) {
    return { kind: 'rotor', slot: Number(rm[1]) as 0 | 1 | 2, name, concept: 'rotors' };
  }
  const sm = EXACT_SOCKET_RE.exec(name);
  if (sm) {
    return {
      kind: 'socket',
      letter: sm[1] as (typeof ALL_LETTERS)[number],
      name,
      concept: 'patchbay',
    };
  }
  if (BUTTON_SET.has(name)) {
    return {
      kind: 'button',
      buttonId: name as InfinityControlButtonId,
      name,
      concept: 'controls',
    };
  }
  if (
    name === 'INF_NOISE_DIAL' ||
    name === 'INF_NOISE_DIAL_BASE' ||
    name === 'INF_NOISE_DIAL_RING' ||
    name === 'INF_NOISE_DIAL_PLATE'
  ) {
    return { kind: 'noise_dial', name, concept: 'noise' };
  }
  if (
    name === 'INF_TAMPER_SWITCH' ||
    name === 'INF_TAMPER_SWITCH_BASE' ||
    name === 'INF_TAMPER_SWITCH_FACEPLATE' ||
    name === 'INF_TAMPER_SWITCH_NUT' ||
    name === 'INF_TAMPER_SWITCH_BUSHING' ||
    name === 'INF_TAMPER_GUARD_L' ||
    name === 'INF_TAMPER_GUARD_R'
  ) {
    return { kind: 'tamper_switch', name, concept: 'tamper' };
  }
  if (
    name === 'INF_KEY_CAPSULE' ||
    name === 'INF_KEY_CAPSULE_LATCH' ||
    name === 'INF_KEY_CAPSULE_SLOT' ||
    name === 'INF_KEY_CAPSULE_LABEL'
  ) {
    return { kind: 'key_capsule', name, concept: 'key_capsule' };
  }
  if (name === 'INF_SIGNATURE_STAMP' || name === 'INF_SIGNATURE_OUTPUT') {
    return { kind: 'signature_stamp', name, concept: 'ml_dsa' };
  }
  if (EXACT_LATTICE_NODE_RE.test(name)) {
    return { kind: 'lattice_node', nodeId: name, name, concept: 'lattice' };
  }
  const vm = EXACT_VECTOR_RE.exec(name);
  if (vm) {
    return { kind: 'lattice_vector', axis: vm[1] as 'X' | 'Y' | 'Z', name, concept: 'basis' };
  }
  if (name === 'INF_QUERY_POINT') {
    return { kind: 'query_point', name, concept: 'lattice' };
  }
  const pm = EXACT_POLY_ROLLER_RE.exec(name);
  if (pm) {
    return { kind: 'poly_roller', rollerIndex: Number(pm[1]) - 1, name, concept: 'polynomial' };
  }
  const cm = EXACT_MATRIX_CELL_RE.exec(name);
  if (cm) {
    return { kind: 'matrix_cell', cellIndex: Number(cm[1]) - 1, name, concept: 'matrix' };
  }
  const inspectConcept = INSPECT_CONCEPT_MAP[name];
  if (inspectConcept) {
    return { kind: 'inspect_only', name, concept: inspectConcept };
  }
  return null;
}

export function resolveInfinityTarget(obj: THREE.Object3D | null): InfinityInteractionTarget | null {
  let curr: THREE.Object3D | null = obj;
  while (curr) {
    const matched = classifyInfinityNodeName(curr.name);
    if (matched) return matched;
    curr = curr.parent;
  }
  return null;
}

export function validateInfinityMeshContract(root: THREE.Object3D): MeshContractReport {
  const presentNames = new Set<string>();
  root.traverse((obj) => {
    if (obj.name) {
      presentNames.add(obj.name);
    }
  });

  const missing = INF_ALL_CONTRACT_NAMES.filter((name) => !presentNames.has(name));
  const report: MeshContractReport = {
    valid: missing.length === 0,
    foundCount: INF_ALL_CONTRACT_NAMES.length - missing.length,
    totalRequired: INF_ALL_CONTRACT_NAMES.length,
    missing,
  };

  if (!report.valid && import.meta.env.DEV) {
    console.warn(
      `[InfinityRig] Mesh contract incomplete (${report.foundCount}/${report.totalRequired}). Missing:`,
      report.missing
    );
  }
  return report;
}
