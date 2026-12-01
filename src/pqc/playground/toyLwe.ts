import { createDeterministicToyPrng } from '../random';
import { matVecMulExact, modPositive } from './modularArithmetic';

export const TOY_LWE_DISCLAIMER =
  'TOY LWE — EDUCATIONAL MODEL ONLY. Standardized ML-KEM and ML-DSA use high-dimensional module lattices over R_q = Z_3329[X]/(X^256+1) / Z_8380417[X]/(X^256+1), never this 4×4 scalar demo.';

export interface ToyLweResult {
  readonly banner: typeof TOY_LWE_DISCLAIMER;
  readonly q: number;
  readonly matrixA: readonly (readonly number[])[];
  readonly secretS: readonly number[];
  readonly errorE: readonly number[];
  readonly noiseEnabled: boolean;
  readonly exactAs: readonly number[];
  readonly exactModQ: readonly number[];
  readonly noisyAsPlusE: readonly number[];
  readonly bModQ: readonly number[];
}

export function solveToyLwe(params?: {
  q?: number;
  seed?: number;
  noiseEnabled?: boolean;
  customError?: readonly number[];
}): ToyLweResult {
  const q = params?.q ?? 17;
  const noiseEnabled = params?.noiseEnabled ?? true;
  const prng = createDeterministicToyPrng(params?.seed ?? 2026);

  const matrixA: number[][] = Array.from({ length: 4 }, () =>
    Array.from({ length: 4 }, () => Math.floor(prng() * q))
  );

  // Small binary/ternary educational secret vector s in {-1, 0, 1}
  const secretS: number[] = Array.from({ length: 4 }, () => Math.floor(prng() * 3) - 1);

  const rawError: number[] = params?.customError
    ? params.customError.slice(0, 4)
    : Array.from({ length: 4 }, () => Math.floor(prng() * 3) - 1);
  while (rawError.length < 4) rawError.push(0);

  const errorE = noiseEnabled ? rawError : [0, 0, 0, 0];
  const exactAs = matVecMulExact(matrixA, secretS);
  const exactModQ = exactAs.map((v) => modPositive(v, q));
  const noisyAsPlusE = exactAs.map((v, idx) => v + errorE[idx]);
  const bModQ = noisyAsPlusE.map((v) => modPositive(v, q));

  return {
    banner: TOY_LWE_DISCLAIMER,
    q,
    matrixA,
    secretS,
    errorE,
    noiseEnabled,
    exactAs,
    exactModQ,
    noisyAsPlusE,
    bModQ,
  };
}
