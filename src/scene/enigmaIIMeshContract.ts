import type * as THREE from 'three';
import { REQUIRED_MESH_NAMES, type MeshContractReport } from './meshContract';

export const II_AES_ROUND_NAMES: readonly string[] = Array.from(
  { length: 14 },
  (_, idx) => `II_AES_ROUND_${String(idx + 1).padStart(2, '0')}`
);

export const II_GCM_CELL_NAMES: readonly string[] = Array.from(
  { length: 16 },
  (_, idx) => `II_GCM_CELL_${String(idx + 1).padStart(2, '0')}`
);

export const II_REQUIRED_UPGRADE_NAMES: readonly string[] = [
  ...II_AES_ROUND_NAMES,
  ...II_GCM_CELL_NAMES,
  'II_AES_CORE_HOUSING',
  'II_GCM_HOUSING',
  'II_GCM_AUTH_LED',
  'II_KEY_CARTRIDGE',
  'II_KEY_CARTRIDGE_SLOT',
  'II_KEY_CARTRIDGE_LED',
  'II_CIPHERTEXT_DISPLAY',
  'II_AUTH_TAG_DISPLAY',
  'II_OUTPUT_ANCHOR',
  'II_KEY_INSERT_ANCHOR',
  'II_KEY_EJECT_ANCHOR',
  'II_LID_SCHEMATIC_PLATE',
  'II_LID_NAMEPLATE',
] as const;

export const II_REQUIRED_MESH_NAMES: readonly string[] = [
  ...REQUIRED_MESH_NAMES,
  ...II_REQUIRED_UPGRADE_NAMES,
];

const EXACT_KEY_RE = /^Key_[A-Z]$/;
const EXACT_ROTOR_RE = /^Rotor_[012]$/;
const EXACT_SOCKET_RE = /^Socket_[A-Z]$/;
const EXACT_AES_ROUND_RE = /^II_AES_ROUND_(?:0[1-9]|1[0-4])$/;
const EXACT_GCM_CELL_RE = /^II_GCM_CELL_(?:0[1-9]|1[0-6])$/;

const EXACT_UPGRADE_TARGET_SET = new Set<string>([
  'II_KEY_CARTRIDGE',
  'II_KEY_CARTRIDGE_RING',
  'II_KEY_CARTRIDGE_SLOT',
  'II_CIPHERTEXT_DISPLAY',
  'II_AUTH_TAG_DISPLAY',
]);

export type EnigmaIITarget =
  | { kind: 'key'; letter: string; name: string }
  | { kind: 'rotor'; slot: 0 | 1 | 2; name: string }
  | { kind: 'socket'; letter: string; name: string }
  | { kind: 'aes_round'; round: number; name: string }
  | { kind: 'gcm_cell'; cell: number; name: string }
  | { kind: 'key_cartridge'; name: string }
  | { kind: 'display'; which: 'ciphertext' | 'auth_tag'; name: string };

/**
 * Matches a single node name strictly against exact regexes and exact-name Sets
 * (never broad startsWith checks, which can misclassify multi-material GLTF sub-meshes).
 */
export function classifyEnigmaIINodeName(name: string): EnigmaIITarget | null {
  if (!name) return null;

  if (EXACT_KEY_RE.test(name)) {
    return { kind: 'key', letter: name.slice(4), name };
  }
  if (EXACT_ROTOR_RE.test(name)) {
    const slot = Number(name.slice(6)) as 0 | 1 | 2;
    return { kind: 'rotor', slot, name };
  }
  if (EXACT_SOCKET_RE.test(name)) {
    return { kind: 'socket', letter: name.slice(7), name };
  }
  if (EXACT_AES_ROUND_RE.test(name)) {
    return { kind: 'aes_round', round: Number(name.slice(13)), name };
  }
  if (EXACT_GCM_CELL_RE.test(name)) {
    return { kind: 'gcm_cell', cell: Number(name.slice(12)), name };
  }
  if (EXACT_UPGRADE_TARGET_SET.has(name)) {
    if (
      name === 'II_KEY_CARTRIDGE' ||
      name === 'II_KEY_CARTRIDGE_RING' ||
      name === 'II_KEY_CARTRIDGE_SLOT'
    ) {
      return { kind: 'key_cartridge', name };
    }
    if (name === 'II_CIPHERTEXT_DISPLAY') {
      return { kind: 'display', which: 'ciphertext', name };
    }
    if (name === 'II_AUTH_TAG_DISPLAY') {
      return { kind: 'display', which: 'auth_tag', name };
    }
  }
  return null;
}

/**
 * Walks up the GLTF ancestor chain from an intersected Three.js Object3D
 * to resolve the exact named interactive contract node.
 */
export function resolveEnigmaIITarget(obj: THREE.Object3D | null): EnigmaIITarget | null {
  let curr: THREE.Object3D | null = obj;
  while (curr) {
    const matched = classifyEnigmaIINodeName(curr.name);
    if (matched) {
      return matched;
    }
    curr = curr.parent;
  }
  return null;
}

export function validateEnigmaIIMeshContract(root: THREE.Object3D): MeshContractReport {
  const presentNames = new Set<string>();
  root.traverse((obj) => {
    if (obj.name) {
      presentNames.add(obj.name);
    }
  });

  const missing = II_REQUIRED_MESH_NAMES.filter((name) => !presentNames.has(name));
  const report: MeshContractReport = {
    valid: missing.length === 0,
    foundCount: II_REQUIRED_MESH_NAMES.length - missing.length,
    totalRequired: II_REQUIRED_MESH_NAMES.length,
    missing,
  };

  if (!report.valid && import.meta.env.DEV) {
    console.warn(
      `[EnigmaIIRig] Mesh contract incomplete (${report.foundCount}/${report.totalRequired}). Missing:`,
      report.missing
    );
  }

  return report;
}
