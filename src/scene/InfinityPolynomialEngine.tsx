import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { WorkflowStageId } from '../pqc/types';

export interface PolynomialEngineBindings {
  rollers: (THREE.Object3D | null)[];
  rollerBaseRotX: number[];
}

interface InfinityPolynomialEngineProps {
  bindings: PolynomialEngineBindings;
  activeStage: 0 | 1 | 2 | 3 | 4;
  workflowStage: WorkflowStageId;
  coeffs: readonly number[];
  isPlaying: boolean;
  isPaused: boolean;
  reducedMotion: boolean;
}

/**
 * Animates INF_POLY_ROLLER_01..04 around their verified local X axles,
 * keeping twin CC0 involute spur gears attached rigidly as part of each roller mesh.
 * Reflects active math stages or conceptual crypto processing when not paused.
 */
export function InfinityPolynomialEngine({
  bindings,
  activeStage,
  workflowStage,
  coeffs,
  isPlaying,
  isPaused,
  reducedMotion,
}: InfinityPolynomialEngineProps) {
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const lerpT = 1 - Math.exp(-10 * dt);

    const cryptoSpinning =
      isPlaying &&
      !isPaused &&
      (workflowStage === 'kem_keygen' ||
        workflowStage === 'kem_encapsulate' ||
        workflowStage === 'kem_decapsulate' ||
        workflowStage === 'aes_encrypt');

    for (let i = 0; i < 4; i++) {
      const roller = bindings.rollers[i];
      if (!roller) continue;

      if (reducedMotion) {
        const coeff = coeffs[i] ?? 0;
        const detentAngle = ((coeff % 12) * (Math.PI * 2)) / 12;
        roller.rotation.x = THREE.MathUtils.lerp(roller.rotation.x, detentAngle, lerpT);
        continue;
      }

      if (cryptoSpinning && !isPaused) {
        const dir = i % 2 === 0 ? 1 : -1;
        roller.rotation.x += dir * dt * (1.8 + i * 0.35);
      } else if (activeStage > 0) {
        const coeff = coeffs[i] ?? 0;
        const stageBonus = activeStage === i + 1 ? Math.PI * 0.5 : 0;
        const target = (((coeff % 12) * (Math.PI * 2)) / 12) + stageBonus;
        roller.rotation.x = THREE.MathUtils.lerp(roller.rotation.x, target, lerpT);
      } else {
        const base = bindings.rollerBaseRotX[i] ?? 0;
        roller.rotation.x = THREE.MathUtils.lerp(roller.rotation.x, base, lerpT);
      }
    }
  });

  return null;
}
