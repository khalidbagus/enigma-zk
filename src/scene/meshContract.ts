import type * as THREE from 'three';
import { ALPHABET, type Letter } from '../enigma/engine';

export const QWERTZ_ROWS: readonly (readonly Letter[])[] = [
  ['Q', 'W', 'E', 'R', 'T', 'Z', 'U', 'I', 'O'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K'],
  ['P', 'Y', 'X', 'C', 'V', 'B', 'N', 'M', 'L'],
] as const;

export const ALL_LETTERS: readonly Letter[] = ALPHABET;

export const REQUIRED_STATIC_MESHES = ['Chassis_Wood', 'Chassis_TopPlate'] as const;
export const REQUIRED_ROTOR_MESHES = ['Rotor_0', 'Rotor_1', 'Rotor_2'] as const;

export const REQUIRED_KEY_MESHES = ALL_LETTERS.map((l) => `Key_${l}`);
export const REQUIRED_LAMP_MESHES = ALL_LETTERS.map((l) => `Lamp_${l}`);
export const REQUIRED_SOCKET_MESHES = ALL_LETTERS.map((l) => `Socket_${l}`);

export const REQUIRED_MESH_NAMES: readonly string[] = [
  ...REQUIRED_STATIC_MESHES,
  ...REQUIRED_ROTOR_MESHES,
  ...REQUIRED_KEY_MESHES,
  ...REQUIRED_LAMP_MESHES,
  ...REQUIRED_SOCKET_MESHES,
];

/** Five distinct high-contrast braided/insulated patch cable colors */
export const PLUG_COLORS: readonly string[] = [
  '#dc2626', // Crimson red
  '#2563eb', // Cobalt blue
  '#059669', // Emerald green
  '#d97706', // Vintage amber
  '#9333ea', // Royal violet
];

export interface MeshContractReport {
  valid: boolean;
  foundCount: number;
  totalRequired: number;
  missing: string[];
}

export function validateMeshContract(root: THREE.Object3D): MeshContractReport {
  const presentNames = new Set<string>();
  root.traverse((obj) => {
    if (obj.name) {
      presentNames.add(obj.name);
    }
  });

  const missing = REQUIRED_MESH_NAMES.filter((name) => !presentNames.has(name));
  const report: MeshContractReport = {
    valid: missing.length === 0,
    foundCount: REQUIRED_MESH_NAMES.length - missing.length,
    totalRequired: REQUIRED_MESH_NAMES.length,
    missing,
  };

  if (!report.valid && import.meta.env.DEV) {
    console.warn(
      `[EnigmaRig] Mesh contract incomplete (${report.foundCount}/${report.totalRequired}). Missing:`,
      report.missing
    );
  }

  return report;
}
