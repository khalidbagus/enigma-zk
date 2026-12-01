import { useFrame, useThree } from '@react-three/fiber';
import { type RefObject, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { Letter } from '../enigma/engine';
import { ALL_LETTERS, PLUG_COLORS } from './meshContract';

const SEGMENTS = 18;
const RADIAL = 8;
const CABLE_RADIUS = 0.0028;
const MIN_CABLE_SEP = CABLE_RADIUS * 2.35;
const GRAVITY = -2.6;
const DAMPING = 0.78;
const BEND_STIFFNESS = 0.08;
const CONSTRAINT_ITERS = 14;
const FIXED_SUB_DT = 1 / 120;
const SLEEP_EPSILON = 1e-5;

interface PanelBounds {
  panelFrontZ: number;
  panelCenterX: number;
  panelTopY: number;
  flapFloorY: number;
  socketPositions: Map<Letter, THREE.Vector3>;
}

interface VerletRopeState {
  pos: THREE.Vector3[];
  prev: THREE.Vector3[];
  restLen: number;
  geometry: THREE.BufferGeometry;
}

interface ActiveSimRope {
  rope: VerletRopeState;
  start: THREE.Vector3;
  end: THREE.Vector3;
}

function createTubeGeometry(): THREE.BufferGeometry {
  const vertexCount = SEGMENTS * RADIAL;
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const indices: number[] = [];

  for (let i = 0; i < SEGMENTS - 1; i++) {
    for (let r = 0; r < RADIAL; r++) {
      const nextR = (r + 1) % RADIAL;
      const a = i * RADIAL + r;
      const b = (i + 1) * RADIAL + r;
      const c = (i + 1) * RADIAL + nextR;
      const d = i * RADIAL + nextR;
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

const _tan = new THREE.Vector3();
const _norm = new THREE.Vector3();
const _binorm = new THREE.Vector3();
const _refUp = new THREE.Vector3();
const _v = new THREE.Vector3();
const _d1 = new THREE.Vector3();
const _d2 = new THREE.Vector3();
const _r = new THREE.Vector3();
const _cA = new THREE.Vector3();
const _cB = new THREE.Vector3();
const _sep = new THREE.Vector3();

function computeBalancedRestLen(chord: number): number {
  const totalLen = Math.max(0.036, chord * 1.05 + 0.008);
  return totalLen / (SEGMENTS - 1);
}

function updateTubeGeometry(rope: VerletRopeState): void {
  const posAttr = rope.geometry.getAttribute('position') as THREE.BufferAttribute;
  const normAttr = rope.geometry.getAttribute('normal') as THREE.BufferAttribute;
  const posArr = posAttr.array as Float32Array;
  const normArr = normAttr.array as Float32Array;

  for (let i = 0; i < SEGMENTS; i++) {
    const pPrev = rope.pos[Math.max(0, i - 1)];
    const pNext = rope.pos[Math.min(SEGMENTS - 1, i + 1)];
    _tan.subVectors(pNext, pPrev);
    if (_tan.lengthSq() < 1e-10) {
      _tan.set(0, -1, 0);
    } else {
      _tan.normalize();
    }

    _refUp.set(0, 0, 1);
    if (Math.abs(_tan.dot(_refUp)) > 0.9) {
      _refUp.set(0, 1, 0);
    }
    _binorm.crossVectors(_tan, _refUp).normalize();
    _norm.crossVectors(_binorm, _tan).normalize();

    const p = rope.pos[i];
    for (let r = 0; r < RADIAL; r++) {
      const angle = (r / RADIAL) * Math.PI * 2;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);

      const nx = _norm.x * cos + _binorm.x * sin;
      const ny = _norm.y * cos + _binorm.y * sin;
      const nz = _norm.z * cos + _binorm.z * sin;

      const idx = (i * RADIAL + r) * 3;
      normArr[idx] = nx;
      normArr[idx + 1] = ny;
      normArr[idx + 2] = nz;

      posArr[idx] = p.x + nx * CABLE_RADIUS;
      posArr[idx + 1] = p.y + ny * CABLE_RADIUS;
      posArr[idx + 2] = p.z + nz * CABLE_RADIUS;
    }
  }

  posAttr.needsUpdate = true;
  normAttr.needsUpdate = true;
}

function createVerletRope(
  start: THREE.Vector3,
  end: THREE.Vector3,
  layerIdx: number
): VerletRopeState {
  const pos: THREE.Vector3[] = [];
  const prev: THREE.Vector3[] = [];
  const chord = start.distanceTo(end);
  const restLen = computeBalancedRestLen(chord);

  for (let i = 0; i < SEGMENTS; i++) {
    const t = i / (SEGMENTS - 1);
    const p = new THREE.Vector3().lerpVectors(start, end, t);
    const arc = Math.sin(t * Math.PI);
    p.z += arc * (0.022 + layerIdx * 0.004);
    p.y += arc * 0.006;
    pos.push(p.clone());
    prev.push(p.clone());
  }

  const state: VerletRopeState = {
    pos,
    prev,
    restLen,
    geometry: createTubeGeometry(),
  };
  updateTubeGeometry(state);
  return state;
}

/**
 * Computes closest parameters (s, t) in [0, 1] between segment (p1, p2) and (q1, q2),
 * storing closest points in _cA and _cB with zero heap allocations.
 */
function closestSegmentPair(
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  q1: THREE.Vector3,
  q2: THREE.Vector3
): [number, number] {
  _d1.subVectors(p2, p1);
  _d2.subVectors(q2, q1);
  _r.subVectors(p1, q1);

  const a = _d1.lengthSq();
  const e = _d2.lengthSq();
  const f = _d2.dot(_r);

  let s = 0;
  let t = 0;

  if (a <= 1e-9 && e <= 1e-9) {
    _cA.copy(p1);
    _cB.copy(q1);
    return [0, 0];
  }

  if (a <= 1e-9) {
    t = THREE.MathUtils.clamp(f / e, 0, 1);
  } else {
    const c = _d1.dot(_r);
    if (e <= 1e-9) {
      s = THREE.MathUtils.clamp(-c / a, 0, 1);
    } else {
      const b = _d1.dot(_d2);
      const denom = a * e - b * b;
      s = denom !== 0 ? THREE.MathUtils.clamp((b * f - c * e) / denom, 0, 1) : 0;
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = THREE.MathUtils.clamp(-c / a, 0, 1);
      } else if (t > 1) {
        t = 1;
        s = THREE.MathUtils.clamp((b - c) / a, 0, 1);
      }
    }
  }

  _cA.copy(p1).addScaledVector(_d1, s);
  _cB.copy(q1).addScaledVector(_d2, t);
  return [s, t];
}

function separateCablePair(
  ropeA: VerletRopeState,
  ropeB: VerletRopeState,
  bounds: PanelBounds
): void {
  const minSepSq = MIN_CABLE_SEP * MIN_CABLE_SEP;

  for (let i = 1; i < SEGMENTS - 2; i++) {
    const a1 = ropeA.pos[i];
    const a2 = ropeA.pos[i + 1];

    for (let j = 1; j < SEGMENTS - 2; j++) {
      const b1 = ropeB.pos[j];
      const b2 = ropeB.pos[j + 1];

      const [s, t] = closestSegmentPair(a1, a2, b1, b2);
      _sep.subVectors(_cB, _cA);
      const distSq = _sep.lengthSq();
      if (distSq >= minSepSq) continue;

      const dist = Math.sqrt(distSq);
      if (dist > 1e-6) {
        _sep.divideScalar(dist);
      } else {
        _sep.set(0, 1, 0.5).normalize();
      }

      // Layering bias so newer cable B rests on top (+Y) on the flap or in front (+Z) mid-air
      const avgY = (_cA.y + _cB.y) * 0.5;
      if (avgY < bounds.flapFloorY + 0.015) {
        _sep.y = Math.max(_sep.y, 0.55);
      } else {
        _sep.z = Math.max(_sep.z, 0.45);
      }
      _sep.normalize();

      const pen = (MIN_CABLE_SEP - dist) * 0.45;
      const pushA = -pen * 0.25;
      const pushB = pen * 0.75;

      if (i > 0) a1.addScaledVector(_sep, pushA * (1 - s));
      if (i + 1 < SEGMENTS - 1) a2.addScaledVector(_sep, pushA * s);
      if (j > 0) b1.addScaledVector(_sep, pushB * (1 - t));
      if (j + 1 < SEGMENTS - 1) b2.addScaledVector(_sep, pushB * t);
    }
  }
}

function stepAllRopes(ropes: ActiveSimRope[], bounds: PanelBounds): void {
  if (ropes.length === 0) return;

  const substeps = 2;
  const gravStep = GRAVITY * FIXED_SUB_DT * FIXED_SUB_DT;

  for (let s = 0; s < substeps; s++) {
    // 1. Fixed-timestep Verlet integration with micro-velocity sleep threshold
    for (const { rope } of ropes) {
      for (let i = 1; i < SEGMENTS - 1; i++) {
        const curr = rope.pos[i];
        const old = rope.prev[i];
        let vx = (curr.x - old.x) * DAMPING;
        let vy = (curr.y - old.y) * DAMPING;
        let vz = (curr.z - old.z) * DAMPING;

        if (Math.abs(vx) < SLEEP_EPSILON) vx = 0;
        if (Math.abs(vy) < SLEEP_EPSILON) vy = 0;
        if (Math.abs(vz) < SLEEP_EPSILON) vz = 0;

        old.copy(curr);
        curr.x += vx;
        curr.y += vy + gravStep;
        curr.z += vz;
      }
    }

    // 2. Iterative constraint + bending + cable-to-cable + surface collision solver
    for (let iter = 0; iter < CONSTRAINT_ITERS; iter++) {
      for (let rIdx = 0; rIdx < ropes.length; rIdx++) {
        const { rope, start, end } = ropes[rIdx];
        rope.pos[0].copy(start);
        rope.pos[SEGMENTS - 1].copy(end);

        // Clean horizontal exit out of plug boots
        rope.pos[1].z = Math.max(rope.pos[1].z, start.z + 0.011);
        rope.pos[SEGMENTS - 2].z = Math.max(rope.pos[SEGMENTS - 2].z, end.z + 0.011);

        // Stretch constraints
        for (let i = 0; i < SEGMENTS - 1; i++) {
          const p1 = rope.pos[i];
          const p2 = rope.pos[i + 1];
          _v.subVectors(p2, p1);
          const dist = _v.length();
          if (dist > 1e-6) {
            const diff = (dist - rope.restLen) / dist;
            if (i === 0) {
              p2.addScaledVector(_v, -diff);
            } else if (i + 1 === SEGMENTS - 1) {
              p1.addScaledVector(_v, diff);
            } else {
              p1.addScaledVector(_v, diff * 0.5);
              p2.addScaledVector(_v, -diff * 0.5);
            }
          }
        }

        // Soft bending stiffness to prevent sharp kinks on the flap
        const bendTarget = rope.restLen * 1.94;
        for (let i = 0; i < SEGMENTS - 2; i++) {
          const p1 = rope.pos[i];
          const p2 = rope.pos[i + 2];
          _v.subVectors(p2, p1);
          const dist = _v.length();
          if (dist > 1e-6 && dist < bendTarget) {
            const diff = ((dist - bendTarget) / dist) * BEND_STIFFNESS;
            if (i === 0) {
              p2.addScaledVector(_v, -diff);
            } else if (i + 2 === SEGMENTS - 1) {
              p1.addScaledVector(_v, diff);
            } else {
              p1.addScaledVector(_v, diff * 0.5);
              p2.addScaledVector(_v, -diff * 0.5);
            }
          }
        }
      }

      // Pairwise cable-to-cable non-intersection & stacking
      for (let a = 0; a < ropes.length; a++) {
        for (let b = a + 1; b < ropes.length; b++) {
          separateCablePair(ropes[a].rope, ropes[b].rope, bounds);
        }
      }

      // Hard collisions against wooden front flap and socket housings
      for (let rIdx = 0; rIdx < ropes.length; rIdx++) {
        const { rope, start, end } = ropes[rIdx];
        const minInteriorZ = bounds.panelFrontZ + 0.011 + rIdx * 0.001;

        for (let i = 1; i < SEGMENTS - 1; i++) {
          const n = rope.pos[i];
          if (n.y < bounds.flapFloorY + CABLE_RADIUS) {
            n.y = bounds.flapFloorY + CABLE_RADIUS;
          }
          if (i >= 2 && i <= SEGMENTS - 3 && n.z < minInteriorZ) {
            n.z = minInteriorZ;
          }
        }

        rope.pos[0].copy(start);
        rope.pos[SEGMENTS - 1].copy(end);
      }
    }
  }

  for (const { rope } of ropes) {
    updateTubeGeometry(rope);
  }
}

interface PairedCableEntry {
  key: string;
  color: string;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  rope: VerletRopeState;
}

interface PlugboardCablesProps {
  machineRoot: THREE.Object3D | null;
  plugboard: [Letter, Letter][];
  pendingPlugSocket: Letter | null;
  hoveredSocketRef: RefObject<Letter | null>;
}

export function PlugboardCables({
  machineRoot,
  plugboard,
  pendingPlugSocket,
  hoveredSocketRef,
}: PlugboardCablesProps) {
  const { camera, pointer } = useThree();
  const ropesMapRef = useRef<Map<string, VerletRopeState>>(new Map());
  const previewRopeRef = useRef<VerletRopeState | null>(null);
  const previewMeshRef = useRef<THREE.Mesh>(null);
  const previewBootRef = useRef<THREE.Group>(null);
  const previewTipPosRef = useRef(new THREE.Vector3());

  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const dragPlane = useMemo(() => new THREE.Plane(), []);
  const hitVec = useMemo(() => new THREE.Vector3(), []);
  const targetTipVec = useMemo(() => new THREE.Vector3(), []);

  const bounds = useMemo<PanelBounds | null>(() => {
    if (!machineRoot) return null;
    machineRoot.updateWorldMatrix(true, true);

    const socketPositions = new Map<Letter, THREE.Vector3>();
    let sumX = 0;
    let minY = Infinity;
    let maxY = -Infinity;
    let maxZ = -Infinity;

    for (const letter of ALL_LETTERS) {
      const sock = machineRoot.getObjectByName(`Socket_${letter}`);
      if (!sock) continue;
      const p = new THREE.Vector3();
      sock.getWorldPosition(p);
      socketPositions.set(letter, p);
      sumX += p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
      if (p.z > maxZ) maxZ = p.z;
    }

    if (socketPositions.size === 0) return null;

    return {
      panelFrontZ: maxZ,
      panelCenterX: sumX / socketPositions.size,
      panelTopY: maxY,
      flapFloorY: minY - 0.02,
      socketPositions,
    };
  }, [machineRoot]);

  const pairedCables = useMemo<PairedCableEntry[]>(() => {
    if (!bounds) return [];

    const activeKeys = new Set<string>();
    const entries: PairedCableEntry[] = [];

    plugboard.forEach(([a, b], idx) => {
      const pA = bounds.socketPositions.get(a);
      const pB = bounds.socketPositions.get(b);
      if (!pA || !pB) return;

      const key = `${a}-${b}`;
      activeKeys.add(key);

      let rope = ropesMapRef.current.get(key);
      if (!rope) {
        rope = createVerletRope(pA, pB, idx);
        ropesMapRef.current.set(key, rope);
      }

      entries.push({
        key,
        color: PLUG_COLORS[idx % PLUG_COLORS.length],
        startPos: pA,
        endPos: pB,
        rope,
      });
    });

    for (const [key, rope] of ropesMapRef.current.entries()) {
      if (!activeKeys.has(key)) {
        rope.geometry.dispose();
        ropesMapRef.current.delete(key);
      }
    }

    return entries;
  }, [bounds, plugboard]);

  const pairedSet = useMemo(() => {
    const s = new Set<Letter>();
    for (const [a, b] of plugboard) {
      s.add(a);
      s.add(b);
    }
    return s;
  }, [plugboard]);

  const previewAnchor = useMemo(() => {
    if (!bounds || !pendingPlugSocket) return null;
    return bounds.socketPositions.get(pendingPlugSocket) ?? null;
  }, [bounds, pendingPlugSocket]);

  const previewColor = PLUG_COLORS[plugboard.length % PLUG_COLORS.length];

  useEffect(() => {
    if (!previewAnchor || !bounds) {
      if (previewRopeRef.current) {
        previewRopeRef.current.geometry.dispose();
        previewRopeRef.current = null;
      }
      return;
    }

    const initialTip = previewAnchor
      .clone()
      .add(new THREE.Vector3(0, -0.026, 0.026));
    initialTip.y = Math.max(initialTip.y, bounds.flapFloorY + 0.01);
    previewTipPosRef.current.copy(initialTip);

    if (previewRopeRef.current) {
      previewRopeRef.current.geometry.dispose();
    }
    previewRopeRef.current = createVerletRope(
      previewAnchor,
      initialTip,
      plugboard.length
    );

    if (previewMeshRef.current) {
      previewMeshRef.current.geometry = previewRopeRef.current.geometry;
    }
  }, [previewAnchor, bounds, plugboard.length]);

  useFrame((_, delta) => {
    if (!bounds) return;
    const dt = Math.min(delta, 0.033);

    const simRopes: ActiveSimRope[] = pairedCables.map((c) => ({
      rope: c.rope,
      start: c.startPos,
      end: c.endPos,
    }));

    const previewRope = previewRopeRef.current;
    if (previewAnchor && previewRope) {
      const hoveredSock = hoveredSocketRef.current;
      const validHoveredTarget =
        hoveredSock &&
        hoveredSock !== pendingPlugSocket &&
        !pairedSet.has(hoveredSock)
          ? bounds.socketPositions.get(hoveredSock)
          : undefined;

      if (validHoveredTarget) {
        targetTipVec.copy(validHoveredTarget);
        targetTipVec.z += 0.013;
      } else {
        dragPlane.set(
          new THREE.Vector3(0, 0, 1),
          -(bounds.panelFrontZ + 0.032)
        );
        raycaster.setFromCamera(pointer, camera);
        const hit = raycaster.ray.intersectPlane(dragPlane, hitVec);

        const withinBounds =
          hit !== null &&
          Math.abs(hit.x - bounds.panelCenterX) <= 0.24 &&
          hit.y >= bounds.flapFloorY - 0.12 &&
          hit.y <= bounds.panelTopY + 0.12;

        if (withinBounds && hit) {
          targetTipVec.set(
            THREE.MathUtils.clamp(
              hit.x,
              bounds.panelCenterX - 0.145,
              bounds.panelCenterX + 0.145
            ),
            THREE.MathUtils.clamp(
              hit.y,
              bounds.flapFloorY + 0.008,
              bounds.panelTopY + 0.025
            ),
            bounds.panelFrontZ + 0.032
          );

          _v.subVectors(targetTipVec, previewAnchor);
          if (_v.length() > 0.24) {
            _v.setLength(0.24);
            targetTipVec.copy(previewAnchor).add(_v);
            targetTipVec.y = Math.max(targetTipVec.y, bounds.flapFloorY + 0.008);
            targetTipVec.z = Math.max(targetTipVec.z, bounds.panelFrontZ + 0.018);
          }
        } else {
          targetTipVec.set(
            previewAnchor.x,
            Math.max(previewAnchor.y - 0.036, bounds.flapFloorY + 0.01),
            bounds.panelFrontZ + 0.028
          );
        }
      }

      const followAlpha = 1 - Math.exp(-18 * dt);
      previewTipPosRef.current.lerp(targetTipVec, followAlpha);

      const dynamicChord = previewAnchor.distanceTo(previewTipPosRef.current);
      previewRope.restLen = computeBalancedRestLen(dynamicChord);

      if (previewBootRef.current) {
        previewBootRef.current.position.copy(previewTipPosRef.current);
      }

      simRopes.push({
        rope: previewRope,
        start: previewAnchor,
        end: previewTipPosRef.current,
      });
    }

    stepAllRopes(simRopes, bounds);
  });

  useEffect(() => {
    const ropes = ropesMapRef.current;
    return () => {
      for (const rope of ropes.values()) {
        rope.geometry.dispose();
      }
      ropes.clear();
      if (previewRopeRef.current) {
        previewRopeRef.current.geometry.dispose();
        previewRopeRef.current = null;
      }
    };
  }, []);

  return (
    <group name="PlugboardCables">
      {pairedCables.map((cable) => (
        <group key={cable.key}>
          <mesh geometry={cable.rope.geometry} frustumCulled={false}>
            <meshStandardMaterial
              color={cable.color}
              roughness={0.55}
              metalness={0.12}
            />
          </mesh>
          <mesh position={cable.startPos} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.0044, 0.0044, 0.014, 14]} />
            <meshStandardMaterial color="#18181b" roughness={0.4} metalness={0.3} />
          </mesh>
          <mesh position={cable.endPos} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.0044, 0.0044, 0.014, 14]} />
            <meshStandardMaterial color="#18181b" roughness={0.4} metalness={0.3} />
          </mesh>
        </group>
      ))}

      {previewAnchor ? (
        <group>
          <mesh ref={previewMeshRef} frustumCulled={false}>
            <meshStandardMaterial
              color={previewColor}
              roughness={0.5}
              metalness={0.12}
              emissive={previewColor}
              emissiveIntensity={0.2}
            />
          </mesh>
          <mesh position={previewAnchor} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.0044, 0.0044, 0.014, 14]} />
            <meshStandardMaterial color="#18181b" roughness={0.4} metalness={0.3} />
          </mesh>
          <group ref={previewBootRef} position={previewAnchor}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.0044, 0.0044, 0.014, 14]} />
              <meshStandardMaterial color="#18181b" roughness={0.4} metalness={0.3} />
            </mesh>
            <mesh position={[0, 0, -0.009]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.0018, 0.0018, 0.008, 10]} />
              <meshStandardMaterial color="#d4af37" roughness={0.25} metalness={0.9} />
            </mesh>
          </group>
        </group>
      ) : null}
    </group>
  );
}
