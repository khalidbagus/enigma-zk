import { useGLTF } from '@react-three/drei';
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
import type { Letter } from '../enigma/engine';
import { CANONICAL_LATTICE_NODES } from '../pqc/playground/lattice';
import { NOISE_LABELS } from '../pqc/playground/vectors';
import { useEnigmaInfinityStore } from '../store/useEnigmaInfinityStore';
import { useEnigmaStore } from '../store/useEnigmaStore';
import { InfinityDataFlow, type InfinityDataFlowAnchors } from './InfinityDataFlow';
import { InfinityDisplays, type InfinityDisplayBindings } from './InfinityDisplays';
import { InfinityIndicators, type InfinityIndicatorBindings } from './InfinityIndicators';
import { InfinityPatchbay } from './InfinityPatchbay';
import {
  InfinityPolynomialEngine,
  type PolynomialEngineBindings,
} from './InfinityPolynomialEngine';
import { LatticePlayground, type LatticePlaygroundBindings } from './LatticePlayground';
import {
  INF_BUTTON_NAMES,
  INF_GLASS_NAMES,
  INF_MATRIX_CELL_NAMES,
  INF_POLY_ROLLER_NAMES,
  INF_POLY_SENSOR_NAMES,
  INF_POLY_STAGE_LED_NAMES,
  INF_ROTOR_MARKER_NAMES,
  INF_ROTOR_WIN_TRIM_NAMES,
  resolveInfinityTarget,
  validateInfinityMeshContract,
  type InfinityControlButtonId,
  type InfinityInteractionTarget,
} from './infinityMeshContract';
import { ALL_LETTERS } from './meshContract';

const ENIGMA_INF_GLB_URL = '/models/enigma_infinity.glb';
const DRACO_PATH = '/draco/';
const MODERN_KEY_TRAVEL_M = 0.004; // Cherry MX 4.0 mm travel (not 12 mm typewriter plunger)
const BTN_DEPRESS_M = 0.002;
const HOVER_DIP_M = 0.0012;
const CAPSULE_EJECT_Y_M = 0.024;
const STAMP_STROKE_M = 0.018;
const DETENT_RAD = (Math.PI * 2) / 12;

// Relative delta around verified local_Z (glTF) turning clockwise: OFF -> LOW -> MED -> HIGH
const NOISE_DIAL_DELTA_Z = [
  0,
  THREE.MathUtils.degToRad(-45),
  THREE.MathUtils.degToRad(-105),
  THREE.MathUtils.degToRad(-150),
] as const;

const PATCH_COLORS = ['#A16BF5', '#FFC857', '#D9C2FF'] as const;
const UNLIT_LAMP_COLOR = new THREE.Color('#807994');
const GLASS_SET = new Set<string>(INF_GLASS_NAMES);

useGLTF.preload(ENIGMA_INF_GLB_URL, DRACO_PATH);

function LoadedInfinityGlb({ onLoaded }: { onLoaded: () => void }) {
  const gltf = useGLTF(ENIGMA_INF_GLB_URL, DRACO_PATH);
  const cloned = useMemo(() => {
    const root = gltf.scene.clone(true);
    root.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = mesh.name === 'Chassis_Wood' || mesh.name === 'Chassis_TopPlate';
      mesh.receiveShadow = true;

      if (
        GLASS_SET.has(mesh.name) ||
        mesh.name.startsWith('Socket_') ||
        mesh.name.startsWith('INF_PATCH_') ||
        mesh.name.startsWith('INF_PATCHBAY_')
      ) {
        mesh.raycast = () => {};
      }

      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const nextMats = mats.map((m) => {
        if (!(m instanceof THREE.MeshStandardMaterial)) return m;
        const c = m.clone();
        c.envMapIntensity = 1.25;
        if (c.name === 'cover_material') {
          c.bumpMap = null;
          c.normalMap = null;
          c.color.set('#1e2024');
          c.roughness = 0.52;
          c.metalness = 0.28;
        }
        if (GLASS_SET.has(mesh.name) || c.name === 'INF_Mat_AmberGlass' || c.name === 'INF_Mat_Glass') {
          c.transparent = true;
          c.depthWrite = false;
          c.opacity = Math.min(c.opacity, 0.28);
          c.roughness = Math.min(c.roughness, 0.12);
        }
        c.needsUpdate = true;
        return c;
      });
      mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
    });
    return root;
  }, [gltf.scene]);

  useEffect(() => {
    onLoaded();
  }, [cloned, onLoaded]);

  return <primitive object={cloned} />;
}

interface MaterialRestoreEntry {
  mesh: THREE.Mesh;
  original: THREE.Material | THREE.Material[];
}

interface InfinityBindings {
  rotors: [THREE.Object3D | null, THREE.Object3D | null, THREE.Object3D | null];
  keys: Map<Letter, { obj: THREE.Object3D; baseY: number }>;
  buttons: Map<InfinityControlButtonId, { obj: THREE.Object3D; baseY: number }>;
  sockets: Map<Letter, THREE.MeshStandardMaterial>;
  socketPositions: Map<Letter, THREE.Vector3>;
  noiseDial: { obj: THREE.Object3D | null; baseRotZ: number };
  tamperSwitch: { obj: THREE.Object3D | null; baseRotX: number };
  capsule: { obj: THREE.Object3D | null; baseY: number };
  capsuleLatch: { obj: THREE.Object3D | null; baseRotX: number };
  sigStamp: { obj: THREE.Object3D | null; baseY: number };
  lattice: LatticePlaygroundBindings;
  poly: PolynomialEngineBindings;
  indicators: InfinityIndicatorBindings;
  displays: InfinityDisplayBindings;
  anchors: InfinityDataFlowAnchors;
}

function createEmptyBindings(): InfinityBindings {
  return {
    rotors: [null, null, null],
    keys: new Map(),
    buttons: new Map(),
    sockets: new Map(),
    socketPositions: new Map(),
    noiseDial: { obj: null, baseRotZ: 0 },
    tamperSwitch: { obj: null, baseRotX: 0 },
    capsule: { obj: null, baseY: 0 },
    capsuleLatch: { obj: null, baseRotX: 0 },
    sigStamp: { obj: null, baseY: 0 },
    lattice: {
      nodes: new Map(),
      bakedEdgeGroups: [null, null, null],
      basisVectors: {
        X: { obj: null, mat: null },
        Y: { obj: null, mat: null },
        Z: { obj: null, mat: null },
      },
      queryObj: null,
      perturbationObj: null,
      nearestRingObj: null,
      nearestRingMat: null,
    },
    poly: { rollers: [null, null, null, null], rollerBaseRotX: [0, 0, 0, 0] },
    indicators: {
      lamps: new Map(),
      keyMats: new Map(),
      matrixCells: [],
      rotorWinTrims: [],
      rotorMarkers: [],
      polyStageLeds: [],
      polySensors: [],
      noiseTicks: [],
      noiseLevelLed: null,
      noiseCore: null,
      noiseCoreObj: null,
      publicKeyLed: null,
      encapsulateLed: null,
      decapsulateLed: null,
      senderSecretLed: null,
      recipientSecretLed: null,
      secretMatchLed: null,
      capsuleLed: null,
      capsuleCoreMat: null,
      sigValidLed: null,
      sigInvalidLed: null,
      tamperSwitchLed: null,
      matrixStatusLed: null,
    },
    displays: {
      opMat: null,
      outMat: null,
      matMat: null,
      frontMat: null,
      opOrigTex: null,
      outOrigTex: null,
      matOrigTex: null,
      frontOrigTex: null,
    },
    anchors: {
      rigRoot: null,
      recKeygen: null,
      pkOut: null,
      pkIn: null,
      sndEncaps: null,
      ctOut: null,
      ctIn: null,
      recDecaps: null,
      recSecretLocal: null,
      keyInserted: null,
      polyIn: null,
      polyOut: null,
      matrixIn: null,
      matrixOut: null,
      noiseEmit: null,
      queryMarker: null,
    },
  };
}

function cloneMaterialSlot(
  root: THREE.Object3D | undefined | null,
  clonedMaterials: THREE.Material[],
  restored: MaterialRestoreEntry[],
  matchMatName?: string,
  emissiveHex?: string
): THREE.MeshStandardMaterial | null {
  if (!root) return null;
  let found: THREE.MeshStandardMaterial | null = null;
  root.traverse((child) => {
    if (!found && (child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      const original = mesh.material;
      const mats = Array.isArray(original) ? original : [original];
      const nextMats = mats.map((mat) => {
        if (
          !found &&
          mat instanceof THREE.MeshStandardMaterial &&
          (!matchMatName || mat.name === matchMatName)
        ) {
          const c = mat.clone();
          if (emissiveHex) c.emissive = new THREE.Color(emissiveHex);
          c.toneMapped = false;
          c.needsUpdate = true;
          clonedMaterials.push(c);
          found = c;
          return c;
        }
        return mat;
      });
      if (found) {
        restored.push({ mesh, original });
        mesh.material = Array.isArray(original) ? nextMats : nextMats[0];
      }
    }
  });
  return found;
}

export function InfinityRig({
  position = [0, 0, 0],
  onReady,
}: {
  position?: [number, number, number];
  onReady?: () => void;
}) {
  const machineGroupRef = useRef<THREE.Group>(null);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const [machineRoot, setMachineRoot] = useState<THREE.Object3D | null>(null);
  const [hovered, setHovered] = useState(false);
  const hoveredTargetRef = useRef<InfinityInteractionTarget | null>(null);
  const hoveredSocketRef = useRef<Letter | null>(null);
  const stampAnimRef = useRef<{ active: boolean; timer: number; lastSeenCount: number }>({
    active: false,
    timer: 0,
    lastSeenCount: 0,
  });

  const syncMachineRoot = useCallback(() => {
    if (machineGroupRef.current) setMachineRoot(machineGroupRef.current);
    onReadyRef.current?.();
  }, []);

  const setActiveMachine = useEnigmaStore((s) => s.setActiveMachine);
  const setOrbitControlsEnabled = useEnigmaStore((s) => s.setOrbitControlsEnabled);

  const experience = useEnigmaInfinityStore((s) => s.experience);
  const mathLesson = useEnigmaInfinityStore((s) => s.mathLesson);
  const kemParamId = useEnigmaInfinityStore((s) => s.kemParamId);
  const dsaParamId = useEnigmaInfinityStore((s) => s.dsaParamId);
  const operation = useEnigmaInfinityStore((s) => s.operation);
  const rotorDetents = useEnigmaInfinityStore((s) => s.rotorDetents);
  const pressedKey = useEnigmaInfinityStore((s) => s.pressedKey);
  const activeLamp = useEnigmaInfinityStore((s) => s.activeLamp);
  const liveCipherMode = useEnigmaInfinityStore((s) => s.liveCipherMode);
  const pressedButton = useEnigmaInfinityStore((s) => s.pressedButton);

  const basisPreset = useEnigmaInfinityStore((s) => s.basisPreset);
  const basisShear = useEnigmaInfinityStore((s) => s.basisShear);
  const basisMatrix = useEnigmaInfinityStore((s) => s.basisMatrix);
  const highlightedBasisAxis = useEnigmaInfinityStore((s) => s.highlightedBasisAxis);
  const latticeSnapshots = useEnigmaInfinityStore((s) => s.latticeSnapshots);
  const nearestNode = useEnigmaInfinityStore((s) => s.nearestNode);
  const selectedNodes = useEnigmaInfinityStore((s) => s.selectedNodes);
  const queryPoint = useEnigmaInfinityStore((s) => s.queryPoint);
  const perturbedQueryPoint = useEnigmaInfinityStore((s) => s.perturbedQueryPoint);
  const noiseLevel = useEnigmaInfinityStore((s) => s.noiseLevel);
  const polyQ = useEnigmaInfinityStore((s) => s.polyQ);
  const polyResult = useEnigmaInfinityStore((s) => s.polyResult);
  const polyStageActive = useEnigmaInfinityStore((s) => s.polyStageActive);
  const toyLwe = useEnigmaInfinityStore((s) => s.toyLwe);
  const patchRoutes = useEnigmaInfinityStore((s) => s.patchRoutes);
  const pendingPatchSocket = useEnigmaInfinityStore((s) => s.pendingPatchSocket);

  const standaloneKemMeta = useEnigmaInfinityStore((s) => s.standaloneKemMeta);
  const standaloneDsaMeta = useEnigmaInfinityStore((s) => s.standaloneDsaMeta);
  const demoResult = useEnigmaInfinityStore((s) => s.demoResult);
  const workflowStage = useEnigmaInfinityStore((s) => s.workflowStage);
  const keyCapsuleInserted = useEnigmaInfinityStore((s) => s.keyCapsuleInserted);
  const keyCapsuleLatched = useEnigmaInfinityStore((s) => s.keyCapsuleLatched);
  const stampPulseCount = useEnigmaInfinityStore((s) => s.stampPulseCount);
  const tamperEnabled = useEnigmaInfinityStore((s) => s.tamperEnabled);
  const isPlaying = useEnigmaInfinityStore((s) => s.isPlaying);
  const isPaused = useEnigmaInfinityStore((s) => s.isPaused);
  const playbackPhase = useEnigmaInfinityStore((s) => s.playbackPhase);
  const reducedMotion = useEnigmaInfinityStore((s) => s.reducedMotion);
  const activePulseRouteId = useEnigmaInfinityStore((s) => s.activePulseRouteId);

  const stepRotorSelector = useEnigmaInfinityStore((s) => s.stepRotorSelector);
  const pressPhysicalKey = useEnigmaInfinityStore((s) => s.pressPhysicalKey);
  const triggerButtonPress = useEnigmaInfinityStore((s) => s.triggerButtonPress);
  const cycleNoiseLevel = useEnigmaInfinityStore((s) => s.cycleNoiseLevel);
  const toggleTamperSwitch = useEnigmaInfinityStore((s) => s.toggleTamperSwitch);
  const toggleKeyCapsule = useEnigmaInfinityStore((s) => s.toggleKeyCapsule);
  const runDsaSign = useEnigmaInfinityStore((s) => s.runDsaSign);
  const selectLatticeNode = useEnigmaInfinityStore((s) => s.selectLatticeNode);
  const highlightBasisAxis = useEnigmaInfinityStore((s) => s.highlightBasisAxis);
  const setQueryPoint = useEnigmaInfinityStore((s) => s.setQueryPoint);
  const stepPolynomialStage = useEnigmaInfinityStore((s) => s.stepPolynomialStage);
  const clickPatchSocket = useEnigmaInfinityStore((s) => s.clickPatchSocket);
  const cancelPendingPatch = useEnigmaInfinityStore((s) => s.cancelPendingPatch);
  const setActiveConcept = useEnigmaInfinityStore((s) => s.setActiveConcept);
  const advancePlayback = useEnigmaInfinityStore((s) => s.advancePlayback);

  const socketColorMap = useMemo(() => {
    const map = new Map<Letter, string>();
    patchRoutes.forEach((r, idx) => {
      const col = PATCH_COLORS[idx % PATCH_COLORS.length];
      map.set(r.fromSocket as Letter, col);
      map.set(r.toSocket as Letter, col);
    });
    return map;
  }, [patchRoutes]);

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

  const [bindings, setBindings] = useState<InfinityBindings>(createEmptyBindings);

  // StrictMode-safe binding + material cloning + complete cleanup restoration
  useEffect(() => {
    if (!machineRoot) {
      setBindings(createEmptyBindings());
      return;
    }

    const clonedMaterials: THREE.Material[] = [];
    const restored: MaterialRestoreEntry[] = [];
    validateInfinityMeshContract(machineRoot);
    machineRoot.updateWorldMatrix(true, true);

    const rotors: [THREE.Object3D | null, THREE.Object3D | null, THREE.Object3D | null] = [
      machineRoot.getObjectByName('Rotor_0') ?? null,
      machineRoot.getObjectByName('Rotor_1') ?? null,
      machineRoot.getObjectByName('Rotor_2') ?? null,
    ];

    const keys = new Map<Letter, { obj: THREE.Object3D; baseY: number }>();
    const keyMats = new Map<
      Letter,
      { mat: THREE.MeshStandardMaterial; baseEmissive: THREE.Color; baseIntensity: number }[]
    >();
    const sockets = new Map<Letter, THREE.MeshStandardMaterial>();
    const socketPositions = new Map<Letter, THREE.Vector3>();
    const lamps = new Map<Letter, THREE.MeshStandardMaterial[]>();

    for (const ch of ALL_LETTERS) {
      const kObj = machineRoot.getObjectByName(`Key_${ch}`);
      if (kObj) {
        keys.set(ch, { obj: kObj, baseY: kObj.position.y });
        const kmList: {
          mat: THREE.MeshStandardMaterial;
          baseEmissive: THREE.Color;
          baseIntensity: number;
        }[] = [];
        kObj.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            const original = mesh.material;
            const arr = Array.isArray(original) ? original : [original];
            let replaced = false;
            const next = arr.map((m) => {
              if (
                m instanceof THREE.MeshStandardMaterial &&
                (m.emissiveIntensity > 0.05 || m.map !== null)
              ) {
                const baseEmissive = m.emissive.clone();
                const baseIntensity = m.emissiveIntensity;
                const c = m.clone();
                c.toneMapped = false;
                c.needsUpdate = true;
                clonedMaterials.push(c);
                kmList.push({ mat: c, baseEmissive, baseIntensity });
                replaced = true;
                return c;
              }
              return m;
            });
            if (replaced) {
              restored.push({ mesh, original });
              mesh.material = Array.isArray(original) ? next : next[0];
            }
          }
        });
        if (kmList.length > 0) keyMats.set(ch, kmList);
      }

      const sObj = machineRoot.getObjectByName(`Socket_${ch}`);
      if (sObj) {
        const sWorld = new THREE.Vector3();
        sObj.getWorldPosition(sWorld);
        machineRoot.worldToLocal(sWorld);
        socketPositions.set(ch, sWorld);
        const sMat = cloneMaterialSlot(sObj, clonedMaterials, restored, 'INF_Mat_VioletPrimary', '#7038D4') ??
          cloneMaterialSlot(sObj, clonedMaterials, restored, undefined, '#7038D4');
        if (sMat) {
          sMat.emissiveIntensity = 0.4;
          sockets.set(ch, sMat);
        }
      }

      const lObj = machineRoot.getObjectByName(`Lamp_${ch}`);
      if (lObj) {
        const mats: THREE.MeshStandardMaterial[] = [];
        lObj.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            const original = mesh.material;
            const arr = Array.isArray(original) ? original : [original];
            let replaced = false;
            const next = arr.map((m) => {
              if (m instanceof THREE.MeshStandardMaterial) {
                const c = m.clone();
                c.color.copy(UNLIT_LAMP_COLOR);
                c.emissive.set('#BB86FC');
                c.emissiveIntensity = 0;
                c.toneMapped = false;
                if (c.map) c.emissiveMap = c.map;
                c.needsUpdate = true;
                clonedMaterials.push(c);
                mats.push(c);
                replaced = true;
                return c;
              }
              return m;
            });
            if (replaced) {
              restored.push({ mesh, original });
              mesh.material = Array.isArray(original) ? next : next[0];
            }
          }
        });
        if (mats.length > 0) lamps.set(ch, mats);
      }
    }

    const buttons = new Map<InfinityControlButtonId, { obj: THREE.Object3D; baseY: number }>();
    for (const btn of INF_BUTTON_NAMES) {
      const obj = machineRoot.getObjectByName(btn);
      if (obj) buttons.set(btn, { obj, baseY: obj.position.y });
    }

    const latticeNodes = new Map<string, { obj: THREE.Object3D; mat: THREE.MeshStandardMaterial | null }>();
    for (const n of CANONICAL_LATTICE_NODES) {
      const obj = machineRoot.getObjectByName(n.id);
      if (obj) {
        const mat = cloneMaterialSlot(obj, clonedMaterials, restored, undefined, '#BB86FC');
        latticeNodes.set(n.id, { obj, mat });
      }
    }

    const opObj = machineRoot.getObjectByName('INF_OPERATION_DISPLAY');
    const outObj = machineRoot.getObjectByName('INF_OUTPUT_DISPLAY');
    const matObj = machineRoot.getObjectByName('INF_MATRIX_DISPLAY');
    const frontObj = machineRoot.getObjectByName('INF_FRONT_TELEMETRY_DISPLAY');

    const opMat = cloneMaterialSlot(opObj, clonedMaterials, restored);
    const outMat = cloneMaterialSlot(outObj, clonedMaterials, restored);
    const matMat = cloneMaterialSlot(matObj, clonedMaterials, restored);
    const frontMat = cloneMaterialSlot(frontObj, clonedMaterials, restored);

    const dialObj = machineRoot.getObjectByName('INF_NOISE_DIAL') ?? null;
    const swObj = machineRoot.getObjectByName('INF_TAMPER_SWITCH') ?? null;
    const capObj = machineRoot.getObjectByName('INF_KEY_CAPSULE') ?? null;
    const latchObj = machineRoot.getObjectByName('INF_KEY_CAPSULE_LATCH') ?? null;
    const stampObj = machineRoot.getObjectByName('INF_SIGNATURE_STAMP') ?? null;
    const vecXObj = machineRoot.getObjectByName('INF_LATTICE_VECTOR_X') ?? null;
    const vecYObj = machineRoot.getObjectByName('INF_LATTICE_VECTOR_Y') ?? null;
    const vecZObj = machineRoot.getObjectByName('INF_LATTICE_VECTOR_Z') ?? null;
    const ringObj = machineRoot.getObjectByName('INF_NEAREST_POINT_MARKER') ?? null;

    const rollers = INF_POLY_ROLLER_NAMES.map((n) => machineRoot.getObjectByName(n) ?? null);

    setBindings({
      rotors,
      keys,
      buttons,
      sockets,
      socketPositions,
      noiseDial: { obj: dialObj, baseRotZ: dialObj ? dialObj.rotation.z : 0 },
      tamperSwitch: { obj: swObj, baseRotX: swObj ? swObj.rotation.x : 0 },
      capsule: { obj: capObj, baseY: capObj ? capObj.position.y : 0 },
      capsuleLatch: { obj: latchObj, baseRotX: latchObj ? latchObj.rotation.x : 0 },
      sigStamp: { obj: stampObj, baseY: stampObj ? stampObj.position.y : 0 },
      lattice: {
        nodes: latticeNodes,
        bakedEdgeGroups: [
          machineRoot.getObjectByName('INF_LATTICE_EDGES_X') ?? null,
          machineRoot.getObjectByName('INF_LATTICE_EDGES_Y') ?? null,
          machineRoot.getObjectByName('INF_LATTICE_EDGES_Z') ?? null,
        ],
        basisVectors: {
          X: { obj: vecXObj, mat: cloneMaterialSlot(vecXObj, clonedMaterials, restored, undefined, '#A16BF5') },
          Y: { obj: vecYObj, mat: cloneMaterialSlot(vecYObj, clonedMaterials, restored, undefined, '#D9C2FF') },
          Z: { obj: vecZObj, mat: cloneMaterialSlot(vecZObj, clonedMaterials, restored, undefined, '#FFC857') },
        },
        queryObj: machineRoot.getObjectByName('INF_QUERY_POINT') ?? null,
        perturbationObj: machineRoot.getObjectByName('INF_PERTURBATION_POINT') ?? null,
        nearestRingObj: ringObj,
        nearestRingMat: cloneMaterialSlot(ringObj, clonedMaterials, restored, undefined, '#A16BF5'),
      },
      poly: {
        rollers,
        rollerBaseRotX: rollers.map((r) => (r ? r.rotation.x : 0)),
      },
      indicators: {
        lamps,
        keyMats,
        matrixCells: INF_MATRIX_CELL_NAMES.map((n) =>
          cloneMaterialSlot(machineRoot.getObjectByName(n), clonedMaterials, restored, undefined, '#7038D4')
        ),
        rotorWinTrims: INF_ROTOR_WIN_TRIM_NAMES.map((n) =>
          cloneMaterialSlot(machineRoot.getObjectByName(n), clonedMaterials, restored, undefined, '#BB86FC')
        ),
        rotorMarkers: INF_ROTOR_MARKER_NAMES.map((n) =>
          cloneMaterialSlot(machineRoot.getObjectByName(n), clonedMaterials, restored, undefined, '#BB86FC')
        ),
        polyStageLeds: INF_POLY_STAGE_LED_NAMES.map((n) =>
          cloneMaterialSlot(machineRoot.getObjectByName(n), clonedMaterials, restored, undefined, '#A16BF5')
        ),
        polySensors: INF_POLY_SENSOR_NAMES.map((n) =>
          cloneMaterialSlot(machineRoot.getObjectByName(n), clonedMaterials, restored, undefined, '#FFC857')
        ),
        noiseTicks: [0, 1, 2, 3].map((i) =>
          cloneMaterialSlot(machineRoot.getObjectByName(`INF_NOISE_TICK_${i}`), clonedMaterials, restored, undefined, '#BB86FC')
        ),
        noiseLevelLed: cloneMaterialSlot(machineRoot.getObjectByName('INF_NOISE_LEVEL_LED'), clonedMaterials, restored, undefined, '#FFC857'),
        noiseCore: cloneMaterialSlot(machineRoot.getObjectByName('INF_NOISE_CORE'), clonedMaterials, restored, undefined, '#FFC857'),
        noiseCoreObj: machineRoot.getObjectByName('INF_NOISE_CORE') ?? null,
        publicKeyLed: cloneMaterialSlot(machineRoot.getObjectByName('INF_PUBLIC_KEY_LED'), clonedMaterials, restored, undefined, '#BB86FC'),
        encapsulateLed: cloneMaterialSlot(machineRoot.getObjectByName('INF_ENCAPSULATE_LED'), clonedMaterials, restored, undefined, '#A16BF5'),
        decapsulateLed: cloneMaterialSlot(machineRoot.getObjectByName('INF_DECAPSULATE_LED'), clonedMaterials, restored, undefined, '#A16BF5'),
        senderSecretLed: cloneMaterialSlot(machineRoot.getObjectByName('INF_SENDER_SECRET_LED'), clonedMaterials, restored, undefined, '#D9C2FF'),
        recipientSecretLed: cloneMaterialSlot(machineRoot.getObjectByName('INF_RECIPIENT_SECRET_LED'), clonedMaterials, restored, undefined, '#D9C2FF'),
        secretMatchLed: cloneMaterialSlot(machineRoot.getObjectByName('INF_SECRET_MATCH_LED'), clonedMaterials, restored, undefined, '#FFC857'),
        capsuleLed: cloneMaterialSlot(machineRoot.getObjectByName('INF_KEY_CAPSULE_LED'), clonedMaterials, restored, undefined, '#BB86FC'),
        capsuleCoreMat: cloneMaterialSlot(capObj, clonedMaterials, restored, 'INF_Mat_VioletLight', '#BB86FC'),
        sigValidLed: cloneMaterialSlot(machineRoot.getObjectByName('INF_SIGNATURE_VALID_LED'), clonedMaterials, restored, undefined, '#A16BF5'),
        sigInvalidLed: cloneMaterialSlot(machineRoot.getObjectByName('INF_SIGNATURE_INVALID_LED'), clonedMaterials, restored, undefined, '#FF3B30'),
        tamperSwitchLed: cloneMaterialSlot(machineRoot.getObjectByName('INF_TAMPER_SWITCH_LED'), clonedMaterials, restored, undefined, '#FF3B30'),
        matrixStatusLed: cloneMaterialSlot(machineRoot.getObjectByName('INF_MATRIX_STATUS_LED'), clonedMaterials, restored, undefined, '#BB86FC'),
      },
      displays: {
        opMat,
        outMat,
        matMat,
        frontMat,
        opOrigTex: opMat?.map ?? null,
        outOrigTex: outMat?.map ?? null,
        matOrigTex: matMat?.map ?? null,
        frontOrigTex: frontMat?.map ?? null,
      },
      anchors: {
        rigRoot: machineRoot,
        recKeygen: machineRoot.getObjectByName('INF_ANCHOR_RECIPIENT_KEYGEN') ?? null,
        pkOut: machineRoot.getObjectByName('INF_ANCHOR_PK_OUT') ?? null,
        pkIn: machineRoot.getObjectByName('INF_ANCHOR_PK_IN') ?? null,
        sndEncaps: machineRoot.getObjectByName('INF_ANCHOR_SENDER_ENCAPS') ?? null,
        ctOut: machineRoot.getObjectByName('INF_ANCHOR_CT_OUT') ?? null,
        ctIn: machineRoot.getObjectByName('INF_ANCHOR_CT_IN') ?? null,
        recDecaps: machineRoot.getObjectByName('INF_ANCHOR_RECIPIENT_DECAPS') ?? null,
        recSecretLocal: machineRoot.getObjectByName('INF_ANCHOR_SECRET_LOCAL_RECIPIENT') ?? null,
        keyInserted: machineRoot.getObjectByName('INF_ANCHOR_KEY_INSERTED') ?? null,
        polyIn: machineRoot.getObjectByName('INF_ANCHOR_POLY_IN') ?? null,
        polyOut: machineRoot.getObjectByName('INF_ANCHOR_POLY_OUT') ?? null,
        matrixIn: machineRoot.getObjectByName('INF_ANCHOR_MATRIX_IN') ?? null,
        matrixOut: machineRoot.getObjectByName('INF_ANCHOR_MATRIX_OUT') ?? null,
        noiseEmit: machineRoot.getObjectByName('INF_ANCHOR_NOISE_EMIT') ?? null,
        queryMarker: machineRoot.getObjectByName('INF_QUERY_POINT') ?? null,
      },
    });

    return () => {
      for (const entry of restored) {
        entry.mesh.material = entry.original;
      }
      for (const m of clonedMaterials) {
        m.dispose();
      }
    };
  }, [machineRoot]);

  // Synchronize patchbay jack emissives
  useEffect(() => {
    for (const [ch, mat] of bindings.sockets.entries()) {
      const col = socketColorMap.get(ch);
      if (pendingPatchSocket === ch) {
        mat.emissive.set('#D9C2FF');
        mat.emissiveIntensity = 3.2;
      } else if (col) {
        mat.emissive.set(col);
        mat.emissiveIntensity = 2.0;
      } else {
        mat.emissive.set('#7038D4');
        mat.emissiveIntensity = 0.35;
      }
    }
  }, [bindings.sockets, socketColorMap, pendingPatchSocket]);

  // Trigger mechanical signature stamp animation on new signing event
  useEffect(() => {
    if (stampPulseCount !== stampAnimRef.current.lastSeenCount) {
      stampAnimRef.current.lastSeenCount = stampPulseCount;
      stampAnimRef.current.active = !reducedMotion;
      stampAnimRef.current.timer = 0;
    }
  }, [stampPulseCount, reducedMotion]);

  // Mechanical kinematic updates in useFrame
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const lerpT = 1 - Math.exp(-16 * dt);
    advancePlayback(dt);

    // 1. Modern QWERTY Cherry MX keys (4 mm downward travel along local_-Y)
    for (const [ch, entry] of bindings.keys.entries()) {
      const isPressed = pressedKey === ch;
      const isHovered = hoveredTargetRef.current?.kind === 'key' && hoveredTargetRef.current.letter === ch;
      const dip = isPressed ? MODERN_KEY_TRAVEL_M : isHovered ? HOVER_DIP_M : 0;
      entry.obj.position.y = THREE.MathUtils.lerp(entry.obj.position.y, entry.baseY - dip, lerpT);
    }

    // 2. CNC Horizontal Encoder Thumbwheels (local_X detents)
    for (let s = 0; s < 3; s++) {
      const r = bindings.rotors[s];
      if (!r) continue;
      const targetAngle = rotorDetents[s] * DETENT_RAD;
      r.rotation.x = THREE.MathUtils.lerp(r.rotation.x, targetAngle, lerpT);
    }

    // 3. Control buttons (2 mm press along local_-Y)
    for (const [id, entry] of bindings.buttons.entries()) {
      const active = pressedButton === id;
      entry.obj.position.y = THREE.MathUtils.lerp(
        entry.obj.position.y,
        entry.baseY - (active ? BTN_DEPRESS_M : 0),
        lerpT
      );
    }

    // 4. Relocated pedestal Noise Dial (verified glTF local_Z rotation)
    if (bindings.noiseDial.obj) {
      const targetZ = bindings.noiseDial.baseRotZ + NOISE_DIAL_DELTA_Z[noiseLevel];
      bindings.noiseDial.obj.rotation.z = THREE.MathUtils.lerp(
        bindings.noiseDial.obj.rotation.z,
        targetZ,
        lerpT
      );
    }

    // 5. Guarded Tamper Switch (local_X tilt)
    if (bindings.tamperSwitch.obj) {
      const targetX = bindings.tamperSwitch.baseRotX + (tamperEnabled ? THREE.MathUtils.degToRad(44) : 0);
      bindings.tamperSwitch.obj.rotation.x = THREE.MathUtils.lerp(
        bindings.tamperSwitch.obj.rotation.x,
        targetX,
        lerpT
      );
    }

    // 6. Key Capsule (24 mm lift) & Hinged Latch (+35 deg)
    if (bindings.capsule.obj) {
      const lift = keyCapsuleInserted ? 0 : CAPSULE_EJECT_Y_M;
      bindings.capsule.obj.position.y = THREE.MathUtils.lerp(
        bindings.capsule.obj.position.y,
        bindings.capsule.baseY + lift,
        lerpT
      );
    }
    if (bindings.capsuleLatch.obj) {
      const latchAngle = keyCapsuleLatched ? 0 : THREE.MathUtils.degToRad(35);
      bindings.capsuleLatch.obj.rotation.x = THREE.MathUtils.lerp(
        bindings.capsuleLatch.obj.rotation.x,
        bindings.capsuleLatch.baseRotX + latchAngle,
        lerpT
      );
    }

    // 7. Signature Stamp (-18 mm stroke along local_-Y)
    if (bindings.sigStamp.obj) {
      let stroke = 0;
      if (stampAnimRef.current.active) {
        stampAnimRef.current.timer += dt;
        const p = stampAnimRef.current.timer / 0.45;
        if (p >= 1) {
          stampAnimRef.current.active = false;
          stroke = 0;
        } else if (p < 0.35) {
          stroke = STAMP_STROKE_M * (p / 0.35);
        } else if (p < 0.6) {
          stroke = STAMP_STROKE_M;
        } else {
          stroke = STAMP_STROKE_M * (1 - (p - 0.6) / 0.4);
        }
      }
      bindings.sigStamp.obj.position.y = THREE.MathUtils.lerp(
        bindings.sigStamp.obj.position.y,
        bindings.sigStamp.baseY - stroke,
        lerpT * 1.4
      );
    }
  });

  // Compute meaningful 4x4 matrix cell illumination flags from active toy calculations
  const matrixCellFlags = useMemo(() => {
    const vals = polyStageActive > 0 ? polyResult.reducedCoeffs : toyLwe.bModQ;
    return Array.from({ length: 16 }, (_, idx) => {
      const r = Math.floor(idx / 4);
      const c = idx % 4;
      if (polyStageActive > 0) {
        // Highlight selected polynomial row & active non-zero residues
        const rowMatches = r === polyStageActive - 1;
        const modActive = (vals[c] ?? 0) > 0 && (r === 0 || rowMatches);
        return rowMatches || modActive;
      }
      // Toy LWE 4x4 grid highlights residues above half modulus
      const aVal = toyLwe.matrixA[r]?.[c] ?? 0;
      return aVal % 2 === 1 || ((vals[r] ?? 0) > Math.floor(polyQ / 2) && r === c);
    });
  }, [polyStageActive, polyResult.reducedCoeffs, toyLwe.bModQ, toyLwe.matrixA, polyQ]);

  const completedStages = useMemo(() => {
    switch (workflowStage) {
      case 'idle':
        return 0;
      case 'kem_keygen':
        return 1;
      case 'kem_encapsulate':
      case 'kem_decapsulate':
        return 2;
      case 'aes_encrypt':
        return 3;
      case 'dsa_sign':
      case 'verify_and_open':
      case 'complete':
      case 'rejected':
        return 4;
    }
  }, [workflowStage]);

  const opDisplayData = useMemo(
    () => ({
      algorithmLabel:
        experience === 'math_lab'
          ? 'MATH LAB'
          : experience === 'ml_kem'
            ? kemParamId
            : dsaParamId,
      parameterLabel:
        experience === 'math_lab'
          ? mathLesson.toUpperCase()
          : `${kemParamId.replace('ML-KEM-', 'K')}/${dsaParamId.replace('ML-DSA-', 'D')}`,
      operationLabel: operation.toUpperCase(),
      workflowStage,
      completedStages,
      errorReason: demoResult.failureReason,
    }),
    [experience, kemParamId, dsaParamId, mathLesson, operation, workflowStage, completedStages, demoResult.failureReason]
  );

  const outputDisplayData = useMemo(
    () => ({
      kemMeta: standaloneKemMeta,
      dsaMeta: standaloneDsaMeta,
      demoResult,
      tamperEnabled,
    }),
    [standaloneKemMeta, standaloneDsaMeta, demoResult, tamperEnabled]
  );

  const matrixDisplayData = useMemo(
    () => ({
      q: polyQ,
      polyResult,
      toyLwe,
      nearestNodeId: nearestNode.nodeId,
      nearestCoords: nearestNode.mathCoords,
      nearestDist: nearestNode.distanceToQuery,
      noiseLevel,
    }),
    [polyQ, polyResult, toyLwe, nearestNode, noiseLevel]
  );

  const frontDisplayData = useMemo(() => {
    const activeKem = demoResult.stage !== 'idle' ? demoResult.kem : standaloneKemMeta;
    const activeDsa = demoResult.stage !== 'idle' ? demoResult.dsa : standaloneDsaMeta;
    const kemStatus =
      activeKem.secretsMatch === true
        ? 'AGREED'
        : activeKem.secretsMatch === false
          ? 'MISMATCH'
          : activeKem.hasCiphertext
            ? 'ENCAPS'
            : activeKem.hasKeypair
              ? 'KEYGEN'
              : 'READY';
    const dsaStatus =
      activeDsa.verified === true
        ? 'VALID'
        : activeDsa.verified === false
          ? 'INVALID'
          : activeDsa.hasSignature
            ? 'SIGNED'
            : activeDsa.hasKeypair
              ? 'KEYGEN'
              : 'READY';
    const systemState =
      workflowStage === 'complete'
        ? 'VERIFIED'
        : workflowStage === 'rejected'
          ? 'REJECTED'
          : workflowStage === 'idle'
            ? `NOISE:${NOISE_LABELS[noiseLevel]}`
            : workflowStage.toUpperCase().slice(0, 10);

    return {
      kemStatus,
      dsaStatus,
      cipherLabel: 'AES-256-GCM',
      coeffs: polyResult.reducedCoeffs,
      routeCount: patchRoutes.length,
      maxRoutes: 3,
      tamperEnabled,
      systemState,
      recoveredMessage: demoResult.recoveredMessage,
      activeLamp,
    };
  }, [
    demoResult,
    standaloneKemMeta,
    standaloneDsaMeta,
    workflowStage,
    noiseLevel,
    polyResult.reducedCoeffs,
    patchRoutes.length,
    tamperEnabled,
    activeLamp,
  ]);

  const handleOrbitLock = useCallback(
    (locked: boolean) => {
      setOrbitControlsEnabled(!locked);
    },
    [setOrbitControlsEnabled]
  );

  const handlePointerMove = useCallback((e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const target = resolveInfinityTarget(e.object);
    hoveredTargetRef.current = target;
    hoveredSocketRef.current = target?.kind === 'socket' ? target.letter : null;
    setHovered(target !== null);
  }, []);

  const handlePointerOut = useCallback(() => {
    hoveredTargetRef.current = null;
    hoveredSocketRef.current = null;
    setHovered(false);
  }, []);

  const handleClick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      setActiveMachine('enigma_infinity');
      const target = resolveInfinityTarget(e.object);
      if (!target) {
        if (pendingPatchSocket && !e.object.name.startsWith('INF_PATCHBAY')) {
          cancelPendingPatch();
        }
        return;
      }
      if (target.kind !== 'socket' && pendingPatchSocket) {
        cancelPendingPatch();
      }

      setActiveConcept(target.concept);
      switch (target.kind) {
        case 'key':
          pressPhysicalKey(target.letter);
          break;
        case 'rotor':
          stepRotorSelector(target.slot, e.shiftKey ? -1 : 1);
          break;
        case 'socket':
          clickPatchSocket(target.letter);
          break;
        case 'button':
          triggerButtonPress(target.buttonId);
          break;
        case 'noise_dial':
          cycleNoiseLevel();
          break;
        case 'tamper_switch':
          void toggleTamperSwitch();
          break;
        case 'key_capsule':
          toggleKeyCapsule();
          break;
        case 'signature_stamp':
          runDsaSign();
          break;
        case 'lattice_node':
          selectLatticeNode(target.nodeId);
          break;
        case 'lattice_vector':
          highlightBasisAxis(target.axis);
          break;
        case 'poly_roller':
        case 'matrix_cell':
          stepPolynomialStage();
          break;
        case 'query_point':
        case 'inspect_only':
          break;
      }
    },
    [
      setActiveMachine,
      setActiveConcept,
      pressPhysicalKey,
      stepRotorSelector,
      clickPatchSocket,
      cancelPendingPatch,
      pendingPatchSocket,
      triggerButtonPress,
      cycleNoiseLevel,
      toggleTamperSwitch,
      toggleKeyCapsule,
      runDsaSign,
      selectLatticeNode,
      highlightBasisAxis,
      stepPolynomialStage,
    ]
  );

  return (
    <group
      ref={machineGroupRef}
      position={position}
      onClick={handleClick}
      onContextMenu={(e) => {
        if (pendingPatchSocket) {
          e.stopPropagation();
          e.nativeEvent.preventDefault();
          cancelPendingPatch();
        }
      }}
      onPointerMove={handlePointerMove}
      onPointerOut={handlePointerOut}
    >
      <Suspense fallback={null}>
        <LoadedInfinityGlb onLoaded={syncMachineRoot} />
      </Suspense>

      <InfinityDisplays
        bindings={bindings.displays}
        operationData={opDisplayData}
        outputData={outputDisplayData}
        matrixData={matrixDisplayData}
        frontData={frontDisplayData}
      />

      <InfinityIndicators
        bindings={bindings.indicators}
        pressedKey={pressedKey}
        activeLamp={activeLamp}
        liveCipherMode={liveCipherMode}
        activePolyStage={polyStageActive}
        matrixCellActiveFlags={matrixCellFlags}
        noiseLevel={noiseLevel}
        kemMeta={standaloneKemMeta}
        dsaMeta={standaloneDsaMeta}
        demoResult={demoResult}
        workflowStage={workflowStage}
        tamperEnabled={tamperEnabled}
        keyCapsuleInserted={keyCapsuleInserted}
        isPlaying={isPlaying}
        playbackPhase={playbackPhase}
        reducedMotion={reducedMotion}
      />

      <InfinityPolynomialEngine
        bindings={bindings.poly}
        activeStage={polyStageActive}
        workflowStage={workflowStage}
        coeffs={polyResult.reducedCoeffs}
        isPlaying={isPlaying}
        isPaused={isPaused}
        reducedMotion={reducedMotion}
      />

      <InfinityDataFlow
        anchors={bindings.anchors}
        activeRouteId={activePulseRouteId}
        workflowStage={workflowStage}
        noiseLevel={noiseLevel}
        reducedMotion={reducedMotion}
      />

      <InfinityPatchbay
        rigRoot={bindings.anchors.rigRoot}
        socketPositions={bindings.socketPositions}
        routes={patchRoutes}
        pendingSocket={pendingPatchSocket}
        hoveredSocketRef={hoveredSocketRef}
        onClickSocket={clickPatchSocket}
      />

      <LatticePlayground
        rigRoot={bindings.anchors.rigRoot}
        bindings={bindings.lattice}
        basisPreset={basisPreset}
        basisShear={basisShear}
        basisMatrix={basisMatrix}
        highlightedBasisAxis={highlightedBasisAxis}
        snapshots={latticeSnapshots}
        nearestNode={nearestNode}
        selectedNodes={selectedNodes}
        queryPoint={queryPoint}
        perturbedQueryPoint={perturbedQueryPoint}
        noiseLevel={noiseLevel}
        onQueryDragChange={setQueryPoint}
        onOrbitLockChange={handleOrbitLock}
      />
    </group>
  );
}
