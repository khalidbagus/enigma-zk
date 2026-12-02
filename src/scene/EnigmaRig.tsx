import { Text, useGLTF } from '@react-three/drei';
import { type ThreeEvent, useFrame } from '@react-three/fiber';
import {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import * as THREE from 'three';
import { isLetter, letterToIndex, type Letter } from '../enigma/engine';
import { useEnigmaStore } from '../store/useEnigmaStore';
import { ALL_LETTERS, PLUG_COLORS, validateMeshContract } from './meshContract';
import { PlugboardCables } from './PlugboardCables';
import { ProceduralEnigma } from './ProceduralEnigma';

const GLB_URL = '/models/enigma_machine.glb';
const DRACO_PATH = '/draco/';
const KEY_DEPRESS_METERS = 0.012;
const STEP_RADIANS = (Math.PI * 2) / 26;

useGLTF.preload(GLB_URL, DRACO_PATH);

interface GlbBoundaryProps {
  onError: () => void;
  children: ReactNode;
}

class GlbErrorBoundary extends Component<GlbBoundaryProps, { hasError: boolean }> {
  public state = { hasError: false };

  public static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  public componentDidCatch(): void {
    this.props.onError();
  }

  public render(): ReactNode {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function LoadedGlbMachine({ onLoaded }: { onLoaded: () => void }) {
  const gltf = useGLTF(GLB_URL, DRACO_PATH);
  const cloned = useMemo(() => gltf.scene.clone(true), [gltf.scene]);

  useEffect(() => {
    cloned.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow =
          mesh.name === 'Chassis_Wood' || mesh.name === 'Chassis_TopPlate';
        mesh.receiveShadow = true;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (m instanceof THREE.MeshStandardMaterial) {
            m.envMapIntensity = 1.35;
            if (m.name === 'cover_material' || m.bumpMap || m.normalMap) {
              m.bumpMap = null;
              m.normalMap = null;
            }
            if (m.name === 'cover_material') {
              m.color.set('#1e2024');
              m.roughness = 0.55;
              m.metalness = 0.25;
            } else if (!m.map) {
              const lum = 0.2126 * m.color.r + 0.7152 * m.color.g + 0.0722 * m.color.b;
              if (lum < 0.08) {
                m.color.setRGB(
                  Math.max(m.color.r, 0.09),
                  Math.max(m.color.g, 0.09),
                  Math.max(m.color.b, 0.1)
                );
              }
            }
            m.needsUpdate = true;
          }
        }
      }
    });
    onLoaded();
  }, [cloned, onLoaded]);

  return <primitive object={cloned} />;
}

interface RigBindings {
  rotors: [THREE.Object3D | null, THREE.Object3D | null, THREE.Object3D | null];
  rotorMats: [
    THREE.MeshStandardMaterial[],
    THREE.MeshStandardMaterial[],
    THREE.MeshStandardMaterial[],
  ];
  keys: Map<Letter, { obj: THREE.Object3D; baseY: number }>;
  lamps: Map<Letter, THREE.MeshStandardMaterial[]>;
  lampPositions: Map<Letter, THREE.Vector3>;
  sockets: Map<Letter, THREE.MeshStandardMaterial>;
}

const CONTRACT_TARGET_RE = /^(?:Key_[A-Z]|Rotor_[012]|Socket_[A-Z])$/;
const HOVER_KEY_DIP_METERS = 0.0018;
const UNLIT_LAMP_COLOR = new THREE.Color('#b8b2a6');
const LIT_LAMP_COLOR = new THREE.Color('#fff8dc');

function findNamedTarget(obj: THREE.Object3D | null): string | null {
  let curr: THREE.Object3D | null = obj;
  while (curr) {
    if (CONTRACT_TARGET_RE.test(curr.name)) {
      return curr.name;
    }
    curr = curr.parent;
  }
  return null;
}

export interface EnigmaRigProps {
  position?: [number, number, number];
  onReady?: () => void;
}

export function EnigmaRig({ position = [0, 0, 0], onReady }: EnigmaRigProps) {
  const machineGroupRef = useRef<THREE.Group>(null);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const lampLightRef = useRef<THREE.PointLight>(null);
  const hoveredTargetRef = useRef<string | null>(null);
  const hoveredSocketRef = useRef<Letter | null>(null);
  const [modelMode, setModelMode] = useState<'glb' | 'procedural'>('glb');
  const [machineRoot, setMachineRoot] = useState<THREE.Object3D | null>(null);
  const [hovered, setHovered] = useState(false);

  const livePositions = useEnigmaStore((s) => s.livePositions);
  const pressedKey = useEnigmaStore((s) => s.pressedKey);
  const activeLamp = useEnigmaStore((s) => s.activeLamp);
  const plugboard = useEnigmaStore((s) => s.keyConfig.plugboard);
  const pendingPlugSocket = useEnigmaStore((s) => s.pendingPlugSocket);
  const pressPhysicalKey = useEnigmaStore((s) => s.pressPhysicalKey);
  const stepKeyPosition = useEnigmaStore((s) => s.stepKeyPosition);
  const clickPlugSocket = useEnigmaStore((s) => s.clickPlugSocket);

  const socketColorMap = useMemo(() => {
    const map = new Map<Letter, string>();
    plugboard.forEach(([a, b], idx) => {
      const col = PLUG_COLORS[idx % PLUG_COLORS.length];
      map.set(a, col);
      map.set(b, col);
    });
    return map;
  }, [plugboard]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.body.style.cursor = hovered ? 'pointer' : 'auto';
    }
    return () => {
      if (typeof document !== 'undefined') {
        document.body.style.cursor = 'auto';
      }
    };
  }, [hovered]);

  const bindings = useMemo<RigBindings>(() => {
    const empty: RigBindings = {
      rotors: [null, null, null],
      rotorMats: [[], [], []],
      keys: new Map(),
      lamps: new Map(),
      lampPositions: new Map(),
      sockets: new Map(),
    };
    if (!machineRoot) return empty;

    validateMeshContract(machineRoot);
    machineRoot.updateWorldMatrix(true, true);

    const r0 = machineRoot.getObjectByName('Rotor_0') ?? null;
    const r1 = machineRoot.getObjectByName('Rotor_1') ?? null;
    const r2 = machineRoot.getObjectByName('Rotor_2') ?? null;
    const rotors: [THREE.Object3D | null, THREE.Object3D | null, THREE.Object3D | null] = [
      r0,
      r1,
      r2,
    ];
    const rotorMats: [
      THREE.MeshStandardMaterial[],
      THREE.MeshStandardMaterial[],
      THREE.MeshStandardMaterial[],
    ] = [[], [], []];

    rotors.forEach((rotorObj, slot) => {
      if (!rotorObj) return;
      rotorObj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          const clonedList = mats.map((m) => {
            if (m instanceof THREE.MeshStandardMaterial) {
              const c = m.clone();
              c.emissive = new THREE.Color('#f59e0b');
              c.emissiveIntensity = 0;
              rotorMats[slot].push(c);
              return c;
            }
            return m;
          });
          mesh.material = Array.isArray(mesh.material) ? clonedList : clonedList[0];
        }
      });
    });

    const keys = new Map<Letter, { obj: THREE.Object3D; baseY: number }>();
    const lamps = new Map<Letter, THREE.MeshStandardMaterial[]>();
    const lampPositions = new Map<Letter, THREE.Vector3>();
    const sockets = new Map<Letter, THREE.MeshStandardMaterial>();

    for (const letter of ALL_LETTERS) {
      const keyObj = machineRoot.getObjectByName(`Key_${letter}`);
      if (keyObj) {
        keys.set(letter, { obj: keyObj, baseY: keyObj.position.y });
      }

      const lampObj = machineRoot.getObjectByName(`Lamp_${letter}`);
      if (lampObj) {
        const box = new THREE.Box3().setFromObject(lampObj);
        const topPos = new THREE.Vector3(
          (box.min.x + box.max.x) * 0.5,
          box.max.y + 0.0012,
          (box.min.z + box.max.z) * 0.5
        );
        if (machineGroupRef.current) {
          machineGroupRef.current.worldToLocal(topPos);
        }
        lampPositions.set(letter, topPos);

        const texturedMats: THREE.MeshStandardMaterial[] = [];
        const fallbackMats: THREE.MeshStandardMaterial[] = [];
        lampObj.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            const clonedList = mats.map((mat) => {
              if (mat instanceof THREE.MeshStandardMaterial) {
                const clonedMat = mat.clone();
                clonedMat.color.copy(UNLIT_LAMP_COLOR);
                clonedMat.emissive = new THREE.Color('#ffd055');
                clonedMat.emissiveIntensity = 0;
                if (clonedMat.map) {
                  clonedMat.emissiveMap = clonedMat.map;
                  texturedMats.push(clonedMat);
                } else {
                  fallbackMats.push(clonedMat);
                }
                clonedMat.toneMapped = false;
                clonedMat.needsUpdate = true;
                return clonedMat;
              }
              return mat;
            });
            mesh.material = Array.isArray(mesh.material) ? clonedList : clonedList[0];
          }
        });
        const chosenMats = texturedMats.length > 0 ? texturedMats : fallbackMats;
        if (chosenMats.length > 0) {
          lamps.set(letter, chosenMats);
        }
      }

      const sockObj = machineRoot.getObjectByName(`Socket_${letter}`);
      if (sockObj) {
        let sockMat: THREE.MeshStandardMaterial | null = null;
        sockObj.traverse((child) => {
          if (!sockMat && (child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
            if (mat && mat instanceof THREE.MeshStandardMaterial) {
              const clonedMat = mat.clone();
              clonedMat.emissive = new THREE.Color('#f59e0b');
              clonedMat.emissiveIntensity = 0;
              clonedMat.toneMapped = false;
              mesh.material = clonedMat;
              sockMat = clonedMat;
            }
          }
        });
        if (sockMat) {
          sockets.set(letter, sockMat);
        }
      }
    }

    return { rotors, rotorMats, keys, lamps, lampPositions, sockets };
  }, [machineRoot]);

  const syncMachineRoot = useCallback(() => {
    if (machineGroupRef.current) {
      setMachineRoot(machineGroupRef.current);
    }
    onReadyRef.current?.();
  }, []);

  useEffect(() => {
    if (modelMode === 'procedural') {
      syncMachineRoot();
    }
  }, [modelMode, syncMachineRoot]);

  // Smoothly animate rotors, keys, incandescent Bloom lamps, and hover/socket cues
  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const rotorLerp = 1 - Math.exp(-16 * dt);
    const keyStrikeLerp = 1 - Math.exp(-35 * dt);
    const keyReturnLerp = 1 - Math.exp(-16 * dt);
    const lampIgniteLerp = 1 - Math.exp(-28 * dt);
    const lampDecayLerp = 1 - Math.exp(-9 * dt);
    const cueLerp = 1 - Math.exp(-14 * dt);
    const hoveredName = hoveredTargetRef.current;

    // 1. Rotors (local X-axis rotation + warm hover highlight)
    bindings.rotors.forEach((rotorObj, idx) => {
      if (!rotorObj) return;
      const targetAngle = -letterToIndex(livePositions[idx]) * STEP_RADIANS;
      let diff = targetAngle - rotorObj.rotation.x;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      rotorObj.rotation.x += diff * rotorLerp;

      const rotorHovered = hoveredName === `Rotor_${idx}`;
      const targetGlow = rotorHovered ? 0.35 : 0.0;
      for (const mat of bindings.rotorMats[idx]) {
        mat.emissiveIntensity = THREE.MathUtils.lerp(
          mat.emissiveIntensity,
          targetGlow,
          cueLerp
        );
      }
    });

    // 2. Keys (12mm press strike, 1.8mm hover pre-travel cue, spring return)
    bindings.keys.forEach(({ obj, baseY }, letter) => {
      const isPressed = pressedKey === letter;
      const isHovered = hoveredName === `Key_${letter}`;
      const targetY = isPressed
        ? baseY - KEY_DEPRESS_METERS
        : isHovered
          ? baseY - HOVER_KEY_DIP_METERS
          : baseY;
      obj.position.y = THREE.MathUtils.lerp(
        obj.position.y,
        targetY,
        isPressed ? keyStrikeLerp : keyReturnLerp
      );
    });

    // 3. Lamps (fast incandescent ignition -> 8.5 Bloom flare on letter face, warm thermal decay)
    bindings.lamps.forEach((mats, letter) => {
      const isLit = activeLamp === letter;
      const targetIntensity = isLit ? 8.5 : 0.0;
      const targetColor = isLit ? LIT_LAMP_COLOR : UNLIT_LAMP_COLOR;
      const t = isLit ? lampIgniteLerp : lampDecayLerp;
      for (const mat of mats) {
        mat.emissiveIntensity = THREE.MathUtils.lerp(
          mat.emissiveIntensity,
          targetIntensity,
          t
        );
        mat.color.lerp(targetColor, t);
      }
    });

    // Tight local point light directly over the lit lamp so bezel kisses amber without washing neighbors
    if (lampLightRef.current) {
      const activePos = activeLamp ? bindings.lampPositions.get(activeLamp) : undefined;
      if (activePos) {
        lampLightRef.current.position.set(activePos.x, activePos.y + 0.011, activePos.z);
      }
      const targetLightIntensity = activePos ? 0.42 : 0.0;
      lampLightRef.current.intensity = THREE.MathUtils.lerp(
        lampLightRef.current.intensity,
        targetLightIntensity,
        activePos ? lampIgniteLerp : lampDecayLerp
      );
    }

    // 4. Plugboard Sockets (pulsing pending beacon, paired color glow, or hover cue)
    bindings.sockets.forEach((mat, letter) => {
      const isPending = pendingPlugSocket === letter;
      const pairedColor = socketColorMap.get(letter);
      const isHovered = hoveredName === `Socket_${letter}`;

      if (isPending) {
        mat.emissive.set('#f59e0b');
        const pulse = 1.6 + Math.sin(clock.elapsedTime * 7) * 0.9;
        mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, pulse, cueLerp);
      } else if (pairedColor) {
        mat.emissive.set(pairedColor);
        mat.emissiveIntensity = THREE.MathUtils.lerp(
          mat.emissiveIntensity,
          isHovered ? 1.1 : 0.6,
          cueLerp
        );
      } else if (isHovered) {
        mat.emissive.set('#f59e0b');
        mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, 0.45, cueLerp);
      } else {
        mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, 0.0, cueLerp);
      }
    });
  });

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    const targetName = findNamedTarget(e.object);
    if (!targetName) return;

    e.stopPropagation();

    if (targetName.startsWith('Key_')) {
      const ch = targetName.slice(4);
      if (isLetter(ch)) {
        pressPhysicalKey(ch);
      }
      return;
    }

    if (targetName.startsWith('Rotor_')) {
      const slot = Number(targetName.slice(6));
      if (slot === 0 || slot === 1 || slot === 2) {
        stepKeyPosition(slot, e.shiftKey ? -1 : 1);
      }
      return;
    }

    if (targetName.startsWith('Socket_')) {
      const ch = targetName.slice(7);
      if (isLetter(ch)) {
        clickPlugSocket(ch);
      }
    }
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    const targetName = findNamedTarget(e.object);
    if (targetName) {
      e.stopPropagation();
      hoveredTargetRef.current = targetName;
      if (targetName.startsWith('Socket_')) {
        const ch = targetName.slice(7);
        hoveredSocketRef.current = isLetter(ch) ? ch : null;
      } else {
        hoveredSocketRef.current = null;
      }
      if (!hovered) setHovered(true);
    }
  };

  const handlePointerOut = () => {
    hoveredTargetRef.current = null;
    hoveredSocketRef.current = null;
    if (hovered) setHovered(false);
  };

  const showProcedural = modelMode === 'procedural';
  const activeLampPos = activeLamp ? bindings.lampPositions.get(activeLamp) : undefined;

  return (
    <group>
      <group
        ref={machineGroupRef}
        position={position}
        onPointerDown={handlePointerDown}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        <pointLight
          ref={lampLightRef}
          color="#ffaa33"
          intensity={0}
          distance={0.065}
          decay={2}
        />

        {activeLamp && activeLampPos ? (
          <group position={activeLampPos}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.0068, 24]} />
              <meshBasicMaterial
                color="#ffaa22"
                transparent
                opacity={0.38}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
            <Text
              position={[0, 0.0004, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.0095}
              fontWeight="bold"
              anchorX="center"
              anchorY="middle"
            >
              {activeLamp}
              <meshBasicMaterial color={[4.5, 3.2, 0.9]} toneMapped={false} />
            </Text>
          </group>
        ) : null}

        {modelMode === 'glb' ? (
          <GlbErrorBoundary onError={() => setModelMode('procedural')}>
            <Suspense
              fallback={
                <ProceduralEnigma
                  plugboard={plugboard}
                  pendingPlugSocket={pendingPlugSocket}
                />
              }
            >
              <LoadedGlbMachine onLoaded={syncMachineRoot} />
            </Suspense>
          </GlbErrorBoundary>
        ) : null}

        {showProcedural ? (
          <ProceduralEnigma
            plugboard={plugboard}
            pendingPlugSocket={pendingPlugSocket}
          />
        ) : null}
      </group>

      <PlugboardCables
        machineRoot={machineRoot}
        plugboard={plugboard}
        pendingPlugSocket={pendingPlugSocket}
        hoveredSocketRef={hoveredSocketRef}
      />
    </group>
  );
}
