import type { NoiseDetentLevel, Vec3Tuple } from '../types';
import { euclideanDistance3 } from './lattice';

export const REST_QUERY_POINT_MATH: Vec3Tuple = [2.35, 2.25, 1.35];

export const NOISE_MAGNITUDES: Record<NoiseDetentLevel, number> = {
  0: 0.0,
  1: 0.24,
  2: 0.52,
  3: 0.86,
};

export const NOISE_LABELS: Record<NoiseDetentLevel, 'OFF' | 'LOW' | 'MED' | 'HIGH'> = {
  0: 'OFF',
  1: 'LOW',
  2: 'MED',
  3: 'HIGH',
};

/**
 * Clamps the interactive query point inside the physical brass lattice frame boundaries.
 */
export function clampQueryPointMath(p: Vec3Tuple): Vec3Tuple {
  return [
    Number(Math.max(-0.2, Math.min(4.2, p[0])).toFixed(3)),
    Number(Math.max(-0.2, Math.min(4.2, p[1])).toFixed(3)),
    Number(Math.max(-0.15, Math.min(2.15, p[2])).toFixed(3)),
  ];
}

/**
 * Computes a bounded educational perturbation vector e_math for the noise dial detent.
 * Completely isolated from any standardized ML-KEM/ML-DSA randomness.
 */
export function computeNoisePerturbationVector(level: NoiseDetentLevel): Vec3Tuple {
  const mag = NOISE_MAGNITUDES[level];
  if (mag === 0) return [0, 0, 0];
  // Fixed educational normalized direction [-0.62, -0.58, -0.53] matching Phase I perturbation placement
  const inv = 1 / Math.sqrt(0.62 * 0.62 + 0.58 * 0.58 + 0.53 * 0.53);
  return [
    Number((-0.62 * inv * mag).toFixed(4)),
    Number((-0.58 * inv * mag).toFixed(4)),
    Number((-0.53 * inv * mag).toFixed(4)),
  ];
}

export function applyNoisePerturbation(
  query: Vec3Tuple,
  level: NoiseDetentLevel
): {
  originalQuery: Vec3Tuple;
  perturbationVector: Vec3Tuple;
  perturbedQuery: Vec3Tuple;
  perturbationNorm: number;
} {
  const originalQuery = clampQueryPointMath(query);
  const perturbationVector = computeNoisePerturbationVector(level);
  const perturbedQuery = clampQueryPointMath([
    originalQuery[0] + perturbationVector[0],
    originalQuery[1] + perturbationVector[1],
    originalQuery[2] + perturbationVector[2],
  ]);
  return {
    originalQuery,
    perturbationVector,
    perturbedQuery,
    perturbationNorm: Number(euclideanDistance3([0, 0, 0], perturbationVector).toFixed(4)),
  };
}
