import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { NoiseDetentLevel, WorkflowStageId } from '../pqc/types';

export interface InfinityDataFlowAnchors {
  rigRoot: THREE.Object3D | null;
  recKeygen: THREE.Object3D | null;
  pkOut: THREE.Object3D | null;
  pkIn: THREE.Object3D | null;
  sndEncaps: THREE.Object3D | null;
  ctOut: THREE.Object3D | null;
  ctIn: THREE.Object3D | null;
  recDecaps: THREE.Object3D | null;
  recSecretLocal: THREE.Object3D | null;
  keyInserted: THREE.Object3D | null;
  polyIn: THREE.Object3D | null;
  polyOut: THREE.Object3D | null;
  matrixIn: THREE.Object3D | null;
  matrixOut: THREE.Object3D | null;
  noiseEmit: THREE.Object3D | null;
  queryMarker: THREE.Object3D | null;
}

interface InfinityDataFlowProps {
  anchors: InfinityDataFlowAnchors;
  activeRouteId: string | null;
  workflowStage: WorkflowStageId;
  noiseLevel: NoiseDetentLevel;
  reducedMotion: boolean;
}

const PK_COLOR = new THREE.Color('#D9C2FF');
const CT_COLOR = new THREE.Color('#7038D4');
const LOCAL_COLOR = new THREE.Color('#BB86FC');
const NOISE_COLOR = new THREE.Color('#FFC857');

/**
 * Animates conceptual data packets exclusively along manifest-approved routes using
 * live getWorldPosition() anchor transforms. Public conduits carry only PK / CT / math demos.
 */
export function InfinityDataFlow({
  anchors,
  activeRouteId,
  workflowStage,
  noiseLevel,
  reducedMotion,
}: InfinityDataFlowProps) {
  const pktRef = useRef<THREE.Mesh>(null);
  const haloRef = useRef<THREE.Mesh>(null);
  const pktMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const haloMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const p0 = useMemo(() => new THREE.Vector3(), []);
  const p1 = useMemo(() => new THREE.Vector3(), []);
  const pMid = useMemo(() => new THREE.Vector3(), []);
  const pos = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ clock }) => {
    const pkt = pktRef.current;
    const halo = haloRef.current;
    const pktMat = pktMatRef.current;
    const haloMat = haloMatRef.current;
    if (!pkt || !halo || !pktMat || !haloMat) return;

    if (reducedMotion || !anchors.rigRoot) {
      pkt.visible = false;
      halo.visible = false;
      return;
    }

    let startObj: THREE.Object3D | null = null;
    let endObj: THREE.Object3D | null = null;
    let color = PK_COLOR;
    let archY = 0;

    if (workflowStage === 'kem_keygen' || activeRouteId === 'public_key_transfer') {
      startObj = anchors.pkOut;
      endObj = anchors.pkIn;
      color = PK_COLOR;
      archY = 0.012;
    } else if (workflowStage === 'kem_encapsulate' || activeRouteId === 'kem_ciphertext_transfer') {
      startObj = anchors.ctOut;
      endObj = anchors.ctIn;
      color = CT_COLOR;
      archY = -0.014;
    } else if (workflowStage === 'kem_decapsulate' || activeRouteId === 'shared_secret_confirmation') {
      startObj = anchors.recDecaps;
      endObj = anchors.recSecretLocal;
      color = LOCAL_COLOR;
    } else if (activeRouteId === 'mathematical_processing') {
      startObj = anchors.polyIn;
      endObj = anchors.polyOut;
      color = LOCAL_COLOR;
    } else if (noiseLevel > 0 && activeRouteId === 'noise_visualization') {
      startObj = anchors.noiseEmit;
      endObj = anchors.queryMarker;
      color = NOISE_COLOR;
      archY = 0.016;
    }

    if (!startObj || !endObj) {
      pkt.visible = false;
      halo.visible = false;
      return;
    }

    anchors.rigRoot.updateWorldMatrix(true, true);
    startObj.getWorldPosition(p0);
    endObj.getWorldPosition(p1);
    anchors.rigRoot.worldToLocal(p0);
    anchors.rigRoot.worldToLocal(p1);

    const u = (clock.elapsedTime * 1.15) % 1;
    pMid.lerpVectors(p0, p1, 0.5);
    pMid.y += archY;

    // Quadratic bezier along anchor route
    const inv = 1 - u;
    pos.set(
      inv * inv * p0.x + 2 * inv * u * pMid.x + u * u * p1.x,
      inv * inv * p0.y + 2 * inv * u * pMid.y + u * u * p1.y,
      inv * inv * p0.z + 2 * inv * u * pMid.z + u * u * p1.z
    );

    pkt.visible = true;
    halo.visible = true;
    pkt.position.copy(pos);
    halo.position.copy(pos);
    pktMat.color.copy(color);
    haloMat.color.copy(color);
    const pulse = 1 + 0.3 * Math.sin(clock.elapsedTime * 10);
    halo.scale.setScalar(pulse);
  });

  return (
    <group>
      <mesh ref={pktRef} visible={false} raycast={() => null}>
        <sphereGeometry args={[0.0042, 12, 10]} />
        <meshBasicMaterial ref={pktMatRef} toneMapped={false} />
      </mesh>
      <mesh ref={haloRef} visible={false} raycast={() => null}>
        <sphereGeometry args={[0.0085, 12, 10]} />
        <meshBasicMaterial ref={haloMatRef} transparent opacity={0.34} toneMapped={false} />
      </mesh>
    </group>
  );
}
