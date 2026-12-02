import { Text, useGLTF } from '@react-three/drei';
import { type ThreeEvent, useFrame } from '@react-three/fiber';
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { isLetter, letterToIndex, type Letter } from '../enigma/engine';
import { useEnigmaIIStore } from '../store/useEnigmaIIStore';
import { useEnigmaStore } from '../store/useEnigmaStore';
import {
  II_AES_ROUND_NAMES,
  II_GCM_CELL_NAMES,
  resolveEnigmaIITarget,
  validateEnigmaIIMeshContract,
  type EnigmaIITarget,
} from './enigmaIIMeshContract';
import { ALL_LETTERS, PLUG_COLORS } from './meshContract';
import { PlugboardCables } from './PlugboardCables';

const ENIGMA_II_GLB_URL = '/models/enigma_ii.glb';
const DRACO_PATH = '/draco/';
const KEY_DEPRESS_METERS = 0.012;
const HOVER_KEY_DIP_METERS = 0.0018;
const STEP_RADIANS = (Math.PI * 2) / 26;

const UNLIT_LAMP_COLOR = new THREE.Color('#b8b2a6');
const LIT_LAMP_COLOR = new THREE.Color('#fff4d0');
const GOLD_ACTIVE = new THREE.Color('#ffc857');
const GOLD_IDLE = new THREE.Color('#d6a344');
const GHASH_SUCCESS_COLOR = new THREE.Color('#34d399');
const GHASH_FAIL_COLOR = new THREE.Color('#ef4444');

useGLTF.preload(ENIGMA_II_GLB_URL, DRACO_PATH);

function LoadedEnigmaIIGlb({ onLoaded }: { onLoaded: () => void }) {
  const gltf = useGLTF(ENIGMA_II_GLB_URL, DRACO_PATH);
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
            } else if (!m.map && !m.name.startsWith('II_Mat_')) {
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

interface EnigmaIIBindings {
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
  aesRounds: { obj: THREE.Object3D; baseY: number; mat: THREE.MeshStandardMaterial | null }[];
  gcmCells: { mat: THREE.MeshStandardMaterial | null }[];
  gcmAuthLedMat: THREE.MeshStandardMaterial | null;
  cartridgeParts: { obj: THREE.Object3D; insertY: number; ejectY: number }[];
  cartridgeLedMat: THREE.MeshStandardMaterial | null;
  ciphertextMat: THREE.MeshStandardMaterial | null;
  authTagMat: THREE.MeshStandardMaterial | null;
}

function clonePrimaryStandardMaterial(
  root: THREE.Object3D | undefined,
  emissiveHex?: string
): THREE.MeshStandardMaterial | null {
  if (!root) return null;
  let found: THREE.MeshStandardMaterial | null = null;
  root.traverse((child) => {
    if (!found && (child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      if (mat instanceof THREE.MeshStandardMaterial) {
        const c = mat.clone();
        if (emissiveHex) {
          c.emissive = new THREE.Color(emissiveHex);
        }
        c.toneMapped = false;
        c.needsUpdate = true;
        mesh.material = c;
        found = c;
      }
    }
  });
  return found;
}

function drawCiphertextCanvas(
  ctx: CanvasRenderingContext2D,
  ciphertextHex: string,
  authStatus: string,
  currentRound: number
) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.fillStyle = '#0c0d10';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#d6a344';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  ctx.fillStyle = '#d6a344';
  ctx.font = 'bold 20px monospace';
  ctx.textBaseline = 'top';
  ctx.fillText(`AES-256-GCM  R:${String(currentRound).padStart(2, '0')}/14  [${authStatus}]`, 18, 16);

  ctx.fillStyle = '#ffc857';
  ctx.font = 'bold 26px monospace';
  const preview = ciphertextHex
    ? ciphertextHex.slice(0, 28).toUpperCase().replace(/(.{4})/g, '$1 ').trim()
    : 'STANDBY -- NO PAYLOAD';
  ctx.fillText(preview, 18, 64);
}

function drawAuthTagCanvas(
  ctx: CanvasRenderingContext2D,
  authTagHex: string,
  authStatus: string
) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.fillStyle = '#0c0d10';
  ctx.fillRect(0, 0, w, h);

  const borderCol =
    authStatus === 'VERIFIED'
      ? '#34d399'
      : authStatus === 'REJECTED'
        ? '#ef4444'
        : '#d6a344';
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  ctx.fillStyle = '#d6a344';
  ctx.font = 'bold 18px monospace';
  ctx.textBaseline = 'top';
  ctx.fillText('GCM 128-BIT TAG', 14, 14);

  ctx.fillStyle = borderCol;
  ctx.font = 'bold 24px monospace';
  const statusLabel =
    authStatus === 'VERIFIED'
      ? 'VERIFIED OK'
      : authStatus === 'REJECTED'
        ? 'AUTH REJECTED'
        : authTagHex
          ? authTagHex.slice(0, 14).toUpperCase()
          : 'IDLE';
  ctx.fillText(statusLabel, 14, 62);
}

export interface EnigmaIIRigProps {
  position?: [number, number, number];
  onReady?: () => void;
}

export function EnigmaIIRig({ position = [0.21, 0, 0], onReady }: EnigmaIIRigProps) {
  const machineGroupRef = useRef<THREE.Group>(null);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const lampLightRef = useRef<PointLightType>(null);
  const hoveredTargetRef = useRef<EnigmaIITarget | null>(null);
  const hoveredSocketRef = useRef<Letter | null>(null);
  const [machineRoot, setMachineRoot] = useState<THREE.Object3D | null>(null);
  const [hovered, setHovered] = useState(false);

  const setActiveMachine = useEnigmaStore((s) => s.setActiveMachine);
  const rotorPositions = useEnigmaIIStore((s) => s.rotorPositions);
  const pressedKey = useEnigmaIIStore((s) => s.pressedKey);
  const activeLamp = useEnigmaIIStore((s) => s.activeLamp);
  const plugboard = useEnigmaIIStore((s) => s.plugboard);
  const pendingPlugSocket = useEnigmaIIStore((s) => s.pendingPlugSocket);
  const currentRound = useEnigmaIIStore((s) => s.currentRound);
  const highlightedRound = useEnigmaIIStore((s) => s.highlightedRound);
  const aesPhase = useEnigmaIIStore((s) => s.aesPhase);
  const ghashState = useEnigmaIIStore((s) => s.ghashState);
  const ghashActiveCells = useEnigmaIIStore((s) => s.ghashActiveCells);
  const keyInserted = useEnigmaIIStore((s) => s.keyInserted);
  const ciphertextHex = useEnigmaIIStore((s) => s.ciphertextHex);
  const authTagHex = useEnigmaIIStore((s) => s.authTagHex);
  const authStatus = useEnigmaIIStore((s) => s.authStatus);

  const pressPhysicalKey = useEnigmaIIStore((s) => s.pressPhysicalKey);
  const stepRotor = useEnigmaIIStore((s) => s.stepRotor);
  const clickPlugSocket = useEnigmaIIStore((s) => s.clickPlugSocket);
  const aesRoundHighlight = useEnigmaIIStore((s) => s.aesRoundHighlight);
  const ghashActivate = useEnigmaIIStore((s) => s.ghashActivate);
  const insertKeyCartridge = useEnigmaIIStore((s) => s.insertKeyCartridge);
  const ejectKeyCartridge = useEnigmaIIStore((s) => s.ejectKeyCartridge);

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

  const bindings = useMemo<EnigmaIIBindings>(() => {
    const empty: EnigmaIIBindings = {
      rotors: [null, null, null],
      rotorMats: [[], [], []],
      keys: new Map(),
      lamps: new Map(),
      lampPositions: new Map(),
      sockets: new Map(),
      aesRounds: [],
      gcmCells: [],
      gcmAuthLedMat: null,
      cartridgeParts: [],
      cartridgeLedMat: null,
      ciphertextMat: null,
      authTagMat: null,
    };
    if (!machineRoot) return empty;

    validateEnigmaIIMeshContract(machineRoot);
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
              c.emissive = new THREE.Color('#ffc857');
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
                clonedMat.emissive = new THREE.Color('#ffc857');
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
        const chosen = texturedMats.length > 0 ? texturedMats : fallbackMats;
        if (chosen.length > 0) lamps.set(letter, chosen);
      }

      const sockObj = machineRoot.getObjectByName(`Socket_${letter}`);
      const sockMat = clonePrimaryStandardMaterial(sockObj, '#ffc857');
      if (sockMat) {
        sockMat.emissiveIntensity = 0;
        sockets.set(letter, sockMat);
      }
    }

    const aesRounds = II_AES_ROUND_NAMES.map((name) => {
      const obj = machineRoot.getObjectByName(name);
      if (!obj) {
        return { obj: new THREE.Object3D(), baseY: 0, mat: null };
      }
      const mat = clonePrimaryStandardMaterial(obj, '#ffc857');
      return { obj, baseY: obj.position.y, mat };
    });

    const gcmCells = II_GCM_CELL_NAMES.map((name) => {
      const obj = machineRoot.getObjectByName(name);
      return { mat: clonePrimaryStandardMaterial(obj, '#ffc857') };
    });

    const gcmAuthLedMat = clonePrimaryStandardMaterial(
      machineRoot.getObjectByName('II_GCM_AUTH_LED'),
      '#ffc857'
    );
    const cartridgeLedMat = clonePrimaryStandardMaterial(
      machineRoot.getObjectByName('II_KEY_CARTRIDGE_LED'),
      '#ffc857'
    );

    const insertAnchor = machineRoot.getObjectByName('II_KEY_INSERT_ANCHOR');
    const ejectAnchor = machineRoot.getObjectByName('II_KEY_EJECT_ANCHOR');
    const ejectDeltaY =
      insertAnchor && ejectAnchor
        ? ejectAnchor.position.y - insertAnchor.position.y
        : 0.0222;

    const cartridgeParts: { obj: THREE.Object3D; insertY: number; ejectY: number }[] = [];
    for (const partName of ['II_KEY_CARTRIDGE', 'II_KEY_CARTRIDGE_RING']) {
      const part = machineRoot.getObjectByName(partName);
      if (part) {
        cartridgeParts.push({
          obj: part,
          insertY: part.position.y,
          ejectY: part.position.y + ejectDeltaY,
        });
      }
    }

    const ciphertextMat = clonePrimaryStandardMaterial(
      machineRoot.getObjectByName('II_CIPHERTEXT_DISPLAY')
    );
    const authTagMat = clonePrimaryStandardMaterial(
      machineRoot.getObjectByName('II_AUTH_TAG_DISPLAY')
    );

    return {
      rotors,
      rotorMats,
      keys,
      lamps,
      lampPositions,
      sockets,
      aesRounds,
      gcmCells,
      gcmAuthLedMat,
      cartridgeParts,
      cartridgeLedMat,
      ciphertextMat,
      authTagMat,
    };
  }, [machineRoot]);

  // Live CanvasTexture updates for II_CIPHERTEXT_DISPLAY and II_AUTH_TAG_DISPLAY
  const displayTexturesRef = useRef<{
    ctCanvas: HTMLCanvasElement;
    ctTex: THREE.CanvasTexture;
    tagCanvas: HTMLCanvasElement;
    tagTex: THREE.CanvasTexture;
  } | null>(null);

  useEffect(() => {
    if (!bindings.ciphertextMat || !bindings.authTagMat || typeof document === 'undefined') {
      return;
    }

    if (!displayTexturesRef.current) {
      const ctCanvas = document.createElement('canvas');
      ctCanvas.width = 512;
      ctCanvas.height = 128;
      const ctTex = new THREE.CanvasTexture(ctCanvas);
      ctTex.colorSpace = THREE.SRGBColorSpace;

      const tagCanvas = document.createElement('canvas');
      tagCanvas.width = 256;
      tagCanvas.height = 128;
      const tagTex = new THREE.CanvasTexture(tagCanvas);
      tagTex.colorSpace = THREE.SRGBColorSpace;

      displayTexturesRef.current = { ctCanvas, ctTex, tagCanvas, tagTex };
    }

    const { ctCanvas, ctTex, tagCanvas, tagTex } = displayTexturesRef.current;
    const ctCtx = ctCanvas.getContext('2d');
    const tagCtx = tagCanvas.getContext('2d');
    if (ctCtx) {
      drawCiphertextCanvas(ctCtx, ciphertextHex, authStatus, currentRound);
      ctTex.needsUpdate = true;
      bindings.ciphertextMat.map = ctTex;
      bindings.ciphertextMat.emissiveMap = ctTex;
      bindings.ciphertextMat.emissive.set('#ffffff');
      bindings.ciphertextMat.emissiveIntensity = 1.45;
      bindings.ciphertextMat.needsUpdate = true;
    }
    if (tagCtx) {
      drawAuthTagCanvas(tagCtx, authTagHex, authStatus);
      tagTex.needsUpdate = true;
      bindings.authTagMat.map = tagTex;
      bindings.authTagMat.emissiveMap = tagTex;
      bindings.authTagMat.emissive.set('#ffffff');
      bindings.authTagMat.emissiveIntensity = 1.45;
      bindings.authTagMat.needsUpdate = true;
    }
  }, [bindings.ciphertextMat, bindings.authTagMat, ciphertextHex, authTagHex, authStatus, currentRound]);

  useEffect(() => {
    return () => {
      if (displayTexturesRef.current) {
        displayTexturesRef.current.ctTex.dispose();
        displayTexturesRef.current.tagTex.dispose();
        displayTexturesRef.current = null;
      }
    };
  }, []);

  const syncMachineRoot = useCallback(() => {
    if (machineGroupRef.current) {
      setMachineRoot(machineGroupRef.current);
    }
    onReadyRef.current?.();
  }, []);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const rotorLerp = 1 - Math.exp(-16 * dt);
    const keyStrikeLerp = 1 - Math.exp(-35 * dt);
    const keyReturnLerp = 1 - Math.exp(-16 * dt);
    const lampIgniteLerp = 1 - Math.exp(-28 * dt);
    const lampDecayLerp = 1 - Math.exp(-9 * dt);
    const cueLerp = 1 - Math.exp(-14 * dt);
    const hoveredTarget = hoveredTargetRef.current;

    // 1. Rotors (educational selectors)
    bindings.rotors.forEach((rotorObj, idx) => {
      if (!rotorObj) return;
      const targetAngle = -letterToIndex(rotorPositions[idx]) * STEP_RADIANS;
      let diff = targetAngle - rotorObj.rotation.x;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      rotorObj.rotation.x += diff * rotorLerp;

      const rotorHovered = hoveredTarget?.kind === 'rotor' && hoveredTarget.slot === idx;
      const targetGlow = rotorHovered ? 0.45 : 0.0;
      for (const mat of bindings.rotorMats[idx]) {
        mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, targetGlow, cueLerp);
      }
    });

    // 2. Keys
    bindings.keys.forEach(({ obj, baseY }, letter) => {
      const isPressed = pressedKey === letter;
      const isHovered = hoveredTarget?.kind === 'key' && hoveredTarget.letter === letter;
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

    // 3. Lamps (warm gold illumination)
    bindings.lamps.forEach((mats, letter) => {
      const isLit = activeLamp === letter;
      const targetIntensity = isLit ? 8.0 : 0.0;
      const targetColor = isLit ? LIT_LAMP_COLOR : UNLIT_LAMP_COLOR;
      const t = isLit ? lampIgniteLerp : lampDecayLerp;
      for (const mat of mats) {
        mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, targetIntensity, t);
        mat.color.lerp(targetColor, t);
      }
    });

    if (lampLightRef.current) {
      const activePos = activeLamp ? bindings.lampPositions.get(activeLamp) : undefined;
      if (activePos) {
        lampLightRef.current.position.set(activePos.x, activePos.y + 0.011, activePos.z);
      }
      lampLightRef.current.intensity = THREE.MathUtils.lerp(
        lampLightRef.current.intensity,
        activePos ? 0.42 : 0.0,
        activePos ? lampIgniteLerp : lampDecayLerp
      );
    }

    // 4. Plugboard Sockets
    bindings.sockets.forEach((mat, letter) => {
      const isPending = pendingPlugSocket === letter;
      const pairedColor = socketColorMap.get(letter);
      const isHovered = hoveredTarget?.kind === 'socket' && hoveredTarget.letter === letter;

      if (isPending) {
        mat.emissive.set('#ffc857');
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
        mat.emissive.set('#ffc857');
        mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, 0.45, cueLerp);
      } else {
        mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, 0.0, cueLerp);
      }
    });

    // 5. AES-256 14-Round Sequential Indicators (conceptual visual pulse + subtle lift)
    bindings.aesRounds.forEach((entry, idx) => {
      const roundNum = idx + 1;
      const isHovered = hoveredTarget?.kind === 'aes_round' && hoveredTarget.round === roundNum;
      const isCurrent = highlightedRound === roundNum;
      const isCompleted = currentRound >= roundNum;
      const isBooting = aesPhase === 'BOOTING' || aesPhase === 'ADD_ROUND_KEY_0';

      const targetY = isCurrent ? entry.baseY + 0.0012 : entry.baseY;
      entry.obj.position.y = THREE.MathUtils.lerp(entry.obj.position.y, targetY, cueLerp);

      if (entry.mat) {
        const targetIntensity = isCurrent
          ? 3.8
          : isHovered
            ? 2.4
            : isBooting
              ? 0.9 + 0.5 * Math.sin(clock.elapsedTime * 10 + roundNum * 0.4)
              : isCompleted
                ? 1.5
                : 0.25;
        entry.mat.emissive.lerp(isCurrent || isHovered ? GOLD_ACTIVE : GOLD_IDLE, cueLerp);
        entry.mat.emissiveIntensity = THREE.MathUtils.lerp(
          entry.mat.emissiveIntensity,
          targetIntensity,
          cueLerp
        );
      }
    });

    // 6. GHASH 4x4 Matrix Cells
    bindings.gcmCells.forEach((cell, idx) => {
      if (!cell.mat) return;
      const cellNum = idx + 1;
      const active = cellNum <= ghashActiveCells;
      let targetColor = GOLD_IDLE;
      let targetIntensity = 0.22;

      if (ghashState === 'FAILURE') {
        targetColor = GHASH_FAIL_COLOR;
        targetIntensity = 2.4 + 0.8 * Math.sin(clock.elapsedTime * 12);
      } else if (ghashState === 'SUCCESS') {
        targetColor = GHASH_SUCCESS_COLOR;
        targetIntensity = 2.0;
      } else if (active) {
        targetColor = GOLD_ACTIVE;
        targetIntensity = cellNum === ghashActiveCells ? 3.2 : 1.7;
      }

      cell.mat.emissive.lerp(targetColor, cueLerp);
      cell.mat.emissiveIntensity = THREE.MathUtils.lerp(
        cell.mat.emissiveIntensity,
        targetIntensity,
        cueLerp
      );
    });

    if (bindings.gcmAuthLedMat) {
      const ledCol =
        ghashState === 'FAILURE'
          ? GHASH_FAIL_COLOR
          : ghashState === 'SUCCESS'
            ? GHASH_SUCCESS_COLOR
            : GOLD_ACTIVE;
      const ledIntensity =
        ghashState === 'IDLE' ? 0.35 : ghashState === 'SEQUENCING' ? 2.5 : 3.2;
      bindings.gcmAuthLedMat.emissive.lerp(ledCol, cueLerp);
      bindings.gcmAuthLedMat.emissiveIntensity = THREE.MathUtils.lerp(
        bindings.gcmAuthLedMat.emissiveIntensity,
        ledIntensity,
        cueLerp
      );
    }

    // 7. Key Cartridge Insert/Eject Slide & Status LED
    for (const part of bindings.cartridgeParts) {
      const targetY = keyInserted ? part.insertY : part.ejectY;
      part.obj.position.y = THREE.MathUtils.lerp(part.obj.position.y, targetY, cueLerp);
    }
    if (bindings.cartridgeLedMat) {
      bindings.cartridgeLedMat.emissive.lerp(
        keyInserted ? GOLD_ACTIVE : GHASH_FAIL_COLOR,
        cueLerp
      );
      bindings.cartridgeLedMat.emissiveIntensity = THREE.MathUtils.lerp(
        bindings.cartridgeLedMat.emissiveIntensity,
        keyInserted ? 2.6 : 0.65,
        cueLerp
      );
    }
  });

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    const target = resolveEnigmaIITarget(e.object);
    if (!target) return;

    e.stopPropagation();
    setActiveMachine('enigma_ii');

    switch (target.kind) {
      case 'key':
        if (isLetter(target.letter)) pressPhysicalKey(target.letter);
        break;
      case 'rotor':
        stepRotor(target.slot, e.shiftKey ? -1 : 1);
        break;
      case 'socket':
        if (isLetter(target.letter)) clickPlugSocket(target.letter);
        break;
      case 'aes_round':
        aesRoundHighlight(target.round);
        break;
      case 'gcm_cell':
        ghashActivate();
        break;
      case 'key_cartridge':
        if (keyInserted) {
          ejectKeyCartridge();
        } else {
          void insertKeyCartridge();
        }
        break;
      case 'display':
        break;
    }
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    const target = resolveEnigmaIITarget(e.object);
    if (target) {
      e.stopPropagation();
      hoveredTargetRef.current = target;
      hoveredSocketRef.current =
        target.kind === 'socket' && isLetter(target.letter) ? target.letter : null;
      if (!hovered) setHovered(true);
    }
  };

  const handlePointerOut = () => {
    hoveredTargetRef.current = null;
    hoveredSocketRef.current = null;
    if (hovered) setHovered(false);
  };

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
          color="#ffc857"
          intensity={0}
          distance={0.065}
          decay={2}
        />

        {activeLamp && activeLampPos ? (
          <group position={activeLampPos}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.0068, 24]} />
              <meshBasicMaterial
                color="#ffc857"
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
              <meshBasicMaterial color={[4.5, 3.3, 1.0]} toneMapped={false} />
            </Text>
          </group>
        ) : null}

        <Suspense fallback={null}>
          <LoadedEnigmaIIGlb onLoaded={syncMachineRoot} />
        </Suspense>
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

type PointLightType = THREE.PointLight;
