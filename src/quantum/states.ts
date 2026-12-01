import type { Basis, Bit, BlochVector, ModelLocalVector, QuantumStateId } from './types';

export interface Bb84StateSpec {
  readonly id: QuantumStateId;
  readonly basis: Basis;
  readonly bit: Bit;
  readonly polarizationDeg: number;
  readonly label: string;
  readonly bloch: BlochVector;
}

/**
 * Canonical BB84 state table in mathematical Bloch coordinates:
 * H (+Z), V (-Z), D (+X), A (-X).
 */
export const BB84_STATES: Record<QuantumStateId, Bb84StateSpec> = {
  H: {
    id: 'H',
    basis: 'Z',
    bit: 0,
    polarizationDeg: 0,
    label: 'Horizontal (0°)',
    bloch: { x: 0, y: 0, z: 1 },
  },
  V: {
    id: 'V',
    basis: 'Z',
    bit: 1,
    polarizationDeg: 90,
    label: 'Vertical (90°)',
    bloch: { x: 0, y: 0, z: -1 },
  },
  D: {
    id: 'D',
    basis: 'X',
    bit: 0,
    polarizationDeg: 45,
    label: 'Diagonal (+45°)',
    bloch: { x: 1, y: 0, z: 0 },
  },
  A: {
    id: 'A',
    basis: 'X',
    bit: 1,
    polarizationDeg: -45,
    label: 'Antidiagonal (-45°)',
    bloch: { x: -1, y: 0, z: 0 },
  },
};

export function encodeState(bit: Bit, basis: Basis): QuantumStateId {
  if (basis === 'Z') {
    return bit === 0 ? 'H' : 'V';
  }
  return bit === 0 ? 'D' : 'A';
}

export function decodeState(stateId: QuantumStateId): { bit: Bit; basis: Basis } {
  const spec = BB84_STATES[stateId];
  return { bit: spec.bit, basis: spec.basis };
}

export function stateToBlochVector(stateId: QuantumStateId): BlochVector {
  return { ...BB84_STATES[stateId].bloch };
}

/**
 * Positive (+ / bit 0) axis vector n for the given measurement basis in mathematical Bloch space.
 * Z basis -> +Z (H); X basis -> +X (D).
 */
export function basisToAxisVector(basis: Basis): BlochVector {
  return basis === 'Z' ? { x: 0, y: 0, z: 1 } : { x: 1, y: 0, z: 0 };
}

/**
 * Explicit coordinate transform from mathematical Bloch space (H=+Z, V=-Z, D=+X, A=-X)
 * to ENIGMA Q Phase I glTF model-local space where Q_BLOCH_VECTOR points +Y for H:
 * (x, y, z)_math -> (x, -z, y)? Wait: let's check both!
 * In glTF Y-up:
 *   H (+Z math) -> +Y model-local (0, +1, 0)
 *   V (-Z math) -> -Y model-local (0, -1, 0)
 *   D (+X math) -> +X model-local (+1, 0, 0)
 *   A (-X math) -> -X model-local (-1, 0, 0)
 * And right-handed mapping (x, y, z)_math -> (x, -z_?, y_?):
 * Wait: if H=(0,0,1) must map to model (0,1,0), then model_y = +z_math!
 * Look carefully at the Phase II prompt note:
 * "(x, y, z) mathematical -> (x, -z, y) model-local" vs "H -> +Y, V -> -Y, D -> +X, A -> -X".
 * Wait: for H=(0,0,1): (0, -1, 0) would be -Y, whereas (x, z, -y) gives (0, +1, 0) = +Y!
 * Let's verify: in Blender Z-up -> glTF Y-up, Blender (X, Y, Z) -> glTF (X, Z, -Y).
 * For Q_BLOCH_VECTOR in Blender, H is +Z_blender -> +Y_gltf, and +Y_math -> -Z_gltf.
 * So (x, y, z)_math -> (x, z, -y)_gltf maps:
 *   H=(0, 0, +1) -> (0, +1, 0) = +Y (matches Q_STATE_H!)
 *   V=(0, 0, -1) -> (0, -1, 0) = -Y (matches Q_STATE_V!)
 *   D=(+1, 0, 0) -> (+1, 0, 0) = +X (matches Q_STATE_D!)
 *   A=(-1, 0, 0) -> (-1, 0, 0) = -X (matches Q_STATE_A!)
 *   +Y_math=(0,+1,0) -> (0, 0, -1) = -Z_gltf (+Y_blender).
 * And note that (x, z, -y) has determinant +1 (pure rigid rotation -90 deg around X)!
 */
export function mathBlochToModelLocal(v: BlochVector): ModelLocalVector {
  return {
    x: v.x,
    y: v.z,
    z: -v.y,
  };
}
