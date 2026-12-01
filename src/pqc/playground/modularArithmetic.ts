/**
 * Exact canonical Euclidean modular arithmetic for the educational math lab.
 * Always returns r in [0, q - 1].
 */
export function modPositive(value: number, modulus: number): number {
  if (!Number.isInteger(modulus) || modulus <= 0) {
    throw new RangeError(`Modulus q must be a positive integer, got ${modulus}`);
  }
  const r = value % modulus;
  return r < 0 ? r + modulus : r;
}

export function addMod(a: number, b: number, q: number): number {
  return modPositive(a + b, q);
}

export function mulMod(a: number, b: number, q: number): number {
  return modPositive(a * b, q);
}

export function matVecMulExact(
  A: readonly (readonly number[])[],
  s: readonly number[]
): number[] {
  return A.map((row) => row.reduce((acc, aij, j) => acc + aij * (s[j] ?? 0), 0));
}

export function matVecMulMod(
  A: readonly (readonly number[])[],
  s: readonly number[],
  q: number
): number[] {
  return matVecMulExact(A, s).map((val) => modPositive(val, q));
}
