import type { RandomSource } from './random';
import { basisToAxisVector, encodeState, stateToBlochVector } from './states';
import type { Basis, Bit, BlochVector, QuantumStateId } from './types';

export interface MeasurementOutcome {
  readonly basis: Basis;
  readonly bit: Bit;
  readonly collapsedState: QuantumStateId;
  readonly collapsedVector: BlochVector;
  readonly probabilityPlus: number;
}

export function dotBloch(a: BlochVector, b: BlochVector): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

/**
 * Born-rule probability of measuring outcome bit 0 (+ eigenstate) along basis axis n:
 * P(+) = (1 + r · n) / 2
 */
export function bornProbabilityPlus(stateVector: BlochVector, basis: Basis): number {
  const axis = basisToAxisVector(basis);
  const raw = (1 + dotBloch(stateVector, axis)) / 2;
  return Math.max(0, Math.min(1, raw));
}

/**
 * Measures a Bloch vector along `basis` using Born-rule probabilities and collapses
 * the post-measurement state to the corresponding eigenstate in `basis`.
 */
export function measureState(
  stateVector: BlochVector,
  basis: Basis,
  rng: RandomSource
): MeasurementOutcome {
  const probabilityPlus = bornProbabilityPlus(stateVector, basis);
  const bit: Bit = rng.nextFloat() < probabilityPlus ? 0 : 1;
  const collapsedState = encodeState(bit, basis);
  const collapsedVector = stateToBlochVector(collapsedState);

  return {
    basis,
    bit,
    collapsedState,
    collapsedVector,
    probabilityPlus,
  };
}
