import {
  Atom,
  Camera,
  Cpu,
  Eye,
  EyeOff,
  HelpCircle,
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
  X,
} from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { useEnigmaInfinityStore } from '../store/useEnigmaInfinityStore';
import { useEnigmaIIStore } from '../store/useEnigmaIIStore';
import { type AppMode, type CameraPreset, type MachineId, useEnigmaStore } from '../store/useEnigmaStore';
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
import { InstrumentButton, SegmentedControl, type SegmentedOption } from './ui/InstrumentPrimitives';
import { InstrumentToasts, pushToast } from './ui/InstrumentToasts';

interface MachineHeaderMeta {
  title: string;
  protocol: string;
  icon: ReactNode;
}

const MACHINE_META: Record<MachineId, MachineHeaderMeta> = {
  classic: {
    title: 'Classic ENIGMA ZK',
    protocol: 'PBKDF2 · AES-GCM',
    icon: <Shield className="h-4 w-4 text-[var(--era-accent)]" />,
  },
  enigma_ii: {
    title: 'ENIGMA II',
    protocol: 'AES-256-GCM · 14R',
    icon: <Cpu className="h-4 w-4 text-[var(--era-accent)]" />,
  },
  enigma_q: {
    title: 'ENIGMA Q',
    protocol: 'BB84 QKD · 11%',
    icon: <Atom className="h-4 w-4 text-[var(--era-accent)]" />,
  },
  enigma_infinity: {
    title: 'ENIGMA ∞',
    protocol: 'FIPS 203 · 204',
    icon: <InfinityIcon className="h-4 w-4 text-[var(--era-accent)]" />,
  },
};

const MACHINE_OPTIONS: readonly SegmentedOption<MachineId>[] = [
  { value: 'classic', label: 'Classic ZK', dotColor: '#E2A43B' },
  { value: 'enigma_ii', label: 'ENIGMA II', dotColor: '#E2A43B' },
  { value: 'enigma_q', label: 'ENIGMA Q', dotColor: '#38C6D9' },
  { value: 'enigma_infinity', label: 'ENIGMA ∞', dotColor: '#9D7BFF' },
];

const CLASSIC_MODE_OPTIONS: readonly SegmentedOption<AppMode>[] = [
  {
    value: 'encrypt',
    label: (
      <>
        <Lock className="h-3.5 w-3.5" />
        Encrypt
      </>
    ),
  },
  {
    value: 'decrypt',
    label: (
      <>
        <Unlock className="h-3.5 w-3.5" />
        Decrypt
      </>
    ),
  },
];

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
  const [helpOpen, setHelpOpen] = useState(false);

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

  const toggleClearView = () => {
    setPanelCollapsed((prev) => {
      const next = !prev;
      if (next) {
        pushToast({
          title: 'Clear View active',
          detail: 'Press \\ to restore panels',
          tone: 'active',
        });
      }
      return next;
    });
  };

  // Universal Clear View toggle via Backslash (`\`) + Escape to close shortcuts popover
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;

      if (e.key === 'Escape' && helpOpen) {
        e.preventDefault();
        setHelpOpen(false);
        return;
      }

      if (e.key !== '\\') return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      e.preventDefault();
      toggleClearView();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [helpOpen]);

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

  const meta = MACHINE_META[activeMachine];

  const inspectorOpen =
    activeMachine === 'classic'
      ? isInspectorOpen
      : activeMachine === 'enigma_q'
        ? qInspectorOpen
        : activeMachine === 'enigma_infinity'
          ? infInspectorOpen
          : false;

  const inspectorLabel =
    activeMachine === 'classic'
      ? 'ZK Inspector'
      : activeMachine === 'enigma_q'
        ? 'Q Inspector'
        : '∞ Inspector';

  const handleToggleInspector = () => {
    if (activeMachine === 'classic') toggleInspector();
    else if (activeMachine === 'enigma_q') toggleQInspector();
    else if (activeMachine === 'enigma_infinity') toggleInfInspector();
  };

  const activeReducedMotion =
    activeMachine === 'enigma_q'
      ? qReducedMotion
      : activeMachine === 'enigma_infinity'
        ? infReducedMotion
        : false;

  const handleToggleReducedMotion = () => {
    if (activeMachine === 'enigma_q') setQReducedMotion(!qReducedMotion);
    else if (activeMachine === 'enigma_infinity') setInfReducedMotion(!infReducedMotion);
  };

  return (
    <div
      data-era={activeMachine}
      className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-3.5"
    >
      {/* Single-Row Top Instrument Rail */}
      <header className="instrument-chassis instrument-chassis-rule pointer-events-auto flex min-h-[46px] flex-wrap items-center justify-between gap-2 px-3 py-1.5">
        {/* Dynamic Active Era Identity */}
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] border border-[var(--era-accent-border)] bg-[var(--era-accent-soft)]">
            {meta.icon}
          </div>
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="truncate text-[13px] font-semibold tracking-[0.05em] text-[var(--ink-primary)] uppercase">
              {meta.title}
            </h1>
            <span className="hidden shrink-0 whitespace-nowrap rounded-[3px] border border-[var(--era-accent-border)] bg-[var(--era-accent-soft)] px-1.5 py-0.5 font-mono text-[10px] font-medium tracking-[0.04em] text-[var(--ink-primary)] uppercase sm:inline-flex">
              {meta.protocol}
            </span>
          </div>
        </div>

        {/* 4-Generation Machine Switcher */}
        <div className="order-3 flex w-full justify-center lg:order-none lg:w-auto">
          <SegmentedControl
            options={MACHINE_OPTIONS}
            value={activeMachine}
            onChange={handleSelectMachine}
            ariaLabel="Active ENIGMA generation"
            accentActive
          />
        </div>

        {/* Global Workstation Utilities */}
        <div className="flex items-center gap-1.5">
          {activeMachine === 'classic' && isOutOfSync ? (
            <InstrumentButton
              variant="secondary"
              size="sm"
              active
              onClick={syncLiveToKey}
              title="Reset live stepped rotors back to starting Key Position"
              aria-label={`Sync live rotors from ${livePositions.join('')} to ${keyConfig.positions.join('')}`}
              className="font-mono tabular-nums"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                Sync {livePositions.join('')}→{keyConfig.positions.join('')}
              </span>
            </InstrumentButton>
          ) : null}

          <InstrumentButton
            variant="ghost"
            size="sm"
            active={panelCollapsed}
            onClick={toggleClearView}
            aria-pressed={panelCollapsed}
            aria-label={panelCollapsed ? 'Show workstation panels (\\)' : 'Hide panels for clear 3D view (\\)'}
            title="Toggle Clear View (\)"
          >
            {panelCollapsed ? (
              <PanelLeftOpen className="h-3.5 w-3.5" />
            ) : (
              <PanelLeftClose className="h-3.5 w-3.5" />
            )}
            <span className="hidden md:inline">{panelCollapsed ? 'Panels' : 'Clear View'}</span>
          </InstrumentButton>

          <InstrumentButton
            variant="ghost"
            size="icon"
            active={isMuted}
            onClick={toggleMute}
            aria-pressed={isMuted}
            aria-label={isMuted ? 'Unmute mechanical foley' : 'Mute mechanical foley'}
            title={isMuted ? 'Unmute mechanical foley' : 'Mute mechanical foley'}
          >
            {isMuted ? (
              <VolumeX className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
          </InstrumentButton>

          {activeMachine === 'enigma_q' || activeMachine === 'enigma_infinity' ? (
            <InstrumentButton
              variant="ghost"
              size="sm"
              active={activeReducedMotion}
              onClick={handleToggleReducedMotion}
              aria-pressed={activeReducedMotion}
              aria-label={
                activeReducedMotion
                  ? 'Reduced motion enabled; click to enable full motion'
                  : 'Full motion enabled; click to reduce motion'
              }
              title="Toggle reduced scene animation"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">
                {activeReducedMotion ? 'Reduced' : 'Motion'}
              </span>
            </InstrumentButton>
          ) : null}

          {activeMachine !== 'enigma_ii' ? (
            <InstrumentButton
              variant="ghost"
              size="sm"
              active={inspectorOpen}
              onClick={handleToggleInspector}
              aria-pressed={inspectorOpen}
              aria-label={`Toggle ${inspectorLabel}`}
            >
              {inspectorOpen ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">{inspectorLabel}</span>
            </InstrumentButton>
          ) : null}

          <InstrumentButton
            variant="ghost"
            size="icon"
            active={helpOpen}
            onClick={() => setHelpOpen((v) => !v)}
            aria-expanded={helpOpen}
            aria-label="Controls and keyboard shortcuts"
            title="Controls & shortcuts (?)"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </InstrumentButton>
        </div>
      </header>

      {/* Compact Controls & Keyboard Shortcuts Popover */}
      {helpOpen ? (
        <div
          role="dialog"
          aria-label="Workstation controls and keyboard shortcuts"
          className="instrument-chassis instrument-chassis-rule pointer-events-auto absolute top-16 right-3 z-30 w-72 space-y-2 p-3 text-[11px] sm:right-4"
        >
          <div className="flex items-center justify-between border-b border-[var(--hairline)] pb-1.5">
            <span className="font-semibold tracking-[0.06em] text-[var(--ink-primary)] uppercase">
              3D Controls &amp; Shortcuts
            </span>
            <button
              type="button"
              onClick={() => setHelpOpen(false)}
              aria-label="Close shortcuts popover"
              className="rounded-[3px] p-0.5 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="space-y-1.5 font-mono text-[10px]">
            <div className="flex justify-between gap-2">
              <span className="text-[var(--ink-secondary)]">Type cipher keys</span>
              <span className="text-[var(--era-accent)]">A – Z</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--ink-secondary)]">Step 3D rotor forward / back</span>
              <span className="text-[var(--era-accent)]">Click / Shift+Click</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--ink-secondary)]">Patch 3D sockets</span>
              <span className="text-[var(--era-accent)]">Click 2 Sockets</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--ink-secondary)]">Toggle Clear View</span>
              <span className="text-[var(--era-accent)]">\ (Backslash)</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--ink-secondary)]">Cancel patch / close</span>
              <span className="text-[var(--era-accent)]">Esc</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--ink-secondary)]">Orbit / Zoom bench</span>
              <span className="text-[var(--era-accent)]">Drag / Scroll</span>
            </div>
          </div>
        </div>
      ) : null}

      {/* Main Content Area: Left Instrument Dock + Right Inspector Drawer */}
      <div className="my-2.5 flex min-h-0 flex-1 items-start justify-between gap-3">
        {!panelCollapsed ? (
          <div className="pointer-events-auto max-h-full w-full max-w-[360px] space-y-2.5 overflow-y-auto pr-0.5">
            {activeMachine === 'classic' ? (
              <div className="instrument-chassis p-1.5">
                <SegmentedControl
                  options={CLASSIC_MODE_OPTIONS}
                  value={mode}
                  onChange={setMode}
                  ariaLabel="Classic ENIGMA ZK operation mode"
                  size="md"
                  fullWidth
                  accentActive
                />
              </div>
            ) : null}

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
              <div className="space-y-2.5 lg:hidden">
                <QuantumGuides />
                <QuantumInspector />
              </div>
            ) : null}
            {activeMachine === 'enigma_infinity' && infInspectorOpen ? (
              <div className="space-y-2.5 lg:hidden">
                <InfinityGuides />
                <InfinityInspector />
              </div>
            ) : null}
          </div>
        ) : (
          <div />
        )}

        {!panelCollapsed && activeMachine === 'classic' && isInspectorOpen ? (
          <div className="pointer-events-auto hidden max-h-full w-full max-w-[332px] overflow-y-auto lg:block">
            <ZkInspector />
          </div>
        ) : !panelCollapsed && activeMachine === 'enigma_q' && qInspectorOpen ? (
          <div className="pointer-events-auto hidden max-h-full w-full max-w-[332px] space-y-2.5 overflow-y-auto lg:block">
            <QuantumGuides />
            <QuantumInspector />
          </div>
        ) : !panelCollapsed && activeMachine === 'enigma_infinity' && infInspectorOpen ? (
          <div className="pointer-events-auto hidden max-h-full w-full max-w-[332px] space-y-2.5 overflow-y-auto lg:block">
            <InfinityGuides />
            <InfinityInspector />
          </div>
        ) : null}
      </div>

      <InstrumentToasts />

      {/* Bottom Camera Strip + Live Mechanical Status Footer */}
      <div className="flex flex-col gap-2">
        <div className="flex justify-center">
          <nav
            aria-label="3D camera presets"
            className="instrument-chassis pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto px-2 py-1"
          >
            <Camera className="mr-1 h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
            {activeCameraButtons.map((btn) => {
              const active = cameraPreset === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCameraPreset(btn.id)}
                  className={`whitespace-nowrap rounded-[4px] px-2 py-1 text-[11px] font-medium transition-[background-color,color] duration-150 ease-[var(--ease-out)] ${
                    active
                      ? 'bg-[var(--surface-elevated)] text-[var(--ink-primary)] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}
          </nav>
        </div>

        <footer className="instrument-chassis pointer-events-auto flex min-h-[36px] flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-[11px] text-[var(--ink-secondary)]">
          <div className="flex flex-wrap items-center gap-3">
            {activeMachine === 'enigma_infinity' ? (
              <>
                <span className="flex items-center gap-1.5 font-mono text-[var(--ink-primary)]">
                  <InfinityIcon className="h-3.5 w-3.5 text-[var(--era-accent)]" />
                  ENIGMA ∞ · Scenario {infScenario} ({infWorkflowStage.toUpperCase()})
                </span>
                <span className="font-mono text-[var(--ink-secondary)]">
                  {infKemParam} · {infDsaParam} ·{' '}
                  <strong className={infTamperEnabled ? 'text-[var(--status-alert)]' : 'text-[var(--ink-primary)]'}>
                    TAMPER:{infTamperEnabled ? 'ON' : 'OFF'}
                  </strong>
                </span>
                {infPendingPatch ? (
                  <button
                    type="button"
                    onClick={cancelInfPendingPatch}
                    title="Cancel pending patch selection (Esc or right-click)"
                    className="rounded-[3px] border border-[var(--era-accent-border)] bg-[var(--era-accent-soft)] px-2 py-0.5 font-mono text-[10px] text-[var(--ink-primary)] transition-[border-color,background-color] duration-150 hover:border-[var(--status-alert-border)] hover:bg-[var(--status-alert-soft)]"
                  >
                    Select destination for [{infPendingPatch}] · Cancel (Esc) ×
                  </button>
                ) : null}
              </>
            ) : activeMachine === 'enigma_q' ? (
              <>
                <span className="flex items-center gap-1.5 font-mono text-[var(--ink-primary)]">
                  <Atom className="h-3.5 w-3.5 text-[var(--era-accent)]" />
                  ENIGMA Q · Scenario {qScenario} ({qStatus.replace('_', ' ')})
                </span>
                <span className="font-mono text-[var(--ink-secondary)]">
                  EVE:{' '}
                  <strong className={qEveEnabled ? 'text-[var(--status-alert)]' : 'text-[var(--ink-primary)]'}>
                    {qEveEnabled ? 'ON' : 'OFF'}
                  </strong>
                  {' · '}NOISE: <strong className="text-[var(--ink-primary)]">{(qNoise * 100).toFixed(0)}%</strong>
                </span>
                {qPendingPlugSocket ? (
                  <span className="rounded-[3px] border border-[var(--era-accent-border)] bg-[var(--era-accent-soft)] px-2 py-0.5 font-mono text-[10px] text-[var(--ink-primary)]">
                    Select second classical patch socket for [{qPendingPlugSocket}]
                  </span>
                ) : (
                  <span className="hidden text-[var(--ink-muted)] sm:inline">
                    A–Z types AES message (Auto) or streams 5-bit photons (Manual) · \ hides HUD
                  </span>
                )}
              </>
            ) : activeMachine === 'enigma_ii' ? (
              <>
                <span className="flex items-center gap-1.5 font-mono text-[var(--ink-primary)]">
                  <Cpu className="h-3.5 w-3.5 text-[var(--era-accent)]" />
                  ENIGMA II · AES-256-GCM (R{iiCurrentRound}/14 · {iiAuthStatus})
                </span>
                <span className="font-mono text-[var(--ink-secondary)]">
                  SELECTORS: <strong className="text-[var(--ink-primary)]">{iiRotorPositions.join(' ')}</strong>
                </span>
                {iiPendingPlugSocket ? (
                  <span className="rounded-[3px] border border-[var(--era-accent-border)] bg-[var(--era-accent-soft)] px-2 py-0.5 font-mono text-[10px] text-[var(--ink-primary)]">
                    Select second socket to pair with [{iiPendingPlugSocket}]
                  </span>
                ) : null}
              </>
            ) : (
              <>
                <span className="flex items-center gap-1.5 font-mono text-[var(--ink-secondary)]">
                  <KeyRound className="h-3.5 w-3.5 text-[var(--era-accent)]" />
                  KEY: <strong className="text-[var(--ink-primary)]">{keyConfig.rotors.join('-')}</strong>{' '}
                  [{keyConfig.positions.join(' ')}]
                </span>
                <span className="font-mono text-[var(--ink-secondary)]">
                  LIVE ROTORS: <strong className="text-[var(--ink-primary)]">{livePositions.join(' ')}</strong>
                </span>
                {pendingPlugSocket ? (
                  <span className="rounded-[3px] border border-[var(--era-accent-border)] bg-[var(--era-accent-soft)] px-2 py-0.5 font-mono text-[10px] text-[var(--ink-primary)]">
                    Select second socket to pair with [{pendingPlugSocket}]
                  </span>
                ) : (
                  <span className="hidden text-[var(--ink-muted)] sm:inline">
                    Type A–Z or click 3D keys, rotors (Shift+click back), and sockets · \ hides HUD
                  </span>
                )}
              </>
            )}
          </div>

          {/* Right Live Telemetry (single LAMP badge across all 4 generations) */}
          <div className="flex items-center gap-2.5 font-mono tabular-nums">
            {activeMachine === 'enigma_q' ? (
              <>
                {qActiveLamp ? (
                  <span className="rounded-[3px] border border-[var(--era-accent-border)] bg-[var(--era-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ink-primary)]">
                    LAMP: {qActiveLamp}
                  </span>
                ) : null}
                {qExperiment && qExperiment.estimation.qber !== null ? (
                  <span
                    className={`rounded-[3px] border px-2 py-0.5 text-[10px] font-semibold ${
                      qExperiment.estimation.status === 'aborted'
                        ? 'border-[var(--status-alert-border)] bg-[var(--status-alert-soft)] text-[#FCA5A5]'
                        : 'border-[var(--status-verified-border)] bg-[var(--status-verified-soft)] text-[#6EE7B7]'
                    }`}
                  >
                    QBER: {(qExperiment.estimation.qber * 100).toFixed(1)}%
                  </span>
                ) : null}
                {qExperiment ? (
                  <span className="max-w-[220px] truncate text-[var(--ink-secondary)]">
                    SECRET:{' '}
                    <span className="text-[var(--ink-primary)]">
                      {qExperiment.privacy.estimatedSecretBits} bits ({qExperiment.privacy.extractedBits.length} out)
                    </span>
                  </span>
                ) : null}
              </>
            ) : activeMachine === 'enigma_infinity' ? (
              <>
                {infActiveLamp ? (
                  <span className="rounded-[3px] border border-[var(--era-accent-border)] bg-[var(--era-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ink-primary)]">
                    LAMP: {infActiveLamp}
                  </span>
                ) : null}
                {infLiveCipherMode && infLiveCipherStream ? (
                  <span className="max-w-[220px] truncate text-[var(--ink-secondary)]">
                    CIPHER: <span className="text-[var(--ink-primary)]">{infLiveCipherStream}</span>
                  </span>
                ) : null}
                {infRecoveredMessage ? (
                  <span className="max-w-[220px] truncate text-[var(--ink-secondary)]">
                    MSG: <span className="text-[#6EE7B7]">{infRecoveredMessage}</span>
                  </span>
                ) : null}
              </>
            ) : (
              <>
                {(activeMachine === 'enigma_ii' ? iiActiveLamp : activeLamp) ? (
                  <span className="rounded-[3px] border border-[var(--era-accent-border)] bg-[var(--era-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ink-primary)]">
                    LAMP: {activeMachine === 'enigma_ii' ? iiActiveLamp : activeLamp}
                  </span>
                ) : null}
                {(activeMachine === 'enigma_ii' ? iiCipherTrace : lastCipherTrace) ? (
                  <span className="max-w-[220px] truncate text-[var(--ink-secondary)]">
                    STREAM:{' '}
                    <span className="text-[var(--ink-primary)]">
                      {activeMachine === 'enigma_ii' ? iiCipherTrace : lastCipherTrace}
                    </span>
                  </span>
                ) : null}
              </>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}
