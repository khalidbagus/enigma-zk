import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import { Component, type ReactNode, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { SceneLoadingOverlay } from '../components/SceneLoadingOverlay';
import { type CameraPreset, type MachineId, useEnigmaStore } from '../store/useEnigmaStore';
import { EnigmaIIRig } from './EnigmaIIRig';
import { EnigmaRig } from './EnigmaRig';
import { InfinityRig } from './InfinityRig';
import { QuantumRig } from './QuantumRig';

const CLASSIC_X = -0.68;
const ENIGMA_II_X = -0.30;
const ENIGMA_Q_X = 0.15;
const ENIGMA_INFINITY_X = 0.67;

function getMachineOffsetX(activeMachine: MachineId): number {
  if (activeMachine === 'enigma_infinity') return ENIGMA_INFINITY_X;
  if (activeMachine === 'enigma_q') return ENIGMA_Q_X;
  if (activeMachine === 'enigma_ii') return ENIGMA_II_X;
  return CLASSIC_X;
}

function getCameraPose(
  preset: CameraPreset,
  activeMachine: MachineId
): { pos: [number, number, number]; target: [number, number, number] } {
  const activeX = getMachineOffsetX(activeMachine);

  switch (preset) {
    case 'overview':
    case 'familyOverview':
      return { pos: [0.02, 0.78, 1.72], target: [0.02, 0.06, -0.02] };
    case 'classic':
      return { pos: [CLASSIC_X + 0.04, 0.34, 0.50], target: [CLASSIC_X, 0.04, 0.0] };
    case 'enigmaII':
      return { pos: [ENIGMA_II_X, 0.34, 0.50], target: [ENIGMA_II_X, 0.04, 0.0] };
    case 'rotors':
      return { pos: [activeX, 0.21, 0.04], target: [activeX, 0.05, -0.105] };
    case 'plugboard':
      return { pos: [activeX, 0.03, 0.36], target: [activeX, -0.025, 0.165] };
    case 'aesEngine':
      return {
        pos: [ENIGMA_II_X - 0.11, 0.22, -0.02],
        target: [ENIGMA_II_X - 0.104, 0.045, -0.145],
      };
    case 'ghash':
      return {
        pos: [ENIGMA_II_X + 0.08, 0.20, -0.04],
        target: [ENIGMA_II_X + 0.075, 0.048, -0.192],
      };
    case 'qHero':
      return {
        pos: [ENIGMA_Q_X - 0.16, 0.40, 0.54],
        target: [ENIGMA_Q_X, 0.08, -0.05],
      };
    case 'qGantry':
      return {
        pos: [ENIGMA_Q_X, 0.24, 0.06],
        target: [ENIGMA_Q_X, 0.148, -0.185],
      };
    case 'qBloch':
      return {
        pos: [ENIGMA_Q_X + 0.06, 0.30, 0.01],
        target: [ENIGMA_Q_X, 0.238, -0.185],
      };
    case 'qControls':
      return {
        pos: [ENIGMA_Q_X + 0.14, 0.30, 0.24],
        target: [ENIGMA_Q_X + 0.14, 0.05, 0.0],
      };
    case 'qInstruments':
      return {
        pos: [ENIGMA_Q_X + 0.03, 0.40, 0.28],
        target: [ENIGMA_Q_X + 0.03, 0.05, -0.04],
      };
    case 'qTopDown':
      return {
        pos: [ENIGMA_Q_X, 0.56, 0.04],
        target: [ENIGMA_Q_X, 0.03, -0.04],
      };
    case 'infHero':
      return {
        pos: [ENIGMA_INFINITY_X - 0.16, 0.36, 0.48],
        target: [ENIGMA_INFINITY_X, 0.08, -0.05],
      };
    case 'infLattice':
      return {
        pos: [ENIGMA_INFINITY_X + 0.04, 0.33, 0.07],
        target: [ENIGMA_INFINITY_X, 0.23, -0.18],
      };
    case 'infPolynomial':
      return {
        pos: [ENIGMA_INFINITY_X, 0.20, 0.05],
        target: [ENIGMA_INFINITY_X, 0.14, -0.17],
      };
    case 'infMatrix':
      return {
        pos: [ENIGMA_INFINITY_X + 0.09, 0.23, 0.02],
        target: [ENIGMA_INFINITY_X + 0.075, 0.048, -0.168],
      };
    case 'infKeyStations':
      return {
        pos: [ENIGMA_INFINITY_X, 0.25, 0.14],
        target: [ENIGMA_INFINITY_X, 0.14, -0.175],
      };
    case 'infSignature':
      return {
        pos: [ENIGMA_INFINITY_X - 0.16, 0.24, 0.08],
        target: [ENIGMA_INFINITY_X - 0.125, 0.065, -0.135],
      };
    case 'infControls':
      return {
        pos: [ENIGMA_INFINITY_X - 0.14, 0.28, 0.22],
        target: [ENIGMA_INFINITY_X - 0.175, 0.05, -0.01],
      };
    case 'infPatchbay':
      return {
        pos: [ENIGMA_INFINITY_X + 0.060, 0.365, -0.005],
        target: [ENIGMA_INFINITY_X + 0.060, 0.047, -0.109],
      };
    case 'infTelemetry':
      return {
        pos: [ENIGMA_INFINITY_X, 0.07, 0.38],
        target: [ENIGMA_INFINITY_X, -0.015, 0.135],
      };
    case 'infTopDown':
      return {
        pos: [ENIGMA_INFINITY_X, 0.58, 0.05],
        target: [ENIGMA_INFINITY_X, 0.04, -0.05],
      };
  }
}

function CameraRig() {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const cameraPreset = useEnigmaStore((s) => s.cameraPreset);
  const activeMachine = useEnigmaStore((s) => s.activeMachine);
  const orbitControlsEnabled = useEnigmaStore((s) => s.orbitControlsEnabled);

  const initialPose = getCameraPose('classic', 'classic');
  const isTransitioningRef = useRef(false);
  const desiredPosRef = useRef(new THREE.Vector3(...initialPose.pos));
  const desiredTargetRef = useRef(new THREE.Vector3(...initialPose.target));

  useEffect(() => {
    const preset = getCameraPose(cameraPreset, activeMachine);
    desiredPosRef.current.set(...preset.pos);
    desiredTargetRef.current.set(...preset.target);
    isTransitioningRef.current = true;
  }, [cameraPreset, activeMachine]);

  useFrame((_, delta) => {
    if (!isTransitioningRef.current || !controlsRef.current) return;

    const alpha = 1 - Math.exp(-6 * Math.min(delta, 0.05));
    camera.position.lerp(desiredPosRef.current, alpha);
    controlsRef.current.target.lerp(desiredTargetRef.current, alpha);
    controlsRef.current.update();

    if (
      camera.position.distanceTo(desiredPosRef.current) < 0.002 &&
      controlsRef.current.target.distanceTo(desiredTargetRef.current) < 0.002
    ) {
      isTransitioningRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={orbitControlsEnabled}
      enableDamping
      dampingFactor={0.07}
      minDistance={0.14}
      maxDistance={2.8}
      maxPolarAngle={Math.PI / 2 - 0.02}
      onStart={() => {
        isTransitioningRef.current = false;
      }}
    />
  );
}

interface CanvasErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class CanvasErrorBoundary extends Component<{ children: ReactNode }, CanvasErrorBoundaryState> {
  state: CanvasErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): CanvasErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Unable to initialize WebGL2 3D viewport.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center p-6">
          <div className="instrument-chassis instrument-chassis-rule max-w-sm space-y-2.5 p-4 text-xs">
            <h2 className="font-semibold tracking-[0.06em] text-[var(--ink-primary)] uppercase">
              3D WebGL Viewport Unavailable
            </h2>
            <p className="text-[var(--ink-secondary)]">
              {this.state.message} Ensure hardware acceleration and WebGL2 are enabled in your browser.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-[4px] border border-[var(--era-accent)] bg-[var(--era-accent)] px-3 py-1.5 text-xs font-semibold text-[#090A0D]"
            >
              Reload Workstation
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function FirstFrameGate({ active, onPainted }: { active: boolean; onPainted: () => void }) {
  const framesRef = useRef(0);
  const firedRef = useRef(false);
  const onPaintedRef = useRef(onPainted);
  onPaintedRef.current = onPainted;

  useFrame(() => {
    if (!active || firedRef.current) return;
    framesRef.current += 1;
    if (framesRef.current >= 2) {
      firedRef.current = true;
      onPaintedRef.current();
    }
  });

  return null;
}

export function EnigmaScene() {
  const initial = getCameraPose('classic', 'classic');
  const [contextLost, setContextLost] = useState(false);
  const [glElement, setGlElement] = useState<HTMLCanvasElement | null>(null);
  const [readyMachines, setReadyMachines] = useState<Record<MachineId, boolean>>({
    classic: false,
    enigma_ii: false,
    enigma_q: false,
    enigma_infinity: false,
  });
  const [classicGraceElapsed, setClassicGraceElapsed] = useState(false);
  const [scenePainted, setScenePainted] = useState(false);

  const markMachineReady = useCallback((id: MachineId) => {
    setReadyMachines((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  }, []);

  const onClassicReady = useCallback(() => markMachineReady('classic'), [markMachineReady]);
  const onIIReady = useCallback(() => markMachineReady('enigma_ii'), [markMachineReady]);
  const onQReady = useCallback(() => markMachineReady('enigma_q'), [markMachineReady]);
  const onInfReady = useCallback(() => markMachineReady('enigma_infinity'), [markMachineReady]);
  const onPainted = useCallback(() => setScenePainted(true), []);

  const allReady =
    readyMachines.classic &&
    readyMachines.enigma_ii &&
    readyMachines.enigma_q &&
    readyMachines.enigma_infinity;

  useEffect(() => {
    if (!readyMachines.classic || allReady) return;
    const timer = setTimeout(() => setClassicGraceElapsed(true), 1200);
    return () => clearTimeout(timer);
  }, [readyMachines.classic, allReady]);

  const canPaint = readyMachines.classic && (allReady || classicGraceElapsed);

  useEffect(() => {
    if (!glElement) return;

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };

    glElement.addEventListener('webglcontextlost', handleContextLost);
    glElement.addEventListener('webglcontextrestored', handleContextRestored);
    return () => {
      glElement.removeEventListener('webglcontextlost', handleContextLost);
      glElement.removeEventListener('webglcontextrestored', handleContextRestored);
    };
  }, [glElement]);

  return (
    <div className="absolute inset-0 h-full w-full bg-[radial-gradient(circle_at_50%_38%,#292524_0%,#0c0c0f_72%)]">
      <CanvasErrorBoundary>
        <Canvas
          shadows
          dpr={[1, 1.5]}
          camera={{ position: initial.pos, fov: 38, near: 0.02, far: 10 }}
          gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.28 }}
          onCreated={({ gl }) => setGlElement(gl.domElement)}
        >
        <color attach="background" args={['#0c0c0f']} />
        <fog attach="fog" args={['#0c0c0f', 3.0, 7.0]} />

        {/* Procedural Studio IBL Environment (Windows-safe: resolution 256, frames 1) */}
        <Environment resolution={256} frames={1} environmentIntensity={1.05}>
          <group rotation={[-Math.PI / 3, 0, 0]}>
            <Lightformer
              form="rect"
              intensity={2.6}
              color="#fff4e0"
              scale={[5, 2, 1]}
              position={[0, 3, 2]}
            />
            <Lightformer
              form="rect"
              intensity={1.8}
              color="#fde68a"
              scale={[3.5, 1.5, 1]}
              position={[3, 1.5, 2]}
              target={[0, 0, 0]}
            />
            <Lightformer
              form="rect"
              intensity={1.5}
              color="#bfdbfe"
              scale={[3.5, 2, 1]}
              position={[-3, 1.5, -2]}
              target={[0, 0, 0]}
            />
            <Lightformer
              form="ring"
              intensity={1.4}
              color="#ffffff"
              scale={3.0}
              position={[0, 4, 0]}
              rotation={[Math.PI / 2, 0, 0]}
            />
          </group>
        </Environment>

        {/* Studio Lighting covering side-by-side machines */}
        <ambientLight intensity={0.75} color="#f5e9d7" />
        <hemisphereLight args={['#fff5e4', '#27272a', 0.95]} />

        <directionalLight
          position={[0.45, 0.85, 0.55]}
          intensity={3.2}
          color="#fff1d6"
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-camera-near={0.1}
          shadow-camera-far={3.4}
          shadow-camera-left={-1.25}
          shadow-camera-right={1.25}
          shadow-camera-top={0.65}
          shadow-camera-bottom={-0.65}
          shadow-bias={-0.0005}
        />

        <directionalLight position={[-0.65, 0.45, -0.45]} intensity={1.6} color="#93c5fd" />
        <pointLight position={[0, 0.24, 0.54]} intensity={1.25} color="#fde68a" />

        {/* Desk Surface */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.072, 0]} receiveShadow>
          <planeGeometry args={[4, 4]} />
          <meshStandardMaterial color="#0c0c0e" roughness={0.85} metalness={0.1} />
        </mesh>

        <ContactShadows
          position={[0, -0.07, 0]}
          frames={1}
          resolution={256}
          opacity={0.72}
          scale={3.0}
          blur={2.1}
          far={0.35}
        />

        {/* Side-by-side four-generation staging: Classic ZK (-0.68), ENIGMA II (-0.30), ENIGMA Q (+0.15), ENIGMA ∞ (+0.67) */}
        <Suspense fallback={null}>
          <EnigmaRig position={[CLASSIC_X, 0, 0]} onReady={onClassicReady} />
        </Suspense>
        <Suspense fallback={null}>
          <EnigmaIIRig position={[ENIGMA_II_X, 0, 0]} onReady={onIIReady} />
        </Suspense>
        <Suspense fallback={null}>
          <QuantumRig position={[ENIGMA_Q_X, 0, 0]} onReady={onQReady} />
        </Suspense>
        <Suspense fallback={null}>
          <InfinityRig position={[ENIGMA_INFINITY_X, 0, 0]} onReady={onInfReady} />
        </Suspense>
        <CameraRig />
        <FirstFrameGate active={canPaint} onPainted={onPainted} />

        <EffectComposer multisampling={0} enableNormalPass={false}>
          <Bloom
            luminanceThreshold={1.0}
            mipmapBlur
            intensity={1.15}
          />
        </EffectComposer>
      </Canvas>
      </CanvasErrorBoundary>

      <SceneLoadingOverlay readyMachines={readyMachines} scenePainted={scenePainted} />

      {contextLost ? (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090A0D]/80 px-4 backdrop-blur-sm">
          <div className="instrument-chassis instrument-chassis-rule max-w-sm space-y-2.5 p-4 text-xs">
            <h2 className="font-semibold tracking-[0.06em] text-[var(--ink-primary)] uppercase">
              WebGL Context Interrupted
            </h2>
            <p className="text-[var(--ink-secondary)]">
              The browser reset the 3D GPU context. Reload to restore the four-generation hardware bench.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-[4px] border border-[var(--era-accent)] bg-[var(--era-accent)] px-3 py-1.5 text-xs font-semibold text-[#090A0D]"
            >
              Reload Workstation
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
