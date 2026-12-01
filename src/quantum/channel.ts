import type { RandomSource } from './random';
import type { BlochVector, ChannelNoiseLevel, PauliError } from './types';

export interface ChannelTransmissionResult {
  readonly outputVector: BlochVector;
  readonly errorApplied: PauliError;
}

/**
 * Applies a Pauli reflection on the Bloch sphere:
 * - I: (x, y, z)
 * - X: (x, -y, -z)  (flips Z eigenstates H <-> V; leaves X eigenstates D, A invariant)
 * - Y: (-x, y, -z)  (flips both Z and X eigenstates)
 * - Z: (-x, -y, z)  (flips X eigenstates D <-> A; leaves Z eigenstates H, V invariant)
 */
export function applyPauliOperator(v: BlochVector, op: PauliError): BlochVector {
  switch (op) {
    case 'I':
      return { ...v };
    case 'X':
      return { x: v.x, y: -v.y, z: -v.z };
    case 'Y':
      return { x: -v.x, y: v.y, z: -v.z };
    case 'Z':
      return { x: -v.x, y: -v.y, z: v.z };
  }
}

const NON_IDENTITY_PAULIS: readonly [PauliError, PauliError, PauliError] = ['X', 'Y', 'Z'];

/**
 * Depolarizing/Pauli channel with total non-identity error probability `p`.
 * When an error triggers, X, Y, or Z is selected with equal probability 1/3.
 * For BB84 X/Z eigenstates without Eve, expected QBER contribution is (2/3) * p.
 */
export function applyPauliNoise(
  inputVector: BlochVector,
  noiseProbability: ChannelNoiseLevel,
  rng: RandomSource
): ChannelTransmissionResult {
  if (noiseProbability <= 0) {
    return { outputVector: { ...inputVector }, errorApplied: 'I' };
  }

  if (rng.nextFloat() >= noiseProbability) {
    return { outputVector: { ...inputVector }, errorApplied: 'I' };
  }

  const errorApplied = NON_IDENTITY_PAULIS[rng.nextInt(3)];
  return {
    outputVector: applyPauliOperator(inputVector, errorApplied),
    errorApplied,
  };
}

/**
 * Theoretical bit-error rate induced by the symmetric Pauli channel on BB84 eigenstates
 * without eavesdropping: 2p / 3 (since 2 of the 3 non-identity Paulis flip any given basis).
 */
export function expectedPauliBb84Qber(noiseProbability: ChannelNoiseLevel): number {
  return (2 * noiseProbability) / 3;
}
