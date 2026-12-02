import {
  Activity,
  AlertTriangle,
  Atom,
  Lock,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  StepForward,
  Zap,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ChannelNoiseLevel, QuantumStateId, ScenarioId } from '../quantum/types';
import {
  QUANTUM_SCENARIOS,
  useQuantumStore,
} from '../store/useQuantumStore';
import {
  InstrumentButton,
  InstrumentPanel,
  PanelSection,
  SegmentedControl,
  type SegmentedOption,
  StatusLed,
} from './ui/InstrumentPrimitives';
import { pushToast } from './ui/InstrumentToasts';

type QuantumTab = 'bb84' | 'states' | 'bridge';

const QUANTUM_TABS: readonly SegmentedOption<QuantumTab>[] = [
  { value: 'bb84', label: 'BB84 Channel' },
  { value: 'states', label: 'States & Bases' },
  { value: 'bridge', label: 'AES Bridge' },
];

const MODE_OPTIONS: readonly SegmentedOption<'auto' | 'manual'>[] = [
  { value: 'auto', label: 'Auto BB84' },
  { value: 'manual', label: 'Manual' },
];

const SCENARIO_LIST: readonly ScenarioId[] = ['A', 'B', 'C', 'D', 'E', 'F'];
const NOISE_OPTIONS: { value: ChannelNoiseLevel; label: string }[] = [
  { value: 0, label: '0%' },
  { value: 0.05, label: '5%' },
  { value: 0.15, label: '15%' },
  { value: 0.25, label: '25%' },
];
const BATCH_OPTIONS = [16, 24, 64, 128, 512, 2048] as const;
const BLOCH_STATES: { id: QuantumStateId; label: string; sub: string }[] = [
  { id: 'H', label: '|H⟩ 0', sub: 'Z (+Z)' },
  { id: 'V', label: '|V⟩ 1', sub: 'Z (−Z)' },
  { id: 'D', label: '|D⟩ 0', sub: 'X (+X)' },
  { id: 'A', label: '|A⟩ 1', sub: 'X (−X)' },
];

export function QuantumExperimentPanel() {
  const [tab, setTab] = useState<QuantumTab>('bb84');

  const status = useQuantumStore((s) => s.status);
  const scenario = useQuantumStore((s) => s.scenario);
  const mode = useQuantumStore((s) => s.mode);
  const eveEnabled = useQuantumStore((s) => s.eveEnabled);
  const channelNoise = useQuantumStore((s) => s.channelNoise);
  const batchSize = useQuantumStore((s) => s.batchSize);

  const manualAliceBit = useQuantumStore((s) => s.manualAliceBit);
  const manualAliceBasis = useQuantumStore((s) => s.manualAliceBasis);
  const manualBobBasis = useQuantumStore((s) => s.manualBobBasis);
  const manualEveBasis = useQuantumStore((s) => s.manualEveBasis);
  const selectedBlochState = useQuantumStore((s) => s.selectedBlochState);

  const experiment = useQuantumStore((s) => s.experiment);
  const isPlaying = useQuantumStore((s) => s.isPlaying);
  const isPaused = useQuantumStore((s) => s.isPaused);
  const aesDemo = useQuantumStore((s) => s.aesDemo);
  const aesPlaintext = useQuantumStore((s) => s.aesPlaintext);
  const isAesBusy = useQuantumStore((s) => s.isAesBusy);
  const isSendingMessage = useQuantumStore((s) => s.isSendingMessage);
  const lastCipherTrace = useQuantumStore((s) => s.lastCipherTrace);
  const lastTypedLetter = useQuantumStore((s) => s.lastTypedLetter);
  const lastTypedBits = useQuantumStore((s) => s.lastTypedBits);
  const plugboard = useQuantumStore((s) => s.plugboard);

  const setScenario = useQuantumStore((s) => s.setScenario);
  const setMode = useQuantumStore((s) => s.setMode);
  const setEveEnabled = useQuantumStore((s) => s.setEveEnabled);
  const setChannelNoise = useQuantumStore((s) => s.setChannelNoise);
  const setBatchSize = useQuantumStore((s) => s.setBatchSize);
  const setManualState = useQuantumStore((s) => s.setManualState);
  const setManualAliceBit = useQuantumStore((s) => s.setManualAliceBit);
  const setManualAliceBasis = useQuantumStore((s) => s.setManualAliceBasis);
  const setManualBobBasis = useQuantumStore((s) => s.setManualBobBasis);
  const setManualEveBasis = useQuantumStore((s) => s.setManualEveBasis);
  const runExperiment = useQuantumStore((s) => s.runExperiment);
  const pauseExperiment = useQuantumStore((s) => s.pauseExperiment);
  const resumeExperiment = useQuantumStore((s) => s.resumeExperiment);
  const stepExperiment = useQuantumStore((s) => s.stepExperiment);
  const resetExperiment = useQuantumStore((s) => s.resetExperiment);
  const clearPlugboard = useQuantumStore((s) => s.clearPlugboard);
  const setAesPlaintext = useQuantumStore((s) => s.setAesPlaintext);
  const runStage1KeyEstablishment = useQuantumStore((s) => s.runStage1KeyEstablishment);
  const runStage2AnimatedSend = useQuantumStore((s) => s.runStage2AnimatedSend);

  const qber = experiment?.estimation.qber ?? null;
  const estStatus = experiment?.estimation.status ?? null;
  const privacy = experiment?.privacy ?? null;

  const prevEstRef = useRef(estStatus);
  useEffect(() => {
    if (prevEstRef.current !== estStatus) {
      if (estStatus === 'aborted') {
        pushToast({
          title: 'QBER ≥ 11% — Key Aborted',
          detail: 'Eavesdropping or noise exceeded threshold',
          tone: 'alert',
        });
      } else if (estStatus === 'accepted') {
        pushToast({
          title: 'QKD Key Accepted',
          detail: 'BB84 channel verified',
          tone: 'verified',
        });
      }
      prevEstRef.current = estStatus;
    }
  }, [estStatus]);

  const statusTone =
    estStatus === 'aborted'
      ? 'alert'
      : estStatus === 'accepted'
        ? 'verified'
        : isPlaying
          ? 'active'
          : 'idle';

  const statusText =
    estStatus === 'aborted'
      ? 'ABORTED ≥ 11%'
      : estStatus === 'accepted'
        ? 'KEY ACCEPTED'
        : status.replace('_', ' ');

  return (
    <InstrumentPanel ariaLabel="ENIGMA Q BB84 controls" className="space-y-3">
      {/* Header + Tabs */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Atom className="h-4 w-4 text-[var(--era-accent)]" />
            <h2 className="text-[11px] font-semibold tracking-[0.08em] text-[var(--ink-primary)] uppercase">
              BB84 Quantum Key Dist.
            </h2>
          </div>
          <StatusLed tone={statusTone} label={statusText} />
        </div>

        <SegmentedControl
          options={QUANTUM_TABS}
          value={tab}
          onChange={setTab}
          ariaLabel="ENIGMA Q panel sections"
          fullWidth
          accentActive
        />
      </div>

      {tab === 'bb84' ? (
        <>
          <PanelSection
            title="Guided Experiments"
            meta={QUANTUM_SCENARIOS[scenario].shortLabel}
          >
            <div className="grid grid-cols-6 gap-1">
              {SCENARIO_LIST.map((id) => {
                const active = scenario === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setScenario(id)}
                    title={QUANTUM_SCENARIOS[id].title}
                    className={`min-h-[28px] rounded-[4px] border font-mono text-xs font-semibold transition-[background-color,color,border-color] duration-150 ${
                      active
                        ? 'border-[var(--era-accent)] bg-[var(--era-accent)] text-[var(--era-accent-ink)]'
                        : 'border-[var(--hairline)] bg-[var(--surface-inset)] text-[var(--ink-secondary)] hover:border-[var(--hairline-strong)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {id}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11px] leading-snug text-[var(--ink-secondary)]">
              {QUANTUM_SCENARIOS[scenario].description}
            </p>
          </PanelSection>

          <PanelSection title="Transport & Mode">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <SegmentedControl
                  options={MODE_OPTIONS}
                  value={mode}
                  onChange={setMode}
                  ariaLabel="BB84 transmission mode"
                  accentActive
                />

                {mode === 'auto' ? (
                  <select
                    aria-label="Photon batch size"
                    value={batchSize}
                    onChange={(e) => setBatchSize(Number(e.target.value))}
                    className="instrument-input min-h-[30px] px-2 py-1 font-mono text-[11px] tabular-nums"
                  >
                    {BATCH_OPTIONS.map((n) => (
                      <option key={n} value={n}>
                        {n} photons
                      </option>
                    ))}
                  </select>
                ) : null}
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                <InstrumentButton
                  variant="primary"
                  size="sm"
                  onClick={() => (isPaused ? resumeExperiment() : runExperiment())}
                >
                  <Play className="h-3.5 w-3.5" />
                  {mode === 'manual' ? 'Send' : isPaused ? 'Resume' : 'Run'}
                </InstrumentButton>
                <InstrumentButton
                  variant="secondary"
                  size="sm"
                  disabled={!isPlaying && !isPaused}
                  onClick={() => (isPaused ? resumeExperiment() : pauseExperiment())}
                >
                  <Pause className="h-3.5 w-3.5" />
                  Pause
                </InstrumentButton>
                <InstrumentButton
                  variant="secondary"
                  size="sm"
                  onClick={() => stepExperiment()}
                >
                  <StepForward className="h-3.5 w-3.5" />
                  Step
                </InstrumentButton>
                <InstrumentButton
                  variant="ghost"
                  size="sm"
                  onClick={() => resetExperiment()}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </InstrumentButton>
              </div>
            </div>
          </PanelSection>

          <PanelSection title="Optical Channel">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                  {eveEnabled ? (
                    <ShieldAlert className="h-3.5 w-3.5 text-[var(--status-alert)]" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5 text-[var(--era-accent)]" />
                  )}
                  Eve Intercept-Resend
                </span>
                <InstrumentButton
                  variant={eveEnabled ? 'danger' : 'ghost'}
                  size="sm"
                  active={eveEnabled}
                  aria-pressed={eveEnabled}
                  onClick={() => setEveEnabled(!eveEnabled)}
                  className="font-mono"
                >
                  {eveEnabled ? 'EVE: ACTIVE' : 'EVE: BYPASSED'}
                </InstrumentButton>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                  <Sliders className="h-3.5 w-3.5 text-[var(--era-accent)]" />
                  Pauli Noise (p)
                </span>
                <div className="flex gap-1">
                  {NOISE_OPTIONS.map((opt) => {
                    const active = channelNoise === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setChannelNoise(opt.value)}
                        className={`min-h-[26px] rounded-[3px] border px-2 font-mono text-[11px] font-semibold tabular-nums transition-[background-color,color,border-color] duration-150 ${
                          active
                            ? 'border-[var(--era-accent)] bg-[var(--era-accent)] text-[var(--era-accent-ink)]'
                            : 'border-[var(--hairline)] bg-[var(--surface-inset)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </PanelSection>
        </>
      ) : tab === 'states' ? (
        <>
          <PanelSection
            title="Quantum State & Basis"
            meta={`|${selectedBlochState}⟩ · Bit ${manualAliceBit}`}
          >
            <div className="mb-2.5 grid grid-cols-4 gap-1">
              {BLOCH_STATES.map((st) => {
                const active = selectedBlochState === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setManualState(st.id)}
                    className={`rounded-[4px] border px-1.5 py-1.5 text-center transition-[background-color,color,border-color] duration-150 ${
                      active
                        ? 'border-[var(--era-accent-border)] bg-[var(--era-accent-soft)] text-[var(--ink-primary)]'
                        : 'border-[var(--hairline)] bg-[var(--surface-inset)] text-[var(--ink-secondary)] hover:border-[var(--hairline-strong)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    <div className="font-mono text-[11px] font-semibold">{st.label}</div>
                    <div className="text-[10px] text-[var(--ink-secondary)]">{st.sub}</div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-[11px]">
              <div className="rounded-[4px] border border-[var(--hairline)] bg-[var(--surface-inset)] p-1.5">
                <div className="mb-1 text-[10px] text-[var(--ink-secondary)]">Alice Bit / Basis</div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    aria-label={`Toggle Alice bit (currently ${manualAliceBit})`}
                    onClick={() => setManualAliceBit(manualAliceBit === 0 ? 1 : 0)}
                    className="min-h-[26px] flex-1 rounded-[3px] border border-[var(--hairline-strong)] bg-[var(--surface-elevated)] font-mono font-semibold tabular-nums text-[var(--era-accent)] hover:border-[var(--era-accent-border)]"
                  >
                    {manualAliceBit}
                  </button>
                  <button
                    type="button"
                    aria-label={`Toggle Alice basis (currently ${manualAliceBasis})`}
                    onClick={() => setManualAliceBasis(manualAliceBasis === 'Z' ? 'X' : 'Z')}
                    className="min-h-[26px] flex-1 rounded-[3px] border border-[var(--hairline-strong)] bg-[var(--surface-elevated)] font-mono font-semibold text-[var(--ink-primary)] hover:border-[var(--era-accent-border)]"
                  >
                    {manualAliceBasis}
                  </button>
                </div>
              </div>

              <div className="rounded-[4px] border border-[var(--hairline)] bg-[var(--surface-inset)] p-1.5">
                <div className="mb-1 text-[10px] text-[var(--ink-secondary)]">Bob Analyzer</div>
                <div className="flex gap-1">
                  {(['Z', 'X'] as const).map((b) => (
                    <button
                      key={b}
                      type="button"
                      aria-pressed={manualBobBasis === b}
                      onClick={() => setManualBobBasis(b)}
                      className={`min-h-[26px] flex-1 rounded-[3px] font-mono font-semibold ${
                        manualBobBasis === b
                          ? 'bg-[var(--era-accent)] text-[var(--era-accent-ink)]'
                          : 'border border-[var(--hairline-strong)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-[4px] border border-[var(--hairline)] bg-[var(--surface-inset)] p-1.5">
                <div className="mb-1 text-[10px] text-[var(--ink-secondary)]">Eve Basis</div>
                <div className="flex gap-0.5">
                  {(['AUTO', 'Z', 'X'] as const).map((b) => (
                    <button
                      key={b}
                      type="button"
                      aria-pressed={manualEveBasis === b}
                      onClick={() => setManualEveBasis(b)}
                      className={`min-h-[26px] flex-1 rounded-[3px] font-mono text-[10px] font-semibold ${
                        manualEveBasis === b
                          ? 'bg-[var(--status-alert)] text-[#090A0D]'
                          : 'border border-[var(--hairline-strong)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      {b === 'AUTO' ? 'A' : b}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {mode === 'manual' ? (
              <div className="mt-2.5 rounded-[4px] border border-[var(--era-accent-border)] bg-[var(--era-accent-soft)] px-2.5 py-2 text-[11px] leading-snug text-[var(--ink-primary)]">
                <div className="flex items-center justify-between gap-2">
                  <span>
                    <strong>Keyboard Stream (Demo):</strong> A–Z keys send 5-bit photon codes (A=00000 … Z=11001).
                  </span>
                  {lastTypedLetter && lastTypedBits ? (
                    <span className="shrink-0 rounded-[3px] border border-[var(--era-accent-border)] bg-[var(--surface-panel-solid)] px-1.5 py-0.5 font-mono font-semibold tabular-nums text-[var(--era-accent)]">
                      {lastTypedLetter} → {lastTypedBits}
                    </span>
                  ) : null}
                </div>
              </div>
            ) : null}
          </PanelSection>

          {plugboard.length > 0 ? (
            <PanelSection
              title="Classical Auth Patch Pairs"
              meta={`${plugboard.length} active`}
              action={
                <button
                  type="button"
                  onClick={clearPlugboard}
                  className="text-[11px] font-medium text-[var(--era-accent)] hover:underline"
                >
                  Clear Patches
                </button>
              }
            >
              <p className="text-[11px] text-[var(--ink-secondary)]">
                Front 3D sockets visualize authenticated classical metadata used during sifting and QBER sample exchange.
              </p>
            </PanelSection>
          ) : null}
        </>
      ) : (
        <PanelSection
          title="2-Stage Secure Message Demo"
          meta={privacy?.aes256Eligible ? `${privacy.estimatedSecretBits} bits ready` : 'Requires ≥ 320 bits'}
          action={<Lock className="h-3.5 w-3.5 text-[var(--era-accent)]" />}
        >
          <div className="space-y-2.5">
            {/* Stage 1 */}
            <div className="rounded-[4px] border border-[var(--hairline)] bg-[var(--surface-inset)] p-2.5">
              <div className="mb-1.5 flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[var(--ink-primary)]">
                  Stage 1 · Quantum Key (BB84)
                </span>
                <span className="font-mono text-[10px] text-[var(--ink-secondary)]">
                  {isPlaying && status === 'transmitting'
                    ? 'Transmitting…'
                    : estStatus === 'aborted'
                      ? 'Aborted (QBER ≥ 11%)'
                      : privacy?.aes256Eligible
                        ? 'Key Ready'
                        : 'Not established'}
                </span>
              </div>
              <InstrumentButton
                variant="secondary"
                size="sm"
                active={Boolean(privacy?.aes256Eligible)}
                disabled={isPlaying || isSendingMessage}
                onClick={() => runStage1KeyEstablishment()}
                className="w-full"
              >
                <Atom className="h-3.5 w-3.5 text-[var(--era-accent)]" />
                1. Establish &amp; Verify QKD Key (2,048 Photons)
              </InstrumentButton>
            </div>

            {/* Stage 2 */}
            <div className="rounded-[4px] border border-[var(--hairline)] bg-[var(--surface-inset)] p-2.5">
              <div className="mb-1.5 flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[var(--ink-primary)]">
                  Stage 2 · Send Secret (AES-256-GCM)
                </span>
                <span className="font-mono text-[10px] text-[var(--ink-secondary)]">
                  {privacy?.aes256Eligible ? 'Unlocked' : 'Locked'}
                </span>
              </div>

              <div className="flex gap-1.5">
                <input
                  type="text"
                  aria-label="QKD AES message input"
                  value={aesPlaintext}
                  onChange={(e) => setAesPlaintext(e.target.value)}
                  placeholder="HELLO"
                  className="instrument-input min-w-0 flex-1 px-2.5 py-1 font-mono text-xs"
                />
                {aesPlaintext.length > 0 ? (
                  <InstrumentButton
                    variant="ghost"
                    size="sm"
                    disabled={isSendingMessage}
                    onClick={() => setAesPlaintext('')}
                  >
                    Clear
                  </InstrumentButton>
                ) : null}
                <InstrumentButton
                  variant="primary"
                  size="sm"
                  disabled={
                    !privacy?.aes256Eligible ||
                    isPlaying ||
                    isSendingMessage ||
                    isAesBusy ||
                    !aesPlaintext.trim()
                  }
                  onClick={() => void runStage2AnimatedSend()}
                >
                  <Zap className="h-3.5 w-3.5" />
                  {isSendingMessage ? 'Sending…' : '2. Send'}
                </InstrumentButton>
              </div>

              {lastCipherTrace ? (
                <div className="mt-1.5 truncate font-mono text-[10px] text-[var(--era-accent)]">
                  LAMP TRACE: {lastCipherTrace}
                </div>
              ) : null}

              {!privacy?.aes256Eligible && estStatus !== 'aborted' ? (
                <p className="mt-1.5 text-[11px] text-[var(--ink-secondary)]">
                  Complete Stage 1 first to extract ≥ 320 secret bits, then type on the keyboard or click 2. Send.
                </p>
              ) : null}
            </div>

            {aesDemo ? (
              <div
                className={`rounded-[4px] border p-2.5 font-mono text-[10px] leading-relaxed ${
                  aesDemo.verified
                    ? 'border-[var(--status-verified-border)] bg-[var(--status-verified-soft)] text-[#6EE7B7]'
                    : 'border-[var(--era-accent-border)] bg-[var(--era-accent-soft)] text-[var(--ink-primary)]'
                }`}
              >
                <div className="flex items-center gap-1 font-semibold">
                  {aesDemo.verified ? (
                    <Activity className="h-3 w-3 text-[var(--status-verified)]" />
                  ) : (
                    <AlertTriangle className="h-3 w-3 text-[var(--era-accent)]" />
                  )}
                  {aesDemo.reason}
                </div>
                {aesDemo.ciphertextHex ? (
                  <div className="mt-1 truncate text-[var(--ink-secondary)]">
                    CT: {aesDemo.ciphertextHex}
                  </div>
                ) : null}
                {aesDemo.decryptedPlaintext !== null ? (
                  <div className="truncate text-[#6EE7B7]">
                    DEC: {aesDemo.decryptedPlaintext}
                  </div>
                ) : null}
              </div>
            ) : null}

            {qber !== null && estStatus === 'aborted' ? (
              <p className="rounded-[4px] border border-[var(--status-alert-border)] bg-[var(--status-alert-soft)] p-2 text-[11px] text-[#FCA5A5]">
                Eavesdropper / noise detected (QBER {(qber * 100).toFixed(1)}% ≥ 11%) — Stage 1 key discarded, so Stage 2 remains locked. Bypass Eve &amp; set 0% noise, then retry Stage 1.
              </p>
            ) : null}
          </div>
        </PanelSection>
      )}
    </InstrumentPanel>
  );
}
