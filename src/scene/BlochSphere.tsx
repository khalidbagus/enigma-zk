import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { mathBlochToModelLocal, stateToBlochVector } from '../quantum/states';
import type { BlochVector, QuantumStateId } from '../quantum/types';

export interface BlochSphereBindings {
  vectorObj: THREE.Object3D | null;
  stateMarkers: Record<QuantumStateId, THREE.MeshStandardMaterial | null>;
}

interface BlochSphereProps {
  bindings: BlochSphereBindings;
  activeState: QuantumStateId;
  activeVectorMath?: BlochVector | null;
}

const UP_Y = new THREE.Vector3(0, 1, 0);
const ACTIVE_MARKER_COLOR = new THREE.Color('#54DFFF');
const IDLE_MARKER_COLOR = new THREE.Color('#1677FF');

/**
 * Synchronizes Q_BLOCH_VECTOR rotation (origin at Q_ANCHOR_BLOCH_CENTER, initially +Y)
 * using the explicit mathematical->model coordinate map (x, y, z) -> (x, z, -y),
 * preserving H -> +Y, V -> -Y, D -> +X, A -> -X.
 */
export function BlochSphere({ bindings, activeState, activeVectorMath }: BlochSphereProps) {
  const targetQuat = useMemo(() => new THREE.Quaternion(), []);
  const dirVec = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const lerpFactor = 1 - Math.exp(-14 * dt);

    const mathVec = activeVectorMath ?? stateToBlochVector(activeState);
    const local = mathBlochToModelLocal(mathVec);
    dirVec.set(local.x, local.y, local.z).normalize();

    if (bindings.vectorObj) {
      // Handle exact antipodal (-Y) vector cleanly without NaN quaternion
      if (dirVec.y < -0.9999) {
        targetQuat.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI);
      } else {
        targetQuat.setFromUnitVectors(UP_Y, dirVec);
      }
      bindings.vectorObj.quaternion.slerp(targetQuat, lerpFactor);
    }

    (['H', 'V', 'D', 'A'] as const).forEach((stateId) => {
      const mat = bindings.stateMarkers[stateId];
      if (!mat) return;
      const isSelected = stateId === activeState;
      const targetIntensity = isSelected ? 4.2 : 1.4;
      const targetCol = isSelected ? ACTIVE_MARKER_COLOR : IDLE_MARKER_COLOR;
      mat.emissive.lerp(targetCol, lerpFactor);
      mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, targetIntensity, lerpFactor);
    });
  });

  return null;
}
