import { useEffect, useMemo, useRef } from 'react';
import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  CANONICAL_LATTICE_EDGES,
  CANONICAL_LATTICE_NODES,
  LATTICE_ORIGIN_GLTF,
  LATTICE_STEP_M,
  mathToGltfPos,
} from '../pqc/playground/lattice';
import { clampQueryPointMath } from '../pqc/playground/vectors';
import type {
  BasisMatrix,
  BasisPresetId,
  LatticePointSnapshot,
  NoiseDetentLevel,
  Vec3Tuple,
} from '../pqc/types';

export interface LatticePlaygroundBindings {
  nodes: Map<string, { obj: THREE.Object3D; mat: THREE.MeshStandardMaterial | null }>;
  bakedEdgeGroups: [THREE.Object3D | null, THREE.Object3D | null, THREE.Object3D | null];
  basisVectors: {
    X: { obj: THREE.Object3D | null; mat: THREE.MeshStandardMaterial | null };
    Y: { obj: THREE.Object3D | null; mat: THREE.MeshStandardMaterial | null };
    Z: { obj: THREE.Object3D | null; mat: THREE.MeshStandardMaterial | null };
  };
  queryObj: THREE.Object3D | null;
  perturbationObj: THREE.Object3D | null;
  nearestRingObj: THREE.Object3D | null;
  nearestRingMat: THREE.MeshStandardMaterial | null;
}

interface LatticePlaygroundProps {
  rigRoot: THREE.Object3D | null;
  bindings: LatticePlaygroundBindings;
  basisPreset: BasisPresetId;
  basisShear: number;
  basisMatrix: BasisMatrix;
  highlightedBasisAxis: 'X' | 'Y' | 'Z' | null;
  snapshots: readonly LatticePointSnapshot[];
  nearestNode: LatticePointSnapshot;
  selectedNodes: readonly string[];
  queryPoint: Vec3Tuple;
  perturbedQueryPoint: Vec3Tuple;
  noiseLevel: NoiseDetentLevel;
  onQueryDragChange: (pos: Vec3Tuple) => void;
  onOrbitLockChange: (locked: boolean) => void;
}

const NODE_BASE_COLOR = new THREE.Color('#BB86FC');
const NODE_SELECTED_COLOR = new THREE.Color('#FFC857');
const NODE_NEAREST_COLOR = new THREE.Color('#F4EFE5');
const BASIS_IDLE_SCALE = new THREE.Vector3(1, 1, 1);

const REST_DIR_X = new THREE.Vector3(1, 0, 0);
const REST_DIR_Y = new THREE.Vector3(0, 0, -1); // Verified inward Y arrow direction in GLTF
const REST_DIR_Z = new THREE.Vector3(0, 1, 0);

const NODE_INDEX_BY_ID = new Map<string, number>(
  CANONICAL_LATTICE_NODES.map((n, idx) => [n.id, idx])
);

export function LatticePlayground({
  rigRoot,
  bindings,
  basisPreset,
  basisShear,
  basisMatrix,
  highlightedBasisAxis,
  snapshots,
  nearestNode,
  selectedNodes,
  queryPoint,
  perturbedQueryPoint,
  noiseLevel,
  onQueryDragChange,
  onOrbitLockChange,
}: LatticePlaygroundProps) {
  const { camera, raycaster, pointer } = useThree();
  const isDraggingRef = useRef(false);
  const dragPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.25), []);
  const dynamicLinesRef = useRef<THREE.LineSegments>(null);
  const noiseLineRef = useRef<THREE.Line>(null);

  // Pre-allocate single reusable 170-edge LineSegments BufferGeometry (zero per-frame allocations)
  const dynamicEdgeGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(CANONICAL_LATTICE_EDGES.length * 2 * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  const noiseOffsetGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    return geo;
  }, []);

  const noiseLineObj = useMemo(() => {
    const line = new THREE.Line(
      noiseOffsetGeo,
      new THREE.LineBasicMaterial({ color: '#FFC857', transparent: true, opacity: 0.9 })
    );
    // Disable Three.js Line raycasting (default threshold is 1m, which blocks patchbay clicks behind it)
    line.raycast = () => {};
    return line;
  }, [noiseOffsetGeo]);

  useEffect(() => {
    return () => {
      dynamicEdgeGeo.dispose();
      noiseOffsetGeo.dispose();
      noiseLineObj.material.dispose();
    };
  }, [dynamicEdgeGeo, noiseOffsetGeo, noiseLineObj]);

  // Safety restoration if pointer leaves window / cancels / blurs during dragging
  useEffect(() => {
    const stopDrag = () => {
      if (isDraggingRef.current) {
        isDraggingRef.current = false;
        onOrbitLockChange(false);
      }
    };
    window.addEventListener('pointerup', stopDrag);
    window.addEventListener('pointercancel', stopDrag);
    window.addEventListener('blur', stopDrag);
    return () => {
      window.removeEventListener('pointerup', stopDrag);
      window.removeEventListener('pointercancel', stopDrag);
      window.removeEventListener('blur', stopDrag);
      onOrbitLockChange(false);
    };
  }, [onOrbitLockChange]);

  const isCanonicalIdentity =
    basisPreset === 'orthogonal' && Math.abs(basisShear) < 1e-4;

  // Toggle static baked edges vs dynamic reconstructed edges + update node positions & basis arrows
  useEffect(() => {
    const [gx, gy, gz] = bindings.bakedEdgeGroups;
    if (gx) gx.visible = isCanonicalIdentity;
    if (gy) gy.visible = isCanonicalIdentity;
    if (gz) gz.visible = isCanonicalIdentity;
    if (dynamicLinesRef.current) {
      dynamicLinesRef.current.visible = !isCanonicalIdentity;
    }

    // Update all 75 node world transforms
    for (const snap of snapshots) {
      const node = bindings.nodes.get(snap.nodeId);
      if (node) {
        node.obj.position.set(snap.gltfPos[0], snap.gltfPos[1], snap.gltfPos[2]);
      }
    }

    // Reconstruct dynamic edge BufferGeometry in-place from authoritative edges[]
    if (!isCanonicalIdentity) {
      const posAttr = dynamicEdgeGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let eIdx = 0; eIdx < CANONICAL_LATTICE_EDGES.length; eIdx++) {
        const edge = CANONICAL_LATTICE_EDGES[eIdx];
        const iFrom = NODE_INDEX_BY_ID.get(edge.fromNode);
        const iTo = NODE_INDEX_BY_ID.get(edge.toNode);
        if (iFrom === undefined || iTo === undefined) continue;
        const pFrom = snapshots[iFrom]?.gltfPos;
        const pTo = snapshots[iTo]?.gltfPos;
        if (!pFrom || !pTo) continue;
        const base = eIdx * 6;
        arr[base] = pFrom[0];
        arr[base + 1] = pFrom[1];
        arr[base + 2] = pFrom[2];
        arr[base + 3] = pTo[0];
        arr[base + 4] = pTo[1];
        arr[base + 5] = pTo[2];
      }
      posAttr.needsUpdate = true;
      dynamicEdgeGeo.computeBoundingSphere();
    }

    // Update basis vector X/Y/Z orientations cleanly from corrected inward rest orientations
    const orientArrow = (
      obj: THREE.Object3D | null,
      restDir: THREE.Vector3,
      restLen: number,
      colMath: Vec3Tuple
    ) => {
      if (!obj) return;
      if (isCanonicalIdentity) {
        obj.quaternion.identity();
        obj.scale.copy(BASIS_IDLE_SCALE);
        return;
      }
      const pEnd = mathToGltfPos(colMath);
      const delta = new THREE.Vector3(
        pEnd[0] - LATTICE_ORIGIN_GLTF[0],
        pEnd[1] - LATTICE_ORIGIN_GLTF[1],
        pEnd[2] - LATTICE_ORIGIN_GLTF[2]
      );
      const len = Math.max(0.005, delta.length());
      obj.quaternion.setFromUnitVectors(restDir, delta.normalize());
      const ratio = len / restLen;
      if (Math.abs(restDir.x) > 0.5) obj.scale.set(ratio, 1, 1);
      else if (Math.abs(restDir.y) > 0.5) obj.scale.set(1, ratio, 1);
      else obj.scale.set(1, 1, ratio);
    };

    orientArrow(bindings.basisVectors.X.obj, REST_DIR_X, LATTICE_STEP_M.x, basisMatrix.col0);
    orientArrow(bindings.basisVectors.Y.obj, REST_DIR_Y, LATTICE_STEP_M.y, basisMatrix.col1);
    orientArrow(bindings.basisVectors.Z.obj, REST_DIR_Z, LATTICE_STEP_M.z, basisMatrix.col2);
  }, [bindings, isCanonicalIdentity, snapshots, basisMatrix, dynamicEdgeGeo]);

  // Update query point, perturbation marker, perturbation line, and nearest-point marker
  useEffect(() => {
    const qGltf = mathToGltfPos(queryPoint);
    const pGltf = mathToGltfPos(perturbedQueryPoint);
    if (bindings.queryObj) {
      bindings.queryObj.position.set(qGltf[0], qGltf[1], qGltf[2]);
    }
    if (bindings.perturbationObj) {
      bindings.perturbationObj.visible = noiseLevel > 0;
      bindings.perturbationObj.position.set(pGltf[0], pGltf[1], pGltf[2]);
    }
    if (bindings.nearestRingObj) {
      bindings.nearestRingObj.position.set(
        nearestNode.gltfPos[0],
        nearestNode.gltfPos[1],
        nearestNode.gltfPos[2]
      );
    }
    if (noiseLineRef.current) {
      noiseLineRef.current.visible = noiseLevel > 0;
      if (noiseLevel > 0) {
        const attr = noiseOffsetGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        arr[0] = qGltf[0];
        arr[1] = qGltf[1];
        arr[2] = qGltf[2];
        arr[3] = pGltf[0];
        arr[4] = pGltf[1];
        arr[5] = pGltf[2];
        attr.needsUpdate = true;
      }
    }
  }, [bindings, queryPoint, perturbedQueryPoint, nearestNode, noiseLevel, noiseOffsetGeo]);

  // Smooth node highlight scales/emissives and handle pointer-drag plane intersection
  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const lerpT = 1 - Math.exp(-16 * dt);

    if (isDraggingRef.current && rigRoot && bindings.queryObj) {
      raycaster.setFromCamera(pointer, camera);
      const qWorld = new THREE.Vector3();
      bindings.queryObj.getWorldPosition(qWorld);
      dragPlane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), qWorld);
      const hitWorld = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(dragPlane, hitWorld)) {
        rigRoot.worldToLocal(hitWorld);
        const mx = (hitWorld.x - LATTICE_ORIGIN_GLTF[0]) / LATTICE_STEP_M.x;
        const my = -(hitWorld.z - LATTICE_ORIGIN_GLTF[2]) / LATTICE_STEP_M.y;
        const clamped = clampQueryPointMath([mx, my, queryPoint[2]]);
        onQueryDragChange(clamped);
      }
    }

    for (const [id, entry] of bindings.nodes.entries()) {
      const isSelected = selectedNodes.includes(id);
      const isNearest = nearestNode.nodeId === id;
      const targetScale = isSelected ? 1.48 : isNearest ? 1.32 : 1.0;
      const nextScale = THREE.MathUtils.lerp(entry.obj.scale.x, targetScale, lerpT);
      entry.obj.scale.setScalar(nextScale);

      if (entry.mat) {
        const targetCol = isSelected
          ? NODE_SELECTED_COLOR
          : isNearest
            ? NODE_NEAREST_COLOR
            : NODE_BASE_COLOR;
        entry.mat.color.lerp(targetCol, lerpT);
        entry.mat.emissive.lerp(targetCol, lerpT);
        entry.mat.emissiveIntensity = THREE.MathUtils.lerp(
          entry.mat.emissiveIntensity,
          isSelected ? 4.8 : isNearest ? 4.2 : 2.2,
          lerpT
        );
      }
    }

    (['X', 'Y', 'Z'] as const).forEach((axis) => {
      const vecEntry = bindings.basisVectors[axis];
      if (!vecEntry.mat) return;
      const highlighted = highlightedBasisAxis === axis;
      vecEntry.mat.emissiveIntensity = THREE.MathUtils.lerp(
        vecEntry.mat.emissiveIntensity,
        highlighted ? 5.2 + 0.5 * Math.sin(clock.elapsedTime * 6) : 1.8,
        lerpT
      );
    });

    if (bindings.nearestRingMat) {
      bindings.nearestRingMat.emissiveIntensity = 3.2 + 0.6 * Math.sin(clock.elapsedTime * 4);
    }
  });

  const handleDragPointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    isDraggingRef.current = true;
    onOrbitLockChange(true);
  };

  return (
    <group>
      <lineSegments ref={dynamicLinesRef} geometry={dynamicEdgeGeo} visible={false} raycast={() => null}>
        <lineBasicMaterial color="#7038D4" transparent opacity={0.85} />
      </lineSegments>
      <primitive object={noiseLineObj} ref={noiseLineRef} />
      {bindings.queryObj ? (
        <mesh
          position={[
            mathToGltfPos(queryPoint)[0],
            mathToGltfPos(queryPoint)[1],
            mathToGltfPos(queryPoint)[2],
          ]}
          onPointerDown={handleDragPointerDown}
        >
          <sphereGeometry args={[0.0085, 10, 8]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      ) : null}
    </group>
  );
}
