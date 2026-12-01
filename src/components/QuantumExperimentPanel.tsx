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
import type { ChannelNoiseLevel, QuantumStateId, ScenarioId } from '../quantum/types';
import {
  QUANTUM_SCENARIOS,
  useQuantumStore,
} from '../store/useQuantumStore';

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

  const badgeTone =
    estStatus === 'aborted'
      ? 'border-red-500/40 bg-red-500/15 text-red-300'
      : estStatus === 'accepted'
        ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
        : isPlaying
          ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
          : 'border-zinc-700 bg-zinc-900 text-zinc-300';

  return (
    <section className="rounded-2xl border border-cyan-500/30 bg-zinc-950/85 p-4 text-zinc-100 shadow-2xl backdrop-blur-xl">
      {/* Header */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Atom className="h-4 w-4 text-cyan-400" />
          <h2 className="text-xs font-bold tracking-wider text-cyan-300 uppercase">
            ENIGMA Q · BB84 Quantum Key Distribution
          </h2>
        </div>
        <span className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${badgeTone}`}>
          {estStatus === 'aborted'
            ? 'ABORTED (QBER ≥ 11%)'
            : estStatus === 'accepted'
              ? 'KEY ACCEPTED'
              : status.replace('_', ' ')}
        </span>
      </div>

      {/* Scenario Selector */}
      <div className="mb-3 rounded-xl border border-zinc-800 bg-zinc-900/70 p-2.5">
        <div className="mb-1.5 flex items-center justify-between text-[11px] text-zinc-400">
          <span className="font-semibold text-zinc-300">Guided Experiments (A–F)</span>
          <span className="font-mono text-[10px] text-cyan-300">
            {QUANTUM_SCENARIOS[scenario].shortLabel}
          </span>
        </div>
        <div className="grid grid-cols-6 gap-1">
          {SCENARIO_LIST.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setScenario(id)}
              title={QUANTUM_SCENARIOS[id].title}
              className={`rounded-lg py-1 font-mono text-xs font-bold transition ${
                scenario === id
                  ? 'bg-cyan-500 text-zinc-950 shadow'
                  : 'border border-zinc-800 bg-zinc-950/80 text-zinc-300 hover:border-cyan-500/40'
              }`}
            >
              {id}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-zinc-400">
          {QUANTUM_SCENARIOS[scenario].description}
        </p>
      </div>

      {/* Transport & Mode Controls */}
      <div className="mb-3 space-y-2 rounded-xl border border-zinc-800 bg-zinc-900/70 p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
            <button
              type="button"
              onClick={() => setMode('auto')}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                mode === 'auto'
                  ? 'bg-cyan-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Auto BB84
            </button>
            <button
              type="button"
              onClick={() => setMode('manual')}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                mode === 'manual'
                  ? 'bg-cyan-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Manual
            </button>
          </div>

          <div className="flex items-center gap-1">
            {mode === 'auto' && (
              <select
                aria-label="Photon batch size"
                value={batchSize}
                onChange={(e) => setBatchSize(Number(e.target.value))}
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 font-mono text-[11px] text-zinc-200"
              >
                {BATCH_OPTIONS.map((n) => (
                  <option key={n} value={n}>
                    {n} photons
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => (isPaused ? resumeExperiment() : runExperiment())}
            className="flex items-center justify-center gap-1 rounded-lg bg-cyan-500 px-2 py-1.5 text-xs font-bold text-zinc-950 transition hover:bg-cyan-400"
          >
            <Play className="h-3.5 w-3.5" />
            {mode === 'manual' ? 'Send' : isPaused ? 'Resume' : 'Run'}
          </button>
          <button
            type="button"
            disabled={!isPlaying && !isPaused}
            onClick={() => (isPaused ? resumeExperiment() : pauseExperiment())}
            className="flex items-center justify-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800/80 px-2 py-1.5 text-xs font-semibold text-zinc-200 transition hover:bg-zinc-700 disabled:opacity-40"
          >
            <Pause className="h-3.5 w-3.5" />
            Pause
          </button>
          <button
            type="button"
            onClick={() => stepExperiment()}
            className="flex items-center justify-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800/80 px-2 py-1.5 text-xs font-semibold text-zinc-200 transition hover:bg-zinc-700"
          >
            <StepForward className="h-3.5 w-3.5" />
            Step
          </button>
          <button
            type="button"
            onClick={() => resetExperiment()}
            className="flex items-center justify-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800/80 px-2 py-1.5 text-xs font-semibold text-zinc-200 transition hover:bg-zinc-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Optical Channel Controls: Eve & Pauli Noise */}
      <div className="mb-3 space-y-2 rounded-xl border border-zinc-800 bg-zinc-900/70 p-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-300">
            {eveEnabled ? (
              <ShieldAlert className="h-3.5 w-3.5 text-red-400" />
            ) : (
              <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
            )}
            Eve Intercept-Resend
          </span>
          <button
            type="button"
            onClick={() => setEveEnabled(!eveEnabled)}
            className={`rounded-lg px-3 py-1 font-mono text-[11px] font-bold transition ${
              eveEnabled
                ? 'border border-red-500/50 bg-red-500/20 text-red-300'
                : 'border border-zinc-700 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {eveEnabled ? 'EVE: ACTIVE' : 'EVE: BYPASSED'}
          </button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-300">
            <Sliders className="h-3.5 w-3.5 text-sky-400" />
            Pauli Noise (p)
          </span>
          <div className="flex gap-1">
            {NOISE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setChannelNoise(opt.value)}
                className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold transition ${
                  channelNoise === opt.value
                    ? 'bg-sky-500 text-zinc-950'
                    : 'border border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bloch Sphere / Manual Photon Playground */}
      <div className="mb-3 rounded-xl border border-zinc-800 bg-zinc-900/70 p-2.5">
        <div className="mb-1.5 flex items-center justify-between text-[11px]">
          <span className="font-semibold text-zinc-300">
            Quantum State &amp; Basis Controls
          </span>
          <span className="font-mono text-[10px] text-cyan-300">
            State |{selectedBlochState}⟩ · Bit {manualAliceBit}
          </span>
        </div>

        <div className="mb-2 grid grid-cols-4 gap-1">
          {BLOCH_STATES.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setManualState(st.id)}
              className={`rounded-lg border px-1.5 py-1 text-center transition ${
                selectedBlochState === st.id
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                  : 'border-zinc-800 bg-zinc-950/70 text-zinc-400 hover:border-zinc-700'
              }`}
            >
              <div className="font-mono text-[11px] font-bold">{st.label}</div>
              <div className="text-[9px] text-zinc-400">{st.sub}</div>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-[11px]">
          <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-1.5">
            <div className="mb-1 text-[10px] text-zinc-400">Alice Bit / Basis</div>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setManualAliceBit(manualAliceBit === 0 ? 1 : 0)}
                className="flex-1 rounded bg-zinc-800 py-0.5 font-mono font-bold text-cyan-300 hover:bg-zinc-700"
              >
                {manualAliceBit}
              </button>
              <button
                type="button"
                onClick={() => setManualAliceBasis(manualAliceBasis === 'Z' ? 'X' : 'Z')}
                className="flex-1 rounded bg-zinc-800 py-0.5 font-mono font-bold text-sky-300 hover:bg-zinc-700"
              >
                {manualAliceBasis}
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-1.5">
            <div className="mb-1 text-[10px] text-zinc-400">Bob Analyzer</div>
            <div className="flex gap-1">
              {(['Z', 'X'] as const).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setManualBobBasis(b)}
                  className={`flex-1 rounded py-0.5 font-mono font-bold ${
                    manualBobBasis === b
                      ? 'bg-cyan-500 text-zinc-950'
                      : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-1.5">
            <div className="mb-1 text-[10px] text-zinc-400">Eve Basis</div>
            <div className="flex gap-0.5">
              {(['AUTO', 'Z', 'X'] as const).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setManualEveBasis(b)}
                  className={`flex-1 rounded py-0.5 font-mono text-[10px] font-bold ${
                    manualEveBasis === b
                      ? 'bg-red-500 text-zinc-950'
                      : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {b === 'AUTO' ? 'A' : b}
                </button>
              ))}
            </div>
          </div>
        </div>

        {mode === 'manual' && (
          <div className="mt-2 rounded-lg border border-cyan-500/20 bg-cyan-950/20 px-2 py-1.5 text-[10px] leading-snug text-cyan-200/85">
            <div className="flex items-center justify-between gap-2">
              <span>
                <strong>Keyboard Stream (Educational Demo):</strong> A–Z keys send 5-bit photon codes (A=00000 … Z=11001). Real BB84 uses random bits only to distribute a key.
              </span>
              {lastTypedLetter && lastTypedBits && (
                <span className="shrink-0 rounded border border-cyan-400/40 bg-cyan-500/20 px-1.5 py-0.5 font-mono font-bold text-cyan-200">
                  {lastTypedLetter} → {lastTypedBits}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Authenticated Classical Channel Note & Patchboard */}
      {plugboard.length > 0 && (
        <div className="mb-3 flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/70 px-2.5 py-1.5 text-[11px]">
          <span className="text-zinc-300">
            Classical Auth Patch Pairs: <strong className="font-mono text-cyan-300">{plugboard.length}</strong>
          </span>
          <button
            type="button"
            onClick={clearPlugboard}
            className="text-[11px] font-medium text-zinc-400 underline hover:text-zinc-200"
          >
            Clear Patches
          </button>
        </div>
      )}

      {/* Guided 2-Stage Secure Message Demo */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-2.5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-200">
            <Lock className="h-3.5 w-3.5 text-cyan-400" />
            2-Stage Secure Message Demo
          </span>
          {privacy?.aes256Eligible ? (
            <span className="font-mono text-[10px] text-emerald-300">
              {privacy.estimatedSecretBits} secret bits ready
            </span>
          ) : (
            <span className="font-mono text-[10px] text-zinc-400">
              Stage 2 locked (≥ 320 bits)
            </span>
          )}
        </div>

        {/* Stage 1: Quantum Channel Key Establishment */}
        <div className="mb-2 rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-2">
          <div className="mb-1.5 flex items-center justify-between text-[10px]">
            <span className="font-semibold text-cyan-300">
              Stage 1 · Quantum Key (BB84)
            </span>
            <span className="font-mono text-zinc-400">
              {isPlaying && status === 'transmitting'
                ? 'Transmitting…'
                : estStatus === 'aborted'
                  ? 'Aborted (QBER ≥ 11%)'
                  : privacy?.aes256Eligible
                    ? 'Key Ready'
                    : 'Not established'}
            </span>
          </div>
          <button
            type="button"
            disabled={isPlaying || isSendingMessage}
            onClick={() => runStage1KeyEstablishment()}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25 disabled:opacity-40"
          >
            <Atom className="h-3.5 w-3.5" />
            1. Establish &amp; Verify QKD Key (2,048 Photons)
          </button>
        </div>

        {/* Stage 2: Classical AES-256-GCM Message */}
        <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-2">
          <div className="mb-1.5 flex items-center justify-between text-[10px]">
            <span className="font-semibold text-sky-300">
              Stage 2 · Send Secret Message (AES-256-GCM)
            </span>
            <span className="font-mono text-zinc-400">
              {privacy?.aes256Eligible ? 'Unlocked' : 'Locked'}
            </span>
          </div>

          <div className="flex gap-1.5">
            <input
              type="text"
              value={aesPlaintext}
              onChange={(e) => setAesPlaintext(e.target.value)}
              placeholder="HELLO"
              className="min-w-0 flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 font-mono text-xs text-zinc-100 placeholder-zinc-500 focus:border-cyan-500/50 focus:outline-none"
            />
            {aesPlaintext.length > 0 && (
              <button
                type="button"
                disabled={isSendingMessage}
                onClick={() => setAesPlaintext('')}
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-[11px] font-medium text-zinc-400 transition hover:text-zinc-200 disabled:opacity-40"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              disabled={
                !privacy?.aes256Eligible ||
                isPlaying ||
                isSendingMessage ||
                isAesBusy ||
                !aesPlaintext.trim()
              }
              onClick={() => void runStage2AnimatedSend()}
              className="flex items-center gap-1 rounded-lg bg-cyan-500 px-2.5 py-1 text-xs font-bold text-zinc-950 transition hover:bg-cyan-400 disabled:opacity-40"
            >
              <Zap className="h-3.5 w-3.5" />
              {isSendingMessage ? 'Sending…' : '2. Send'}
            </button>
          </div>

          {lastCipherTrace && (
            <div className="mt-1.5 truncate font-mono text-[10px] text-cyan-300">
              LAMP TRACE: {lastCipherTrace}
            </div>
          )}

          {!privacy?.aes256Eligible && estStatus !== 'aborted' && (
            <p className="mt-1 text-[10px] text-zinc-500">
              Complete Stage 1 first to extract ≥ 320 secret bits, then type on the keyboard or click 2. Send.
            </p>
          )}
        </div>

        {aesDemo && (
          <div
            className={`mt-2 rounded-lg border p-2 font-mono text-[10px] leading-relaxed ${
              aesDemo.verified
                ? 'border-emerald-500/30 bg-emerald-950/30 text-emerald-200'
                : 'border-amber-500/30 bg-amber-950/30 text-amber-200'
            }`}
          >
            <div className="flex items-center gap-1 font-semibold">
              {aesDemo.verified ? (
                <Activity className="h-3 w-3 text-emerald-400" />
              ) : (
                <AlertTriangle className="h-3 w-3 text-amber-400" />
              )}
              {aesDemo.reason}
            </div>
            {aesDemo.ciphertextHex && (
              <div className="mt-1 truncate text-zinc-300">
                CT: {aesDemo.ciphertextHex}
              </div>
            )}
            {aesDemo.decryptedPlaintext !== null && (
              <div className="truncate text-emerald-300">
                DEC: {aesDemo.decryptedPlaintext}
              </div>
            )}
          </div>
        )}

        {qber !== null && estStatus === 'aborted' && (
          <p className="mt-1.5 text-[10px] text-red-300">
            Eavesdropper / noise detected (QBER {(qber * 100).toFixed(1)}% ≥ 11%) — Stage 1 key discarded, so Stage 2 remains locked. Bypass Eve &amp; set 0% noise, then retry Stage 1.
          </p>
        )}
      </div>
    </section>
  );
}
