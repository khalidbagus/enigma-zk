import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { PhotonRoundRecord } from '../quantum/types';

export interface PhotonAnchorRefs {
  rigRoot: THREE.Object3D | null;
  emit: THREE.Object3D | null;
  eveMeasure: THREE.Object3D | null;
  eveResend: THREE.Object3D | null;
  bobMeasure: THREE.Object3D | null;
  detector0: THREE.Object3D | null;
  detector1: THREE.Object3D | null;
}

interface PhotonAnimationProps {
  anchors: PhotonAnchorRefs;
  currentRound: PhotonRoundRecord | null;
  isPlaying: boolean;
  isPaused: boolean;
  playbackPhase: number;
  reducedMotion: boolean;
}

const COLOR_Z = new THREE.Color('#54DFFF'); // Rectilinear Z basis
const COLOR_X = new THREE.Color('#329CF5'); // Diagonal X basis
const COLOR_EVE = new THREE.Color('#FF453A'); // Intercepted / resent by Eve
const COLOR_NOISE = new THREE.Color('#FBBF24'); // Pauli channel disturbance

/**
 * Animates single-photon wavepacket pulse along actual world-space optical anchors
 * (resolving Eve's carriage-parented anchors dynamically every frame).
 */
export function PhotonAnimation({
  anchors,
  currentRound,
  isPlaying,
  isPaused,
  playbackPhase,
  reducedMotion,
}: PhotonAnimationProps) {
  const pulseRef = useRef<THREE.Mesh>(null);
  const haloRef = useRef<THREE.Mesh>(null);
  const pulseMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const haloMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const pEmit = useMemo(() => new THREE.Vector3(), []);
  const pEveIn = useMemo(() => new THREE.Vector3(), []);
  const pEveOut = useMemo(() => new THREE.Vector3(), []);
  const pBob = useMemo(() => new THREE.Vector3(), []);
  const pDet = useMemo(() => new THREE.Vector3(), []);
  const pos = useMemo(() => new THREE.Vector3(), []);
  const color = useMemo(() => new THREE.Color(), []);

  useFrame(({ clock }) => {
    const pulse = pulseRef.current;
    const halo = haloRef.current;
    const pulseMat = pulseMatRef.current;
    const haloMat = haloMatRef.current;
    if (!pulse || !halo || !pulseMat || !haloMat) return;

    const showPulse =
      currentRound !== null &&
      !reducedMotion &&
      (isPlaying || (isPaused && playbackPhase > 0 && playbackPhase < 1));

    if (
      !showPulse ||
      !anchors.rigRoot ||
      !anchors.emit ||
      !anchors.bobMeasure ||
      !anchors.detector0 ||
      !anchors.detector1
    ) {
      pulse.visible = false;
      halo.visible = false;
      return;
    }

    anchors.rigRoot.updateWorldMatrix(true, true);
    const toLocal = (obj: THREE.Object3D, out: THREE.Vector3) => {
      obj.getWorldPosition(out);
      anchors.rigRoot!.worldToLocal(out);
    };

    toLocal(anchors.emit, pEmit);
    toLocal(anchors.bobMeasure, pBob);
    toLocal(currentRound.bobBit === 0 ? anchors.detector0 : anchors.detector1, pDet);

    const t = Math.max(0, Math.min(1, playbackPhase));
    const hasNoise =
      currentRound.pauliErrorPreEve !== 'I' || currentRound.pauliErrorPostEve !== 'I';
    const eveIntercepted =
      currentRound.eve.intercepted && anchors.eveMeasure && anchors.eveResend;

    if (eveIntercepted) {
      toLocal(anchors.eveMeasure!, pEveIn);
      toLocal(anchors.eveResend!, pEveOut);

      if (t < 0.36) {
        const u = t / 0.36;
        pos.lerpVectors(pEmit, pEveIn, u);
        color.copy(currentRound.aliceBasis === 'Z' ? COLOR_Z : COLOR_X);
      } else if (t < 0.44) {
        pos.copy(pEveIn);
        color.copy(COLOR_EVE);
      } else if (t < 0.78) {
        const u = (t - 0.44) / 0.34;
        pos.lerpVectors(pEveOut, pBob, u);
        color.copy(hasNoise ? COLOR_NOISE : COLOR_EVE);
      } else {
        const u = (t - 0.78) / 0.22;
        pos.lerpVectors(pBob, pDet, u);
        color.copy(COLOR_EVE);
      }
    } else {
      if (t < 0.76) {
        const u = t / 0.76;
        pos.lerpVectors(pEmit, pBob, u);
        const baseCol = currentRound.aliceBasis === 'Z' ? COLOR_Z : COLOR_X;
        color.copy(hasNoise && u > 0.45 ? COLOR_NOISE : baseCol);
      } else {
        const u = (t - 0.76) / 0.24;
        pos.lerpVectors(pBob, pDet, u);
        color.copy(hasNoise ? COLOR_NOISE : currentRound.bobBasis === 'Z' ? COLOR_Z : COLOR_X);
      }
    }

    const shimmer = 1 + 0.16 * Math.sin(clock.elapsedTime * 28);
    pulse.visible = true;
    halo.visible = true;
    pulse.position.copy(pos);
    halo.position.copy(pos);
    pulse.scale.setScalar(shimmer);
    halo.scale.setScalar(1.9 * shimmer);

    pulseMat.color.copy(color).multiplyScalar(2.4);
    haloMat.color.copy(color);
  });

  return (
    <group name="Q_Runtime_Photon_Pulse_Group">
      <mesh ref={pulseRef} visible={false}>
        <sphereGeometry args={[0.0042, 12, 10]} />
        <meshBasicMaterial ref={pulseMatRef} color="#54DFFF" toneMapped={false} />
      </mesh>
      <mesh ref={haloRef} visible={false}>
        <sphereGeometry args={[0.0072, 12, 10]} />
        <meshBasicMaterial
          ref={haloMatRef}
          color="#329CF5"
          transparent
          opacity={0.35}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}
