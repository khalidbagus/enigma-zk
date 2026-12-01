import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Letter } from '../enigma/engine';
import type { PatchRoute } from '../pqc/types';
import { INF_BAKED_PATCH_MESHES } from './infinityMeshContract';

const CABLE_COLORS = ['#A16BF5', '#FFC857', '#D9C2FF'] as const;
const CABLE_RADIUS = 0.0018;
const PLUG_HEIGHT = 0.008;
const PLUG_RADIUS = 0.0024;

interface InfinityPatchbayProps {
  rigRoot: THREE.Object3D | null;
  socketPositions: Map<Letter, THREE.Vector3>;
  routes: readonly PatchRoute[];
  pendingSocket: string | null;
  hoveredSocketRef: React.MutableRefObject<Letter | null>;
  onClickSocket?: (letter: string) => void;
}

/**
 * Renders up to 3 upward-arching patch cables seated vertically into the top-right
 * deck patchbay sockets (Socket_A..Z). Hides baked Phase I patchbay cables on mount
 * and restores their visibility on unmount without modifying the GLB asset.
 */
export function InfinityPatchbay({
  rigRoot,
  socketPositions,
  routes,
  pendingSocket,
  hoveredSocketRef,
  onClickSocket,
}: InfinityPatchbayProps) {
  const { camera, pointer, raycaster } = useThree();
  const hoverFloorPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.055), []);
  const previewMeshRef = useRef<THREE.Mesh>(null);
  const hoverRingRef = useRef<THREE.Mesh>(null);
  const previewOrigin = useMemo(() => new THREE.Vector3(), []);
  const previewTarget = useMemo(() => new THREE.Vector3(), []);
  const localHitVec = useMemo(() => new THREE.Vector3(), []);
  const socketEntries = useMemo(() => Array.from(socketPositions.entries()), [socketPositions]);

  const findNearestSocket = (localX: number, localZ: number): { letter: Letter; pos: THREE.Vector3 } | null => {
    let best: { letter: Letter; pos: THREE.Vector3 } | null = null;
    let bestDistSq = 0.0095 * 0.0095;
    for (const [letter, pos] of socketEntries) {
      const dx = localX - pos.x;
      // Bias slightly forward (+Z) so clicking the socket ring OR printed letter below it selects this socket
      const dz = localZ - (pos.z + 0.0012);
      const dSq = dx * dx + dz * dz;
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        best = { letter, pos };
      }
    }
    return best;
  };

  // Hide baked static patchbay cables while runtime patchbay is active; restore on cleanup
  useEffect(() => {
    if (!rigRoot) return;
    const saved: { obj: THREE.Object3D; visible: boolean }[] = [];
    for (const name of INF_BAKED_PATCH_MESHES) {
      const obj = rigRoot.getObjectByName(name);
      if (obj) {
        saved.push({ obj, visible: obj.visible });
        obj.visible = false;
      }
    }
    return () => {
      for (const item of saved) {
        item.obj.visible = item.visible;
      }
    };
  }, [rigRoot]);

  const builtCables = useMemo(() => {
    return routes.map((route, idx) => {
      const start = socketPositions.get(route.fromSocket as Letter);
      const end = socketPositions.get(route.toSocket as Letter);
      if (!start || !end) return null;

      const dist = start.distanceTo(end);
      const archH = 0.018 + idx * 0.006 + Math.min(0.022, dist * 0.32);

      const pts = [
        new THREE.Vector3(start.x, start.y + 0.002, start.z),
        new THREE.Vector3(start.x, start.y + archH * 0.72, start.z),
        new THREE.Vector3((start.x + end.x) * 0.5, Math.max(start.y, end.y) + archH, (start.z + end.z) * 0.5),
        new THREE.Vector3(end.x, end.y + archH * 0.72, end.z),
        new THREE.Vector3(end.x, end.y + 0.002, end.z),
      ];
      const curve = new THREE.CatmullRomCurve3(pts);
      const tubeGeo = new THREE.TubeGeometry(curve, 22, CABLE_RADIUS, 8, false);
      return {
        id: route.id,
        fromSocket: route.fromSocket,
        toSocket: route.toSocket,
        color: CABLE_COLORS[idx % CABLE_COLORS.length],
        geometry: tubeGeo,
        start: start.clone(),
        end: end.clone(),
      };
    });
  }, [routes, socketPositions]);

  useEffect(() => {
    return () => {
      for (const c of builtCables) {
        c?.geometry.dispose();
      }
    };
  }, [builtCables]);

  // Live hover preview spline when pending socket is selected
  useFrame(({ clock }) => {
    const preview = previewMeshRef.current;
    if (!preview || !rigRoot || !pendingSocket) {
      if (preview) preview.visible = false;
      return;
    }

    const pStart = socketPositions.get(pendingSocket as Letter);
    if (!pStart) {
      preview.visible = false;
      return;
    }

    const hovered = hoveredSocketRef.current;
    if (hovered && hovered !== pendingSocket && socketPositions.has(hovered)) {
      previewTarget.copy(socketPositions.get(hovered)!);
      previewTarget.y += 0.004;
    } else {
      raycaster.setFromCamera(pointer, camera);
      const hitWorld = new THREE.Vector3();
      const rigMat = rigRoot.matrixWorld;
      const worldPlane = hoverFloorPlane.clone().applyMatrix4(rigMat);
      if (!raycaster.ray.intersectPlane(worldPlane, hitWorld)) {
        preview.visible = false;
        return;
      }
      rigRoot.worldToLocal(hitWorld);
      previewTarget.set(
        THREE.MathUtils.clamp(hitWorld.x, 0.02, 0.13),
        pStart.y + 0.015 + 0.003 * Math.sin(clock.elapsedTime * 5),
        THREE.MathUtils.clamp(hitWorld.z, -0.145, -0.08)
      );
    }

    previewOrigin.set(pStart.x, pStart.y + 0.003, pStart.z);
    const mid = new THREE.Vector3().lerpVectors(previewOrigin, previewTarget, 0.5);
    mid.y += 0.022;
    const curve = new THREE.CatmullRomCurve3([previewOrigin.clone(), mid, previewTarget.clone()]);
    const nextGeo = new THREE.TubeGeometry(curve, 14, CABLE_RADIUS * 0.85, 6, false);
    const oldGeo = preview.geometry;
    preview.geometry = nextGeo;
    oldGeo?.dispose();
    preview.visible = true;
  });

  return (
    <group>
      {builtCables.map((cable) =>
        cable ? (
          <group key={cable.id}>
            <mesh
              name={`Socket_${cable.fromSocket}`}
              geometry={cable.geometry}
              onClick={(e) => {
                e.stopPropagation();
                onClickSocket?.(cable.fromSocket);
              }}
            >
              <meshStandardMaterial color={cable.color} roughness={0.42} metalness={0.18} />
            </mesh>
            <mesh
              name={`Socket_${cable.fromSocket}`}
              position={[cable.start.x, cable.start.y + PLUG_HEIGHT * 0.4, cable.start.z]}
              onClick={(e) => {
                e.stopPropagation();
                onClickSocket?.(cable.fromSocket);
              }}
            >
              <cylinderGeometry args={[PLUG_RADIUS, PLUG_RADIUS, PLUG_HEIGHT, 10]} />
              <meshStandardMaterial color="#A77A3D" roughness={0.28} metalness={0.86} />
            </mesh>
            <mesh
              name={`Socket_${cable.toSocket}`}
              position={[cable.end.x, cable.end.y + PLUG_HEIGHT * 0.4, cable.end.z]}
              onClick={(e) => {
                e.stopPropagation();
                onClickSocket?.(cable.toSocket);
              }}
            >
              <cylinderGeometry args={[PLUG_RADIUS, PLUG_RADIUS, PLUG_HEIGHT, 10]} />
              <meshStandardMaterial color="#A77A3D" roughness={0.28} metalness={0.86} />
            </mesh>
          </group>
        ) : null
      )}
      <mesh ref={previewMeshRef} visible={false} raycast={() => null}>
        <bufferGeometry />
        <meshBasicMaterial color="#D9C2FF" transparent opacity={0.65} toneMapped={false} />
      </mesh>
      {/* Live cyan hover target ring showing exact socket that will be clicked */}
      <mesh ref={hoverRingRef} visible={false} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <ringGeometry args={[0.004, 0.0058, 20]} />
        <meshBasicMaterial
          color="#22D3EE"
          transparent
          opacity={0.95}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>
      {/* Pending selection ring */}
      {pendingSocket && socketPositions.has(pendingSocket as Letter) ? (
        <mesh
          position={[
            socketPositions.get(pendingSocket as Letter)!.x,
            socketPositions.get(pendingSocket as Letter)!.y + 0.0022,
            socketPositions.get(pendingSocket as Letter)!.z,
          ]}
          rotation={[-Math.PI / 2, 0, 0]}
          raycast={() => null}
        >
          <ringGeometry args={[0.0042, 0.0064, 24]} />
          <meshBasicMaterial
            color="#D9C2FF"
            transparent
            opacity={0.95}
            side={THREE.DoubleSide}
            toneMapped={false}
          />
        </mesh>
      ) : null}
      {/* Flush Voronoi patchbay hitbox plane — effortless click/hover across all 26 sockets with zero dead gaps */}
      <mesh
        name="INF_PATCHBAY_HITBOX"
        position={[0.075, 0.0505, -0.1085]}
        rotation={[-Math.PI / 2, 0, 0]}
        onPointerMove={(e) => {
          if (!rigRoot) return;
          e.stopPropagation();
          localHitVec.copy(e.point);
          rigRoot.worldToLocal(localHitVec);
          const match = findNearestSocket(localHitVec.x, localHitVec.z);
          hoveredSocketRef.current = match ? match.letter : null;
          if (typeof document !== 'undefined') {
            document.body.style.cursor = match ? 'pointer' : 'auto';
          }
          if (hoverRingRef.current) {
            if (match) {
              hoverRingRef.current.position.set(match.pos.x, match.pos.y + 0.0024, match.pos.z);
              hoverRingRef.current.visible = true;
            } else {
              hoverRingRef.current.visible = false;
            }
          }
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          hoveredSocketRef.current = null;
          if (hoverRingRef.current) hoverRingRef.current.visible = false;
          if (typeof document !== 'undefined') {
            document.body.style.cursor = 'auto';
          }
        }}
        onClick={(e) => {
          if (!rigRoot) return;
          e.stopPropagation();
          localHitVec.copy(e.point);
          rigRoot.worldToLocal(localHitVec);
          const match = findNearestSocket(localHitVec.x, localHitVec.z);
          if (match) {
            onClickSocket?.(match.letter);
          }
        }}
      >
        <planeGeometry args={[0.096, 0.036]} />
        <meshBasicMaterial transparent opacity={0.01} colorWrite={false} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}
