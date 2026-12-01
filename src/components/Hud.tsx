import {
  Atom,
  Camera,
  Cpu,
  Eye,
  EyeOff,
  Infinity as InfinityIcon,
  KeyRound,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Shield,
  Sparkles,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useState } from 'react';
import { useEnigmaInfinityStore } from '../store/useEnigmaInfinityStore';
import { useEnigmaIIStore } from '../store/useEnigmaIIStore';
import { type CameraPreset, type MachineId, useEnigmaStore } from '../store/useEnigmaStore';
import { useQuantumStore } from '../store/useQuantumStore';
import { DecryptPanel } from './DecryptPanel';
import { EncryptPanel } from './EncryptPanel';
import { EnigmaIIPanel } from './EnigmaIIPanel';
import { InfinityExperimentPanel } from './InfinityExperimentPanel';
import { InfinityGuides } from './InfinityGuides';
import { InfinityInspector } from './InfinityInspector';
import { QuantumExperimentPanel } from './QuantumExperimentPanel';
import { QuantumGuides } from './QuantumGuides';
import { QuantumInspector } from './QuantumInspector';
import { ZkInspector } from './ZkInspector';

const LEGACY_CAMERA_BUTTONS: { id: CameraPreset; label: string }[] = [
  { id: 'overview', label: 'Family' },
  { id: 'classic', label: 'Classic' },
  { id: 'enigmaII', label: 'ENIGMA II' },
  { id: 'rotors', label: 'Rotors' },
  { id: 'plugboard', label: 'Plugboard' },
  { id: 'aesEngine', label: 'AES Engine' },
  { id: 'ghash', label: 'GHASH' },
];

const QUANTUM_CAMERA_BUTTONS: { id: CameraPreset; label: string }[] = [
  { id: 'familyOverview', label: 'Family' },
  { id: 'qHero', label: 'Hero 3/4' },
  { id: 'qGantry', label: 'Gantry' },
  { id: 'qBloch', label: 'Bloch' },
  { id: 'qControls', label: 'Controls' },
  { id: 'qInstruments', label: 'Instruments' },
  { id: 'qTopDown', label: 'Top' },
];

const INFINITY_CAMERA_BUTTONS: { id: CameraPreset; label: string }[] = [
  { id: 'familyOverview', label: 'Family' },
  { id: 'infHero', label: 'Hero 3/4' },
  { id: 'infLattice', label: 'Lattice' },
  { id: 'infPolynomial', label: 'Poly' },
  { id: 'infMatrix', label: 'Matrix' },
  { id: 'infPatchbay', label: 'Patchbay' },
  { id: 'infSignature', label: 'Sig Stamp' },
  { id: 'infTelemetry', label: 'Telemetry' },
  { id: 'infTopDown', label: 'Top' },
];

export function Hud() {
  const activeMachine = useEnigmaStore((s) => s.activeMachine);
  const setActiveMachine = useEnigmaStore((s) => s.setActiveMachine);
  const mode = useEnigmaStore((s) => s.mode);
  const setMode = useEnigmaStore((s) => s.setMode);
  const cameraPreset = useEnigmaStore((s) => s.cameraPreset);
  const setCameraPreset = useEnigmaStore((s) => s.setCameraPreset);
  const isMuted = useEnigmaStore((s) => s.isMuted);
  const toggleMute = useEnigmaStore((s) => s.toggleMute);
  const isInspectorOpen = useEnigmaStore((s) => s.isInspectorOpen);
  const toggleInspector = useEnigmaStore((s) => s.toggleInspector);
  const keyConfig = useEnigmaStore((s) => s.keyConfig);
  const livePositions = useEnigmaStore((s) => s.livePositions);
  const syncLiveToKey = useEnigmaStore((s) => s.syncLiveToKey);
  const lastCipherTrace = useEnigmaStore((s) => s.lastCipherTrace);
  const activeLamp = useEnigmaStore((s) => s.activeLamp);
  const pendingPlugSocket = useEnigmaStore((s) => s.pendingPlugSocket);

  const iiRotorPositions = useEnigmaIIStore((s) => s.rotorPositions);
  const iiActiveLamp = useEnigmaIIStore((s) => s.activeLamp);
  const iiPendingPlugSocket = useEnigmaIIStore((s) => s.pendingPlugSocket);
  const iiCipherTrace = useEnigmaIIStore((s) => s.lastCipherTrace);
  const iiCurrentRound = useEnigmaIIStore((s) => s.currentRound);
  const iiAuthStatus = useEnigmaIIStore((s) => s.authStatus);

  const qStatus = useQuantumStore((s) => s.status);
  const qScenario = useQuantumStore((s) => s.scenario);
  const qEveEnabled = useQuantumStore((s) => s.eveEnabled);
  const qNoise = useQuantumStore((s) => s.channelNoise);
  const qExperiment = useQuantumStore((s) => s.experiment);
  const qActiveLamp = useQuantumStore((s) => s.activeLamp);
  const qPendingPlugSocket = useQuantumStore((s) => s.pendingPlugSocket);
  const qInspectorOpen = useQuantumStore((s) => s.isInspectorOpen);
  const toggleQInspector = useQuantumStore((s) => s.toggleInspector);
  const qReducedMotion = useQuantumStore((s) => s.reducedMotion);
  const setQReducedMotion = useQuantumStore((s) => s.setReducedMotion);

  const [panelCollapsed, setPanelCollapsed] = useState(false);
  const infScenario = useEnigmaInfinityStore((s) => s.scenario);
  const infWorkflowStage = useEnigmaInfinityStore((s) => s.workflowStage);
  const infKemParam = useEnigmaInfinityStore((s) => s.kemParamId);
  const infDsaParam = useEnigmaInfinityStore((s) => s.dsaParamId);
  const infActiveLamp = useEnigmaInfinityStore((s) => s.activeLamp);
  const infRecoveredMessage = useEnigmaInfinityStore((s) => s.demoResult.recoveredMessage);
  const infLiveCipherMode = useEnigmaInfinityStore((s) => s.liveCipherMode);
  const infLiveCipherStream = useEnigmaInfinityStore((s) => s.liveCipherStream);
  const infPendingPatch = useEnigmaInfinityStore((s) => s.pendingPatchSocket);
  const cancelInfPendingPatch = useEnigmaInfinityStore((s) => s.cancelPendingPatch);
  const infTamperEnabled = useEnigmaInfinityStore((s) => s.tamperEnabled);
  const infInspectorOpen = useEnigmaInfinityStore((s) => s.isInspectorOpen);
  const toggleInfInspector = useEnigmaInfinityStore((s) => s.toggleInspector);
  const infReducedMotion = useEnigmaInfinityStore((s) => s.reducedMotion);
  const setInfReducedMotion = useEnigmaInfinityStore((s) => s.setReducedMotion);

  const handleSelectMachine = (machine: MachineId) => {
    setActiveMachine(machine);
    setCameraPreset(
      machine === 'enigma_infinity'
        ? 'infHero'
        : machine === 'enigma_q'
          ? 'qHero'
          : machine === 'enigma_ii'
            ? 'enigmaII'
            : 'classic'
    );
  };

  const activeCameraButtons =
    activeMachine === 'enigma_infinity'
      ? INFINITY_CAMERA_BUTTONS
      : activeMachine === 'enigma_q'
        ? QUANTUM_CAMERA_BUTTONS
        : LEGACY_CAMERA_BUTTONS;

  const isOutOfSync =
    livePositions[0] !== keyConfig.positions[0] ||
    livePositions[1] !== keyConfig.positions[1] ||
    livePositions[2] !== keyConfig.positions[2];

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Bar */}
      <header className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-950/75 px-4 py-2.5 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
            <Shield className="h-4.5 w-4.5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold tracking-wider text-zinc-100 uppercase">
                Enigma ZK
              </h1>
              <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-amber-300 uppercase">
                AES-256-GCM
              </span>
            </div>
            <p className="text-[11px] text-zinc-400">
              Client-Side Mechanical Zero-Knowledge Secret Sharer
            </p>
          </div>
        </div>

        {/* Machine & Mode Switcher */}
        <div className="flex max-w-full flex-wrap items-center gap-2">
          <div className="flex max-w-full flex-wrap items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900/80 p-1">
            <button
              type="button"
              onClick={() => handleSelectMachine('classic')}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition sm:px-3 ${
                activeMachine === 'classic'
                  ? 'bg-zinc-700 text-zinc-100 shadow'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Shield className="h-3.5 w-3.5" />
              Classic ZK
            </button>
            <button
              type="button"
              onClick={() => handleSelectMachine('enigma_ii')}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition sm:px-3 ${
                activeMachine === 'enigma_ii'
                  ? 'bg-amber-500 text-zinc-950 shadow'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Cpu className="h-3.5 w-3.5" />
              ENIGMA II
            </button>
            <button
              type="button"
              onClick={() => handleSelectMachine('enigma_q')}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition sm:px-3 ${
                activeMachine === 'enigma_q'
                  ? 'bg-cyan-500 text-zinc-950 shadow'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Atom className="h-3.5 w-3.5" />
              ENIGMA Q
            </button>
            <button
              type="button"
              onClick={() => handleSelectMachine('enigma_infinity')}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition sm:px-3 ${
                activeMachine === 'enigma_infinity'
                  ? 'bg-violet-500 text-zinc-950 shadow'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <InfinityIcon className="h-3.5 w-3.5" />
              ENIGMA ∞
            </button>
          </div>

          {activeMachine === 'classic' ? (
            <div className="flex items-center rounded-xl border border-zinc-800 bg-zinc-900/80 p-1">
              <button
                type="button"
                onClick={() => setMode('encrypt')}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  mode === 'encrypt'
                    ? 'bg-amber-500 text-zinc-950 shadow'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Lock className="h-3.5 w-3.5" />
                Encrypt
              </button>
              <button
                type="button"
                onClick={() => setMode('decrypt')}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  mode === 'decrypt'
                    ? 'bg-emerald-500 text-zinc-950 shadow'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Unlock className="h-3.5 w-3.5" />
                Decrypt
              </button>
            </div>
          ) : null}
        </div>

        {/* Camera Presets & Utilities */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900/70 p-1">
            <Camera className="mx-1.5 h-3.5 w-3.5 text-zinc-500" />
            {activeCameraButtons.map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setCameraPreset(btn.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  cameraPreset === btn.id
                    ? 'bg-zinc-700 text-zinc-100'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          {activeMachine === 'classic' && isOutOfSync ? (
            <button
              type="button"
              onClick={syncLiveToKey}
              title="Reset live stepped rotors back to the starting Key Position"
              className="flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-300 transition hover:bg-amber-500/25"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Sync ({livePositions.join('')} → {keyConfig.positions.join('')})
            </button>
          ) : null}

          <button
            type="button"
            onClick={toggleMute}
            title={isMuted ? 'Unmute mechanical foley' : 'Mute mechanical foley'}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900/80 text-zinc-300 transition hover:border-zinc-700 hover:text-zinc-100"
          >
            {isMuted ? <VolumeX className="h-4 w-4 text-zinc-500" /> : <Volume2 className="h-4 w-4" />}
          </button>

          {activeMachine === 'classic' ? (
            <button
              type="button"
              onClick={toggleInspector}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                isInspectorOpen
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                  : 'border-zinc-800 bg-zinc-900/80 text-zinc-300 hover:border-zinc-700 hover:text-zinc-100'
              }`}
            >
              {isInspectorOpen ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              ZK Inspector
            </button>
          ) : activeMachine === 'enigma_q' ? (
            <>
              <button
                type="button"
                onClick={() => setQReducedMotion(!qReducedMotion)}
                title="Toggle reduced photon animation"
                className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
                  qReducedMotion
                    ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                    : 'border-zinc-800 bg-zinc-900/80 text-zinc-300 hover:border-zinc-700 hover:text-zinc-100'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {qReducedMotion ? 'Motion: Reduced' : 'Motion: Full'}
              </button>
              <button
                type="button"
                onClick={toggleQInspector}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                  qInspectorOpen
                    ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                    : 'border-zinc-800 bg-zinc-900/80 text-zinc-300 hover:border-zinc-700 hover:text-zinc-100'
                }`}
              >
                {qInspectorOpen ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                Q Inspector
              </button>
            </>
          ) : activeMachine === 'enigma_infinity' ? (
            <>
              <button
                type="button"
                onClick={() => setPanelCollapsed((v) => !v)}
                title={panelCollapsed ? 'Show Infinity panels' : 'Hide panels for clear 3D view'}
                className="flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900/80 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-violet-500/40"
              >
                {panelCollapsed ? <PanelLeftOpen className="h-3.5 w-3.5" /> : <PanelLeftClose className="h-3.5 w-3.5" />}
                {panelCollapsed ? 'Panels' : 'Clear View'}
              </button>
              <button
                type="button"
                onClick={() => setInfReducedMotion(!infReducedMotion)}
                className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
                  infReducedMotion
                    ? 'border-violet-500/40 bg-violet-500/15 text-violet-300'
                    : 'border-zinc-800 bg-zinc-900/80 text-zinc-300 hover:border-zinc-700 hover:text-zinc-100'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {infReducedMotion ? 'Motion: Reduced' : 'Motion: Full'}
              </button>
              <button
                type="button"
                onClick={toggleInfInspector}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                  infInspectorOpen
                    ? 'border-violet-500/40 bg-violet-500/15 text-violet-300'
                    : 'border-zinc-800 bg-zinc-900/80 text-zinc-300 hover:border-zinc-700 hover:text-zinc-100'
                }`}
              >
                {infInspectorOpen ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                ∞ Inspector
              </button>
            </>
          ) : null}
        </div>
      </header>

      {/* Main Content Area: Left Panel + Right Inspector */}
      <div className="my-3 flex min-h-0 flex-1 items-start justify-between gap-4">
        {!panelCollapsed ? (
          <div className="pointer-events-auto max-h-full w-full max-w-md space-y-3 overflow-y-auto pr-1">
            {activeMachine === 'enigma_infinity' ? (
              <InfinityExperimentPanel />
            ) : activeMachine === 'enigma_q' ? (
              <QuantumExperimentPanel />
            ) : activeMachine === 'enigma_ii' ? (
              <EnigmaIIPanel />
            ) : mode === 'encrypt' ? (
              <EncryptPanel />
            ) : (
              <DecryptPanel />
            )}
            {activeMachine === 'classic' && isInspectorOpen ? (
              <div className="lg:hidden">
                <ZkInspector />
              </div>
            ) : null}
            {activeMachine === 'enigma_q' && qInspectorOpen ? (
              <div className="space-y-3 lg:hidden">
                <QuantumGuides />
                <QuantumInspector />
              </div>
            ) : null}
            {activeMachine === 'enigma_infinity' && infInspectorOpen ? (
              <div className="space-y-3 lg:hidden">
                <InfinityGuides />
                <InfinityInspector />
              </div>
            ) : null}
          </div>
        ) : (
          <div />
        )}

        {activeMachine === 'classic' && isInspectorOpen ? (
          <div className="pointer-events-auto hidden max-h-full w-full max-w-sm overflow-y-auto lg:block">
            <ZkInspector />
          </div>
        ) : activeMachine === 'enigma_q' && qInspectorOpen ? (
          <div className="pointer-events-auto hidden max-h-full w-full max-w-xs space-y-3 overflow-y-auto lg:block">
            <QuantumGuides />
            <QuantumInspector />
          </div>
        ) : activeMachine === 'enigma_infinity' && infInspectorOpen && !panelCollapsed ? (
          <div className="pointer-events-auto hidden max-h-full w-full max-w-xs space-y-3 overflow-y-auto lg:block">
            <InfinityGuides />
            <InfinityInspector />
          </div>
        ) : null}
      </div>

      {/* Bottom Live Mechanical Status Strip */}
      <footer className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-950/70 px-4 py-2 text-xs text-zinc-400 backdrop-blur-xl">
        <div className="flex flex-wrap items-center gap-4">
          {activeMachine === 'enigma_infinity' ? (
            <>
              <span className="flex items-center gap-1.5 font-mono text-violet-300">
                <InfinityIcon className="h-3.5 w-3.5" />
                ENIGMA ∞ · Scenario {infScenario} ({infWorkflowStage.toUpperCase()})
              </span>
              <span className="font-mono text-zinc-300">
                {infKemParam} · {infDsaParam} ·{' '}
                <strong className={infTamperEnabled ? 'text-red-400' : 'text-violet-300'}>
                  TAMPER:{infTamperEnabled ? 'ON' : 'OFF'}
                </strong>
              </span>
              {infPendingPatch ? (
                <button
                  type="button"
                  onClick={cancelInfPendingPatch}
                  title="Cancel pending patch selection (Esc or right-click)"
                  className="rounded-md border border-violet-500/50 bg-violet-500/20 px-2 py-0.5 font-mono text-violet-200 transition hover:border-red-400/60 hover:bg-red-500/20 hover:text-red-200"
                >
                  Select destination for [{infPendingPatch}] · Cancel (Esc) ×
                </button>
              ) : null}
              {infActiveLamp ? (
                <span className="rounded-md border border-violet-400/50 bg-violet-500/20 px-2 py-0.5 font-mono text-violet-200">
                  LAMP: {infActiveLamp}
                </span>
              ) : null}
            </>
          ) : activeMachine === 'enigma_q' ? (
            <>
              <span className="flex items-center gap-1.5 font-mono text-cyan-300">
                <Atom className="h-3.5 w-3.5" />
                ENIGMA Q · Scenario {qScenario} ({qStatus.replace('_', ' ')})
              </span>
              <span className="font-mono text-zinc-300">
                EVE: <strong className={qEveEnabled ? 'text-red-400' : 'text-cyan-300'}>{qEveEnabled ? 'ON' : 'OFF'}</strong>
                {' · '}NOISE: <strong className="text-sky-300">{(qNoise * 100).toFixed(0)}%</strong>
              </span>
              {qPendingPlugSocket ? (
                <span className="rounded-md border border-cyan-500/40 bg-cyan-500/15 px-2 py-0.5 font-mono text-cyan-300">
                  Select second classical patch socket for [{qPendingPlugSocket}]
                </span>
              ) : (
                <span className="hidden text-zinc-500 sm:inline">
                  Tip: A–Z keys type AES message (Auto) or stream 5-bit photons (Manual).
                </span>
              )}
            </>
          ) : activeMachine === 'enigma_ii' ? (
            <>
              <span className="flex items-center gap-1.5 font-mono text-amber-300">
                <Cpu className="h-3.5 w-3.5" />
                ENIGMA II · AES-256-GCM (R{iiCurrentRound}/14 · {iiAuthStatus})
              </span>
              <span className="font-mono text-zinc-400">
                SELECTORS: <strong className="text-zinc-100">{iiRotorPositions.join(' ')}</strong>
              </span>
              {iiPendingPlugSocket ? (
                <span className="rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-mono text-amber-300">
                  Select second socket to pair with [{iiPendingPlugSocket}]
                </span>
              ) : null}
            </>
          ) : (
            <>
              <span className="flex items-center gap-1.5 font-mono text-zinc-300">
                <KeyRound className="h-3.5 w-3.5 text-amber-400" />
                KEY: <strong className="text-amber-300">{keyConfig.rotors.join('-')}</strong>{' '}
                [{keyConfig.positions.join(' ')}]
              </span>
              <span className="font-mono text-zinc-400">
                LIVE ROTORS:{' '}
                <strong className="text-zinc-100">{livePositions.join(' ')}</strong>
              </span>
              {pendingPlugSocket ? (
                <span className="rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-mono text-amber-300">
                  Select second socket to pair with [{pendingPlugSocket}]
                </span>
              ) : (
                <span className="hidden text-zinc-500 sm:inline">
                  Tip: Type A–Z or click 3D keys, rotors (Shift+click back), and front sockets.
                </span>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-3 font-mono">
          {activeMachine === 'enigma_q' ? (
            <>
              {qActiveLamp ? (
                <span className="rounded-md border border-cyan-400/50 bg-cyan-500/20 px-2 py-0.5 text-cyan-300 shadow-[0_0_12px_rgba(84,223,255,0.35)]">
                  LAMP: {qActiveLamp}
                </span>
              ) : null}
              {qExperiment && qExperiment.estimation.qber !== null ? (
                <span
                  className={`rounded-md border px-2 py-0.5 ${
                    qExperiment.estimation.status === 'aborted'
                      ? 'border-red-400/50 bg-red-500/20 text-red-300'
                      : 'border-cyan-400/50 bg-cyan-500/20 text-cyan-300'
                  }`}
                >
                  QBER: {(qExperiment.estimation.qber * 100).toFixed(1)}%
                </span>
              ) : null}
              {qExperiment ? (
                <span className="max-w-[220px] truncate text-zinc-400">
                  SECRET:{' '}
                  <span className="text-zinc-200">
                    {qExperiment.privacy.estimatedSecretBits} bits (
                    {qExperiment.privacy.extractedBits.length} out)
                  </span>
                </span>
              ) : null}
            </>
          ) : activeMachine === 'enigma_infinity' ? (
            <>
              {infActiveLamp ? (
                <span
                  className={`rounded-md border px-2 py-0.5 ${
                    infLiveCipherMode
                      ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.35)]'
                      : 'border-violet-400/50 bg-violet-500/20 text-violet-300 shadow-[0_0_12px_rgba(167,139,250,0.35)]'
                  }`}
                >
                  LAMP: {infActiveLamp}
                </span>
              ) : null}
              {infLiveCipherMode && infLiveCipherStream ? (
                <span className="max-w-[220px] truncate text-zinc-400">
                  CIPHER: <span className="text-cyan-300">{infLiveCipherStream}</span>
                </span>
              ) : null}
              {infRecoveredMessage ? (
                <span className="max-w-[220px] truncate text-zinc-400">
                  MSG: <span className="text-emerald-300">{infRecoveredMessage}</span>
                </span>
              ) : null}
            </>
          ) : (
            <>
              {(activeMachine === 'enigma_ii' ? iiActiveLamp : activeLamp) ? (
                <span className="rounded-md border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.35)]">
                  LAMP: {activeMachine === 'enigma_ii' ? iiActiveLamp : activeLamp}
                </span>
              ) : null}
              {(activeMachine === 'enigma_ii' ? iiCipherTrace : lastCipherTrace) ? (
                <span className="max-w-[220px] truncate text-zinc-400">
                  STREAM:{' '}
                  <span className="text-zinc-200">
                    {activeMachine === 'enigma_ii' ? iiCipherTrace : lastCipherTrace}
                  </span>
                </span>
              ) : null}
            </>
          )}
        </div>
      </footer>
    </div>
  );
}
