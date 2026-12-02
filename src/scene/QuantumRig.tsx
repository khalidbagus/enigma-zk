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
import type { ChannelNoiseLevel, QuantumStateId } from '../quantum/types';
import { useEnigmaStore } from '../store/useEnigmaStore';
import {
  type QuantumControlButtonId,
  useQuantumStore,
} from '../store/useQuantumStore';
import { BlochSphere, type BlochSphereBindings } from './BlochSphere';
import { ALL_LETTERS, PLUG_COLORS } from './meshContract';
import { PhotonAnimation, type PhotonAnchorRefs } from './PhotonAnimation';
import { PlugboardCables } from './PlugboardCables';
import { QuantumDisplays, type QuantumDisplayBindings } from './QuantumDisplays';
import { QuantumIndicators, type QuantumIndicatorBindings } from './QuantumIndicators';
import {
  Q_BUTTON_NAMES,
  Q_KEY_BIT_NAMES,
  Q_OPTICAL_GLASS_NAMES,
  resolveQuantumTarget,
  validateQuantumMeshContract,
  type QuantumInteractionTarget,
} from './quantumMeshContract';

const ENIGMA_Q_GLB_URL = '/models/enigma_q.glb';
const DRACO_PATH = '/draco/';
const STEP_RADIANS = (Math.PI * 2) / 26;
const BTN_DEPRESS_METERS = 0.002;
const KEY_DEPRESS_METERS = 0.012;
const HOVER_DIP_METERS = 0.0018;

const NOISE_DIAL_ANGLES: Record<ChannelNoiseLevel, number> = {
  0: THREE.MathUtils.degToRad(165),
  0.05: THREE.MathUtils.degToRad(120),
  0.15: THREE.MathUtils.degToRad(60),
  0.25: THREE.MathUtils.degToRad(15),
};

const NOISE_CYCLE: readonly ChannelNoiseLevel[] = [0, 0.05, 0.15, 0.25];
const UNLIT_LAMP_COLOR = new THREE.Color('#7f8ea3');
const OPTICAL_GLASS_SET = new Set<string>(Q_OPTICAL_GLASS_NAMES);

useGLTF.preload(ENIGMA_Q_GLB_URL, DRACO_PATH);

function LoadedQuantumGlb({ onLoaded }: { onLoaded: () => void }) {
  const gltf = useGLTF(ENIGMA_Q_GLB_URL, DRACO_PATH);
  const cloned = useMemo(() => {
    const root = gltf.scene.clone(true);
    root.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = mesh.name === 'Chassis_Wood' || mesh.name === 'Chassis_TopPlate';
      mesh.receiveShadow = true;

      const isGlass = OPTICAL_GLASS_SET.has(mesh.name);
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const nextMats = mats.map((m) => {
        if (!(m instanceof THREE.MeshStandardMaterial)) return m;
        const clonedMat = m.clone();
        clonedMat.envMapIntensity = 1.25;

        if (clonedMat.name === 'cover_material') {
          clonedMat.bumpMap = null;
          clonedMat.normalMap = null;
          clonedMat.color.set('#1e2024');
          clonedMat.roughness = 0.55;
          clonedMat.metalness = 0.25;
        } else if (!clonedMat.map && !clonedMat.name.startsWith('Q_Mat_')) {
          clonedMat.bumpMap = null;
          clonedMat.normalMap = null;
          const lum =
            0.2126 * clonedMat.color.r + 0.7152 * clonedMat.color.g + 0.0722 * clonedMat.color.b;
          if (lum < 0.08) {
            clonedMat.color.setRGB(
              Math.max(clonedMat.color.r, 0.09),
              Math.max(clonedMat.color.g, 0.09),
              Math.max(clonedMat.color.b, 0.1)
            );
          }
        }

        if (isGlass || clonedMat.name === 'Q_Mat_OpticalGlass') {
          clonedMat.transparent = true;
          clonedMat.depthWrite = false;
          clonedMat.opacity = Math.min(clonedMat.opacity, 0.34);
          clonedMat.roughness = Math.min(clonedMat.roughness, 0.12);
        }

        clonedMat.needsUpdate = true;
        return clonedMat;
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

interface QuantumBindings {
  rotors: [THREE.Object3D | null, THREE.Object3D | null, THREE.Object3D | null];
  aliceBasisObj: THREE.Object3D | null;
  bobAnalyzerObj: THREE.Object3D | null;
  eveCarriageObj: THREE.Object3D | null;
  eveInterceptZ: number;
  eveBypassZ: number;
  eveSwitchObj: THREE.Object3D | null;
  eveBasisObj: THREE.Object3D | null;
  noiseDialObj: THREE.Object3D | null;
  buttons: Map<QuantumControlButtonId, { obj: THREE.Object3D; baseY: number }>;
  keys: Map<Letter, { obj: THREE.Object3D; baseY: number }>;
  sockets: Map<Letter, THREE.MeshStandardMaterial>;
  bloch: BlochSphereBindings;
  indicators: QuantumIndicatorBindings;
  displays: QuantumDisplayBindings;
  anchors: PhotonAnchorRefs;
  clonedMaterials: THREE.Material[];
}

interface MaterialRestoreEntry {
  mesh: THREE.Mesh;
  original: THREE.Material | THREE.Material[];
}

function createEmptyBindings(): QuantumBindings {
  return {
    rotors: [null, null, null],
    aliceBasisObj: null,
    bobAnalyzerObj: null,
    eveCarriageObj: null,
    eveInterceptZ: -0.185,
    eveBypassZ: -0.221,
    eveSwitchObj: null,
    eveBasisObj: null,
    noiseDialObj: null,
    buttons: new Map(),
    keys: new Map(),
    sockets: new Map(),
    bloch: {
      vectorObj: null,
      stateMarkers: { H: null, V: null, D: null, A: null },
    },
    indicators: {
      keyBits: [],
      siftLeds: { raw: null, basis: null, accept: null, discard: null, error: null },
      aliceApertureMat: null,
      aliceStateLedMat: null,
      bobDet0LedMat: null,
      bobDet1LedMat: null,
      eveWarningLedMat: null,
      eveSwitchLedMat: null,
      eveBeamMat: null,
      directBeamMat: null,
      qrngCoreMat: null,
      noiseTicks: [],
      lamps: new Map(),
    },
    displays: {
      expMat: null,
      qberMat: null,
      expOrigTex: null,
      qberOrigTex: null,
    },
    anchors: {
      rigRoot: null,
      emit: null,
      eveMeasure: null,
      eveResend: null,
      bobMeasure: null,
      detector0: null,
      detector1: null,
    },
    clonedMaterials: [],
  };
}

function clonePrimaryStandardMaterial(
  root: THREE.Object3D | undefined | null,
  clonedMaterials: THREE.Material[],
  restored: MaterialRestoreEntry[],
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
        if (!found && mat instanceof THREE.MeshStandardMaterial) {
          const c = mat.clone();
          if (emissiveHex) {
            c.emissive = new THREE.Color(emissiveHex);
          }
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

interface QuantumRigProps {
  position?: [number, number, number];
  onReady?: () => void;
}

export function QuantumRig({ position = [0, 0, 0], onReady }: QuantumRigProps) {
  const machineGroupRef = useRef<THREE.Group>(null);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const [machineRoot, setMachineRoot] = useState<THREE.Object3D | null>(null);
  const [hovered, setHovered] = useState(false);
  const hoveredTargetRef = useRef<QuantumInteractionTarget | null>(null);
  const hoveredSocketRef = useRef<Letter | null>(null);

  const syncMachineRoot = useCallback(() => {
    if (machineGroupRef.current) {
      setMachineRoot(machineGroupRef.current);
    }
    onReadyRef.current?.();
  }, []);

  const setActiveMachine = useEnigmaStore((s) => s.setActiveMachine);

  const status = useQuantumStore((s) => s.status);
  const mode = useQuantumStore((s) => s.mode);
  const eveEnabled = useQuantumStore((s) => s.eveEnabled);
  const channelNoise = useQuantumStore((s) => s.channelNoise);
  const manualAliceBit = useQuantumStore((s) => s.manualAliceBit);
  const manualAliceBasis = useQuantumStore((s) => s.manualAliceBasis);
  const manualBobBasis = useQuantumStore((s) => s.manualBobBasis);
  const manualEveBasis = useQuantumStore((s) => s.manualEveBasis);
  const selectedBlochState = useQuantumStore((s) => s.selectedBlochState);
  const experiment = useQuantumStore((s) => s.experiment);
  const isPlaying = useQuantumStore((s) => s.isPlaying);
  const isPaused = useQuantumStore((s) => s.isPaused);
  const playbackRoundIndex = useQuantumStore((s) => s.playbackRoundIndex);
  const playbackPhase = useQuantumStore((s) => s.playbackPhase);
  const pressedButton = useQuantumStore((s) => s.pressedButton);
  const pressedKey = useQuantumStore((s) => s.pressedKey);
  const activeLamp = useQuantumStore((s) => s.activeLamp);
  const plugboard = useQuantumStore((s) => s.plugboard);
  const pendingPlugSocket = useQuantumStore((s) => s.pendingPlugSocket);
  const reducedMotion = useQuantumStore((s) => s.reducedMotion);

  const setMode = useQuantumStore((s) => s.setMode);
  const setEveEnabled = useQuantumStore((s) => s.setEveEnabled);
  const setChannelNoise = useQuantumStore((s) => s.setChannelNoise);
  const setManualState = useQuantumStore((s) => s.setManualState);
  const setManualAliceBasis = useQuantumStore((s) => s.setManualAliceBasis);
  const setManualBobBasis = useQuantumStore((s) => s.setManualBobBasis);
  const setManualEveBasis = useQuantumStore((s) => s.setManualEveBasis);
  const stepRotorSelector = useQuantumStore((s) => s.stepRotorSelector);
  const runExperiment = useQuantumStore((s) => s.runExperiment);
  const pauseExperiment = useQuantumStore((s) => s.pauseExperiment);
  const resumeExperiment = useQuantumStore((s) => s.resumeExperiment);
  const stepExperiment = useQuantumStore((s) => s.stepExperiment);
  const resetExperiment = useQuantumStore((s) => s.resetExperiment);
  const advancePlayback = useQuantumStore((s) => s.advancePlayback);
  const triggerButtonPress = useQuantumStore((s) => s.triggerButtonPress);
  const pressPhysicalKey = useQuantumStore((s) => s.pressPhysicalKey);
  const clickPlugSocket = useQuantumStore((s) => s.clickPlugSocket);
  const setActiveConcept = useQuantumStore((s) => s.setActiveConcept);

  const currentRound = useMemo(() => {
    const rounds = experiment?.rounds ?? [];
    if (rounds.length === 0) return null;
    const idx = Math.max(0, Math.min(rounds.length - 1, playbackRoundIndex));
    return rounds[idx];
  }, [experiment, playbackRoundIndex]);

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

  const [bindings, setBindings] = useState<QuantumBindings>(createEmptyBindings);

  useEffect(() => {
    if (!machineRoot) {
      setBindings(createEmptyBindings());
      return;
    }

    const clonedMaterials: THREE.Material[] = [];
    const restored: MaterialRestoreEntry[] = [];

    validateQuantumMeshContract(machineRoot);
    machineRoot.updateWorldMatrix(true, true);

    const rotors: [THREE.Object3D | null, THREE.Object3D | null, THREE.Object3D | null] = [
      machineRoot.getObjectByName('Rotor_0') ?? null,
      machineRoot.getObjectByName('Rotor_1') ?? null,
      machineRoot.getObjectByName('Rotor_2') ?? null,
    ];

    const eveCarriageObj = machineRoot.getObjectByName('Q_EVE_CARRIAGE') ?? null;
    const eveInterceptAnchor = machineRoot.getObjectByName('Q_ANCHOR_EVE_INTERCEPT') ?? null;
    const eveBypassAnchor = machineRoot.getObjectByName('Q_ANCHOR_EVE_BYPASS') ?? null;
    const eveInterceptZ = eveInterceptAnchor ? eveInterceptAnchor.position.z : -0.185;
    const eveBypassZ = eveBypassAnchor ? eveBypassAnchor.position.z : -0.221;

    const buttons = new Map<QuantumControlButtonId, { obj: THREE.Object3D; baseY: number }>();
    for (const btnId of Q_BUTTON_NAMES) {
      const btnObj = machineRoot.getObjectByName(btnId);
      if (btnObj) {
        buttons.set(btnId, { obj: btnObj, baseY: btnObj.position.y });
      }
    }

    const keys = new Map<Letter, { obj: THREE.Object3D; baseY: number }>();
    const sockets = new Map<Letter, THREE.MeshStandardMaterial>();
    const lamps = new Map<Letter, THREE.MeshStandardMaterial[]>();

    for (const letter of ALL_LETTERS) {
      const keyObj = machineRoot.getObjectByName(`Key_${letter}`);
      if (keyObj) {
        keys.set(letter, { obj: keyObj, baseY: keyObj.position.y });
      }

      const sockMat = clonePrimaryStandardMaterial(
        machineRoot.getObjectByName(`Socket_${letter}`),
        clonedMaterials,
        restored,
        '#1677ff'
      );
      if (sockMat) {
        sockMat.emissiveIntensity = 0;
        sockets.set(letter, sockMat);
      }

      const lampObj = machineRoot.getObjectByName(`Lamp_${letter}`);
      if (lampObj) {
        const texturedMats: THREE.MeshStandardMaterial[] = [];
        const fallbackMats: THREE.MeshStandardMaterial[] = [];
        lampObj.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            const original = mesh.material;
            const mats = Array.isArray(original) ? original : [original];
            let replacedAny = false;
            const clonedList = mats.map((mat) => {
              if (mat instanceof THREE.MeshStandardMaterial) {
                const c = mat.clone();
                c.color.copy(UNLIT_LAMP_COLOR);
                c.emissive = new THREE.Color('#54dfff');
                c.emissiveIntensity = 0;
                c.toneMapped = false;
                if (c.map) {
                  c.emissiveMap = c.map;
                  texturedMats.push(c);
                } else {
                  fallbackMats.push(c);
                }
                c.needsUpdate = true;
                clonedMaterials.push(c);
                replacedAny = true;
                return c;
              }
              return mat;
            });
            if (replacedAny) {
              restored.push({ mesh, original });
              mesh.material = Array.isArray(original) ? clonedList : clonedList[0];
            }
          }
        });
        const chosen = texturedMats.length > 0 ? texturedMats : fallbackMats;
        if (chosen.length > 0) lamps.set(letter, chosen);
      }
    }

    const expObj = machineRoot.getObjectByName('Q_EXPERIMENT_DISPLAY');
    const qberObj = machineRoot.getObjectByName('Q_QBER_DISPLAY');
    const expMat = clonePrimaryStandardMaterial(expObj, clonedMaterials, restored);
    const qberMat = clonePrimaryStandardMaterial(qberObj, clonedMaterials, restored);
    const expOrigTex = expMat?.map ?? null;
    const qberOrigTex = qberMat?.map ?? null;

    const keyBits = Q_KEY_BIT_NAMES.map((name) =>
      clonePrimaryStandardMaterial(
        machineRoot.getObjectByName(name),
        clonedMaterials,
        restored,
        '#1677ff'
      )
    );

    const noiseTicks = [0, 1, 2, 3].map((idx) =>
      clonePrimaryStandardMaterial(
        machineRoot.getObjectByName(`Q_MODE_TICK_${idx}`),
        clonedMaterials,
        restored,
        '#54dfff'
      )
    );

    const nextBindings: QuantumBindings = {
      rotors,
      aliceBasisObj: machineRoot.getObjectByName('Q_ALICE_BASIS_SELECTOR') ?? null,
      bobAnalyzerObj: machineRoot.getObjectByName('Q_BOB_ANALYZER') ?? null,
      eveCarriageObj,
      eveInterceptZ,
      eveBypassZ,
      eveSwitchObj: machineRoot.getObjectByName('Q_EVE_SWITCH') ?? null,
      eveBasisObj: machineRoot.getObjectByName('Q_EVE_BASIS_SELECTOR') ?? null,
      noiseDialObj: machineRoot.getObjectByName('Q_MODE_DIAL_KNOB') ?? null,
      buttons,
      keys,
      sockets,
      bloch: {
        vectorObj: machineRoot.getObjectByName('Q_BLOCH_VECTOR') ?? null,
        stateMarkers: {
          H: clonePrimaryStandardMaterial(
            machineRoot.getObjectByName('Q_STATE_H'),
            clonedMaterials,
            restored,
            '#1677ff'
          ),
          V: clonePrimaryStandardMaterial(
            machineRoot.getObjectByName('Q_STATE_V'),
            clonedMaterials,
            restored,
            '#1677ff'
          ),
          D: clonePrimaryStandardMaterial(
            machineRoot.getObjectByName('Q_STATE_D'),
            clonedMaterials,
            restored,
            '#1677ff'
          ),
          A: clonePrimaryStandardMaterial(
            machineRoot.getObjectByName('Q_STATE_A'),
            clonedMaterials,
            restored,
            '#1677ff'
          ),
        },
      },
      indicators: {
        keyBits,
        siftLeds: {
          raw: clonePrimaryStandardMaterial(
            machineRoot.getObjectByName('Q_SIFT_RAW_LED'),
            clonedMaterials,
            restored,
            '#1677ff'
          ),
          basis: clonePrimaryStandardMaterial(
            machineRoot.getObjectByName('Q_SIFT_BASIS_LED'),
            clonedMaterials,
            restored,
            '#1677ff'
          ),
          accept: clonePrimaryStandardMaterial(
            machineRoot.getObjectByName('Q_SIFT_ACCEPT_LED'),
            clonedMaterials,
            restored,
            '#54dfff'
          ),
          discard: clonePrimaryStandardMaterial(
            machineRoot.getObjectByName('Q_SIFT_DISCARD_LED'),
            clonedMaterials,
            restored,
            '#94a3b8'
          ),
          error: clonePrimaryStandardMaterial(
            machineRoot.getObjectByName('Q_SIFT_ERROR_LED'),
            clonedMaterials,
            restored,
            '#ff3b30'
          ),
        },
        aliceApertureMat: clonePrimaryStandardMaterial(
          machineRoot.getObjectByName('Q_ALICE_APERTURE'),
          clonedMaterials,
          restored,
          '#54dfff'
        ),
        aliceStateLedMat: clonePrimaryStandardMaterial(
          machineRoot.getObjectByName('Q_ALICE_STATE_LED'),
          clonedMaterials,
          restored,
          '#54dfff'
        ),
        bobDet0LedMat: clonePrimaryStandardMaterial(
          machineRoot.getObjectByName('Q_BOB_DETECTOR_0_LED'),
          clonedMaterials,
          restored,
          '#54dfff'
        ),
        bobDet1LedMat: clonePrimaryStandardMaterial(
          machineRoot.getObjectByName('Q_BOB_DETECTOR_1_LED'),
          clonedMaterials,
          restored,
          '#1677ff'
        ),
        eveWarningLedMat: clonePrimaryStandardMaterial(
          machineRoot.getObjectByName('Q_EVE_WARNING_LED'),
          clonedMaterials,
          restored,
          '#ff3b30'
        ),
        eveSwitchLedMat: clonePrimaryStandardMaterial(
          machineRoot.getObjectByName('Q_EVE_SWITCH_LED'),
          clonedMaterials,
          restored,
          '#ff3b30'
        ),
        eveBeamMat: clonePrimaryStandardMaterial(
          machineRoot.getObjectByName('Q_PHOTON_PATH_EVE'),
          clonedMaterials,
          restored,
          '#ff3b30'
        ),
        directBeamMat: clonePrimaryStandardMaterial(
          machineRoot.getObjectByName('Q_PHOTON_PATH_DIRECT'),
          clonedMaterials,
          restored,
          '#54dfff'
        ),
        qrngCoreMat: clonePrimaryStandardMaterial(
          machineRoot.getObjectByName('Q_QRNG_CORE'),
          clonedMaterials,
          restored,
          '#54dfff'
        ),
        noiseTicks,
        lamps,
      },
      displays: {
        expMat,
        qberMat,
        expOrigTex,
        qberOrigTex,
      },
      anchors: {
        rigRoot: machineRoot,
        emit: machineRoot.getObjectByName('Q_ANCHOR_PHOTON_EMIT') ?? null,
        eveMeasure: machineRoot.getObjectByName('Q_ANCHOR_EVE_MEASURE') ?? null,
        eveResend: machineRoot.getObjectByName('Q_ANCHOR_EVE_RESEND') ?? null,
        bobMeasure: machineRoot.getObjectByName('Q_ANCHOR_BOB_MEASURE') ?? null,
        detector0: machineRoot.getObjectByName('Q_ANCHOR_DETECTOR_0') ?? null,
        detector1: machineRoot.getObjectByName('Q_ANCHOR_DETECTOR_1') ?? null,
      },
      clonedMaterials,
    };

    setBindings(nextBindings);

    return () => {
      for (const entry of restored) {
        entry.mesh.material = entry.original;
      }
      for (const m of clonedMaterials) {
        m.dispose();
      }
    };
  }, [machineRoot]);

  // Synchronize Socket emissives with plugboard pairings & pending state
  useEffect(() => {
    for (const [letter, mat] of bindings.sockets.entries()) {
      const pairColor = socketColorMap.get(letter);
      if (pendingPlugSocket === letter) {
        mat.emissive.set('#54dfff');
        mat.emissiveIntensity = 1.6;
      } else if (pairColor) {
        mat.emissive.set(pairColor);
        mat.emissiveIntensity = 0.8;
      } else {
        mat.emissive.set('#0f1e36');
        mat.emissiveIntensity = 0;
      }
    }
  }, [bindings.sockets, socketColorMap, pendingPlugSocket]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const lerpT = 1 - Math.exp(-15 * dt);

    advancePlayback(dt);

    const activeAliceBasis =
      isPlaying && currentRound ? currentRound.aliceBasis : manualAliceBasis;
    const activeBobBasis =
      isPlaying && currentRound ? currentRound.bobBasis : manualBobBasis;
    const activeAliceBit =
      isPlaying && currentRound ? currentRound.aliceBit : manualAliceBit;
    const activeEveBasis =
      isPlaying && currentRound?.eve.eveBasis
        ? currentRound.eve.eveBasis
        : manualEveBasis === 'AUTO'
          ? 'X'
          : manualEveBasis;

    // 1. Alice bit & basis / Bob basis rotors
    const rotorSteps = [
      activeAliceBit === 1 ? 13 : 0,
      activeAliceBasis === 'X' ? 13 : 0,
      activeBobBasis === 'X' ? 13 : 0,
    ];
    for (let i = 0; i < 3; i++) {
      const rObj = bindings.rotors[i];
      if (rObj) {
        const targetX = rotorSteps[i] * STEP_RADIANS;
        rObj.rotation.x = THREE.MathUtils.lerp(rObj.rotation.x, targetX, lerpT);
      }
    }

    // 2. Optical basis selectors (0 for Z, 45 deg for X)
    if (bindings.aliceBasisObj) {
      const targetX = activeAliceBasis === 'X' ? Math.PI / 4 : 0;
      bindings.aliceBasisObj.rotation.x = THREE.MathUtils.lerp(
        bindings.aliceBasisObj.rotation.x,
        targetX,
        lerpT
      );
    }
    if (bindings.bobAnalyzerObj) {
      const targetX = activeBobBasis === 'X' ? Math.PI / 4 : 0;
      bindings.bobAnalyzerObj.rotation.x = THREE.MathUtils.lerp(
        bindings.bobAnalyzerObj.rotation.x,
        targetX,
        lerpT
      );
    }
    if (bindings.eveBasisObj) {
      const targetZ = activeEveBasis === 'X' ? Math.PI / 4 : 0;
      bindings.eveBasisObj.rotation.z = THREE.MathUtils.lerp(
        bindings.eveBasisObj.rotation.z,
        targetZ,
        lerpT
      );
    }

    // 3. Eve carriage linear slide along glTF Z (-0.221 bypass <-> -0.185 intercept) & switch toggle
    if (bindings.eveCarriageObj) {
      const targetZ = eveEnabled ? bindings.eveInterceptZ : bindings.eveBypassZ;
      bindings.eveCarriageObj.position.z = THREE.MathUtils.lerp(
        bindings.eveCarriageObj.position.z,
        targetZ,
        lerpT
      );
    }
    if (bindings.eveSwitchObj) {
      const targetX = THREE.MathUtils.degToRad(eveEnabled ? 22 : -22);
      bindings.eveSwitchObj.rotation.x = THREE.MathUtils.lerp(
        bindings.eveSwitchObj.rotation.x,
        targetX,
        lerpT
      );
    }

    // 4. Channel noise rotary dial around Y
    if (bindings.noiseDialObj) {
      const targetY = NOISE_DIAL_ANGLES[channelNoise];
      bindings.noiseDialObj.rotation.y = THREE.MathUtils.lerp(
        bindings.noiseDialObj.rotation.y,
        targetY,
        lerpT
      );
    }

    // 5. Console buttons & keys press animation
    const hoveredTarget = hoveredTargetRef.current;
    for (const [btnId, entry] of bindings.buttons.entries()) {
      const isPressed = pressedButton === btnId;
      const isModeActive =
        (btnId === 'Q_BTN_AUTO' && mode === 'auto') ||
        (btnId === 'Q_BTN_MANUAL' && mode === 'manual') ||
        (btnId === 'Q_BTN_BASIS_Z' && manualAliceBasis === 'Z') ||
        (btnId === 'Q_BTN_BASIS_X' && manualAliceBasis === 'X');
      const isHovered =
        hoveredTarget?.kind === 'button' && hoveredTarget.buttonId === btnId;
      const targetY =
        entry.baseY -
        (isPressed ? BTN_DEPRESS_METERS : isModeActive ? 0.0007 : isHovered ? HOVER_DIP_METERS : 0);
      entry.obj.position.y = THREE.MathUtils.lerp(entry.obj.position.y, targetY, lerpT);
    }

    const keyStrikeLerp = 1 - Math.exp(-32 * dt);
    const keyReturnLerp = 1 - Math.exp(-16 * dt);
    for (const [letter, entry] of bindings.keys.entries()) {
      const isPressed = pressedKey === letter;
      const isHovered = hoveredTarget?.kind === 'key' && hoveredTarget.letter === letter;
      const targetY =
        entry.baseY - (isPressed ? KEY_DEPRESS_METERS : isHovered ? HOVER_DIP_METERS : 0);
      entry.obj.position.y = THREE.MathUtils.lerp(
        entry.obj.position.y,
        targetY,
        isPressed ? keyStrikeLerp : keyReturnLerp
      );
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return;
    const target = resolveQuantumTarget(e.object);
    if (!target) return;
    e.stopPropagation();

    setActiveMachine('enigma_q');
    setActiveConcept(target.concept);

    switch (target.kind) {
      case 'button': {
        triggerButtonPress(target.buttonId);
        if (target.buttonId === 'Q_BTN_RUN') {
          if (isPaused) {
            resumeExperiment();
          } else {
            runExperiment();
          }
        } else if (target.buttonId === 'Q_BTN_PAUSE') {
          if (isPlaying) {
            pauseExperiment();
          } else if (isPaused) {
            resumeExperiment();
          }
        } else if (target.buttonId === 'Q_BTN_STEP') {
          stepExperiment();
        } else if (target.buttonId === 'Q_BTN_RESET') {
          resetExperiment();
        } else if (target.buttonId === 'Q_BTN_AUTO') {
          setMode('auto');
        } else if (target.buttonId === 'Q_BTN_MANUAL') {
          setMode('manual');
        } else if (target.buttonId === 'Q_BTN_BASIS_Z') {
          setManualAliceBasis('Z');
        } else if (target.buttonId === 'Q_BTN_BASIS_X') {
          setManualAliceBasis('X');
        }
        break;
      }
      case 'eve_switch':
        setEveEnabled(!eveEnabled);
        break;
      case 'noise_dial': {
        const idx = NOISE_CYCLE.indexOf(channelNoise);
        const nextNoise = NOISE_CYCLE[(idx + 1) % NOISE_CYCLE.length];
        setChannelNoise(nextNoise);
        break;
      }
      case 'alice_basis':
        setManualAliceBasis(manualAliceBasis === 'Z' ? 'X' : 'Z');
        break;
      case 'bob_basis':
        setManualBobBasis(manualBobBasis === 'Z' ? 'X' : 'Z');
        break;
      case 'eve_basis':
        setManualEveBasis(
          manualEveBasis === 'AUTO' ? 'Z' : manualEveBasis === 'Z' ? 'X' : 'AUTO'
        );
        break;
      case 'bloch_state':
        setManualState(target.stateId as QuantumStateId);
        break;
      case 'rotor':
        stepRotorSelector(target.slot);
        break;
      case 'socket':
        clickPlugSocket(target.letter as Letter);
        break;
      case 'key':
        pressPhysicalKey(target.letter as Letter);
        break;
      case 'inspect_only':
        break;
    }
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    const target = resolveQuantumTarget(e.object);
    if (!target) return;
    e.stopPropagation();
    hoveredTargetRef.current = target;
    hoveredSocketRef.current = target.kind === 'socket' ? (target.letter as Letter) : null;
    if (!hovered) setHovered(true);
  };

  const handlePointerOut = () => {
    hoveredTargetRef.current = null;
    hoveredSocketRef.current = null;
    if (hovered) setHovered(false);
  };

  const activeVectorMath = useMemo(() => {
    if (currentRound && (isPlaying || isPaused || mode === 'manual')) {
      return currentRound.preparedVector;
    }
    return null;
  }, [currentRound, isPlaying, isPaused, mode]);

  return (
    <group>
      <group
        ref={machineGroupRef}
        position={position}
        onClick={handleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        <Suspense fallback={null}>
          <LoadedQuantumGlb onLoaded={syncMachineRoot} />
        </Suspense>

        <BlochSphere
          bindings={bindings.bloch}
          activeState={
            currentRound && (isPlaying || isPaused)
              ? currentRound.preparedState
              : selectedBlochState
          }
          activeVectorMath={activeVectorMath}
        />

        <PhotonAnimation
          anchors={bindings.anchors}
          currentRound={currentRound}
          isPlaying={isPlaying}
          isPaused={isPaused}
          playbackPhase={playbackPhase}
          reducedMotion={reducedMotion}
        />

        <QuantumIndicators
          bindings={bindings.indicators}
          experiment={experiment}
          currentRound={currentRound}
          playbackRoundIndex={playbackRoundIndex}
          playbackPhase={playbackPhase}
          isPlaying={isPlaying}
          status={status}
          eveEnabled={eveEnabled}
          channelNoise={channelNoise}
          activeLamp={activeLamp}
        />

        <QuantumDisplays
          bindings={bindings.displays}
          experiment={experiment}
          playbackRoundIndex={playbackRoundIndex}
          isPlaying={isPlaying}
          status={status}
          eveEnabled={eveEnabled}
        />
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
