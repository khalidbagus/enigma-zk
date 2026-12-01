import { describe, expect, it } from 'vitest';
import {
  buildBasisMatrix,
  CANONICAL_LATTICE_EDGES,
  CANONICAL_LATTICE_NODES,
  evaluateLatticeGrid,
  mathToGltfPos,
  transformMathPoint,
  vectorDifference3,
} from './playground/lattice';
import { addMod, matVecMulExact, matVecMulMod, modPositive, mulMod } from './playground/modularArithmetic';
import {
  buildPatchRoute,
  DEFAULT_PATCH_ROUTES,
  GUIDED_PATCH_PRESETS,
  PATCH_MAX_CABLES,
  validatePatchRoute,
} from './playground/patchRouting';
import { addPolynomialsMod, multiplyPolynomialsNegacyclic } from './playground/polynomials';
import { solveToyLwe, TOY_LWE_DISCLAIMER } from './playground/toyLwe';
import { applyNoisePerturbation, clampQueryPointMath, REST_QUERY_POINT_MATH } from './playground/vectors';

describe('ENIGMA Infinity Educational Mathematical Playground', () => {
  it('constructs the exact 5x5x3 lattice (75 nodes, 170 edges) with inward +Y_math -> -Z_gltf axis mapping', () => {
    expect(CANONICAL_LATTICE_NODES).toHaveLength(75);
    expect(CANONICAL_LATTICE_EDGES).toHaveLength(170);

    const origin = CANONICAL_LATTICE_NODES.find((n) => n.id === 'INF_LATTICE_NODE_X00_Y00_Z00')!;
    const inwardY = CANONICAL_LATTICE_NODES.find((n) => n.id === 'INF_LATTICE_NODE_X00_Y01_Z00')!;
    expect(origin.initialGltfPos).toEqual([-0.068, 0.196, -0.142]);
    // +Y_math moves strictly inward (-Z_gltf)
    expect(inwardY.initialGltfPos[2]).toBeLessThan(origin.initialGltfPos[2]);
    expect(mathToGltfPos([0, 1, 0])).toEqual([-0.068, 0.196, -0.163]);
  });

  it('computes p = B*n, unimodular determinant checks, vector differences, and exhaustive finite-grid nearest lookup', () => {
    const ortho = buildBasisMatrix('orthogonal');
    expect(ortho.det).toBe(1);
    expect(ortho.isUnimodular).toBe(true);
    expect(transformMathPoint(ortho, [2, 3, 1])).toEqual([2, 3, 1]);

    // Shear clamps to [-0.35, 0.35]: col0=[1, 0.35, 0], col1=[0, 1, 0], col2=[0, 0.21, 1]
    const shear = buildBasisMatrix('shear', 0.45);
    expect(shear.det).toBe(1);
    expect(shear.isUnimodular).toBe(true);
    const pShear = transformMathPoint(shear, [1, 2, 1]);
    expect(pShear[0]).toBeCloseTo(1, 5);
    expect(pShear[1]).toBeCloseTo(0.35 * 1 + 2 + 0.35 * 0.6 * 1, 5);
    expect(pShear[2]).toBeCloseTo(1, 5);

    const diff = vectorDifference3([1, 1, 0], [4, 5, 0]);
    expect(diff.delta).toEqual([3, 4, 0]);
    expect(diff.length).toBe(5);

    const exactEval = evaluateLatticeGrid(ortho, [2, 2, 1]);
    expect(exactEval.nodes).toHaveLength(75);
    expect(exactEval.nearest.nodeId).toBe('INF_LATTICE_NODE_X02_Y02_Z01');
    expect(exactEval.nearest.distanceToQuery).toBe(0);

    // Lexicographic deterministic tie-breaking at midpoint [0.5, 0.5, 0]
    const tieEval = evaluateLatticeGrid(ortho, [0.5, 0.5, 0]);
    expect(tieEval.nearest.nodeId).toBe('INF_LATTICE_NODE_X00_Y00_Z00');
  });

  it('applies bounded educational noise perturbation across pedestal detents 0..3 and clamps query bounds', () => {
    const base = REST_QUERY_POINT_MATH;
    const off = applyNoisePerturbation(base, 0);
    expect(off.perturbedQuery).toEqual(base);
    expect(off.perturbationVector).toEqual([0, 0, 0]);
    expect(off.perturbationNorm).toBe(0);

    const low = applyNoisePerturbation(base, 1);
    const med = applyNoisePerturbation(base, 2);
    const high = applyNoisePerturbation(base, 3);
    expect(low.perturbedQuery).not.toEqual(base);
    expect(med.perturbedQuery).not.toEqual(low.perturbedQuery);
    expect(high.perturbedQuery).not.toEqual(med.perturbedQuery);

    const clamped = clampQueryPointMath([99, -20, 50]);
    expect(clamped).toEqual([4.2, -0.2, 2.15]);
  });

  it('evaluates canonical Euclidean modular arithmetic and 4x4 matrix-vector multiplication', () => {
    expect(modPositive(-3, 17)).toBe(14);
    expect(modPositive(35, 17)).toBe(1);
    expect(addMod(12, 9, 17)).toBe(4);
    expect(mulMod(6, 7, 17)).toBe(8);
    expect(() => modPositive(5, 0)).toThrow(RangeError);

    const A = [
      [2, 5, 0, 1],
      [1, 0, 3, 2],
      [4, 2, 1, 0],
      [0, 3, 2, 1],
    ];
    const s = [1, 2, -1, 0];
    expect(matVecMulExact(A, s)).toEqual([12, -2, 7, 4]);
    expect(matVecMulMod(A, s, 17)).toEqual([12, 15, 7, 4]);
  });

  it('executes negacyclic polynomial arithmetic in Z_q[x]/(x^4 + 1) with x^4 ≡ -1 folding', () => {
    // x^3 * x = x^4 ≡ -1 ≡ 16 (mod 17)
    const prod = multiplyPolynomialsNegacyclic([0, 0, 0, 1], [0, 1, 0, 0], 17);
    expect(prod.reducedCoeffs).toEqual([16, 0, 0, 0]);
    expect(prod.stages).toHaveLength(4);
    expect(prod.stages.map((s) => s.name)).toEqual(['ENCODE', 'TRANSFORM', 'COMBINE', 'REDUCE']);

    const sum = addPolynomialsMod([15, 4, 10, 2], [5, 14, 7, 16], 17);
    expect(sum.reducedCoeffs).toEqual([3, 1, 0, 1]);
  });

  it('solves deterministic Toy LWE with explicit educational disclaimer banner', () => {
    const noisy = solveToyLwe({ q: 17, seed: 2026, noiseEnabled: true });
    expect(noisy.banner).toBe(TOY_LWE_DISCLAIMER);
    expect(noisy.matrixA).toHaveLength(4);
    expect(noisy.secretS).toHaveLength(4);
    expect(noisy.exactModQ).toEqual(noisy.exactAs.map((v) => modPositive(v, 17)));
    expect(noisy.bModQ).toEqual(noisy.noisyAsPlusE.map((v) => modPositive(v, 17)));

    const noiseless = solveToyLwe({ q: 17, seed: 2026, noiseEnabled: false });
    expect(noiseless.errorE).toEqual([0, 0, 0, 0]);
    expect(noiseless.bModQ).toEqual(noiseless.exactModQ);
  });

  it('validates top-right mathematical patch routes and enforces the 3-cable limit', () => {
    expect(PATCH_MAX_CABLES).toBe(3);
    expect(DEFAULT_PATCH_ROUTES).toHaveLength(3);
    expect(DEFAULT_PATCH_ROUTES.every((r) => r.valid)).toBe(true);
    expect(GUIDED_PATCH_PRESETS.length).toBeGreaterThanOrEqual(2);

    expect(validatePatchRoute('A', 'A').valid).toBe(false);
    expect(validatePatchRoute('A', 'B').valid).toBe(false); // same source group
    expect(validatePatchRoute('S', 'T').valid).toBe(false); // sink to sink
    expect(validatePatchRoute('Z1', 'A').valid).toBe(false); // unknown socket
    expect(validatePatchRoute('A', 'J').valid).toBe(true);
    expect(validatePatchRoute('J', 'S').valid).toBe(true);

    const built = buildPatchRoute('A', 'J');
    expect(built.valid).toBe(true);
    expect(built.fromRole).toBe('operand_a');
    expect(built.toRole).toBe('poly_engine');
    expect(buildPatchRoute('A', 'B').valid).toBe(false);
  });
});
