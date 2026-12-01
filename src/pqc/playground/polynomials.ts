import { modPositive } from './modularArithmetic';

export const TOY_RING_DEGREE = 4; // R_q = Z_q[x] / (x^4 + 1)

export interface PolynomialStepTrace {
  readonly stage: 1 | 2 | 3 | 4;
  readonly name: 'ENCODE' | 'TRANSFORM' | 'COMBINE' | 'REDUCE';
  readonly coeffs: readonly number[];
  readonly note: string;
}

export interface PolynomialComputationResult {
  readonly q: number;
  readonly operation: 'add' | 'multiply';
  readonly f: readonly number[];
  readonly g: readonly number[];
  readonly rawProduct: readonly number[];
  readonly reducedCoeffs: readonly number[];
  readonly stages: readonly PolynomialStepTrace[];
  readonly formatted: string;
}

export function normalizePoly(coeffs: readonly number[], q: number, n = TOY_RING_DEGREE): number[] {
  const out = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    out[i] = modPositive(Math.round(coeffs[i] ?? 0), q);
  }
  return out;
}

export function addPolynomialsMod(
  f: readonly number[],
  g: readonly number[],
  q: number
): PolynomialComputationResult {
  const fn = normalizePoly(f, q);
  const gn = normalizePoly(g, q);
  const sum = fn.map((v, i) => modPositive(v + gn[i], q));
  return {
    q,
    operation: 'add',
    f: fn,
    g: gn,
    rawProduct: fn.map((v, i) => v + gn[i]),
    reducedCoeffs: sum,
    stages: [
      { stage: 1, name: 'ENCODE', coeffs: fn, note: `Load f(x) in Z_${q}[x]/(x^4+1)` },
      { stage: 2, name: 'TRANSFORM', coeffs: gn, note: `Align g(x) degrees 0..3` },
      { stage: 3, name: 'COMBINE', coeffs: fn.map((v, i) => v + gn[i]), note: 'Pointwise sum f_i + g_i' },
      { stage: 4, name: 'REDUCE', coeffs: sum, note: `Reduce coefficients mod ${q}` },
    ],
    formatted: formatPoly(sum),
  };
}

/**
 * Exact polynomial multiplication in Z_q[x] / (x^4 + 1) with explicit negacyclic folding (x^4 ≡ -1).
 */
export function multiplyPolynomialsNegacyclic(
  f: readonly number[],
  g: readonly number[],
  q: number
): PolynomialComputationResult {
  const fn = normalizePoly(f, q);
  const gn = normalizePoly(g, q);
  const n = TOY_RING_DEGREE;

  const raw = new Array<number>(2 * n - 1).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      raw[i + j] += fn[i] * gn[j];
    }
  }

  // Negacyclic fold: for k >= n, x^k = -x^(k-n) mod (x^n + 1)
  const negacyclic = new Array<number>(n).fill(0);
  for (let k = 0; k < raw.length; k++) {
    if (k < n) {
      negacyclic[k] += raw[k];
    } else {
      negacyclic[k - n] -= raw[k];
    }
  }

  const reduced = negacyclic.map((c) => modPositive(c, q));

  return {
    q,
    operation: 'multiply',
    f: fn,
    g: gn,
    rawProduct: raw,
    reducedCoeffs: reduced,
    stages: [
      { stage: 1, name: 'ENCODE', coeffs: fn, note: `Encode f(x), g(x) in Z_${q}[x]` },
      { stage: 2, name: 'TRANSFORM', coeffs: raw.slice(0, 4), note: `Low terms x^0..x^3 (7 convolution products)` },
      { stage: 3, name: 'COMBINE', coeffs: negacyclic, note: 'Negacyclic fold: x^4 = -1, x^5 = -x, x^6 = -x^2' },
      { stage: 4, name: 'REDUCE', coeffs: reduced, note: `Final Euclidean reduction mod ${q}` },
    ],
    formatted: formatPoly(reduced),
  };
}

export function formatPoly(coeffs: readonly number[]): string {
  return `[${coeffs.join(', ')}]`;
}
