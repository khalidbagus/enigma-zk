import {
  AlertTriangle,
  Cable,
  CheckCircle2,
  KeyRound,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  SkipForward,
  Sliders,
} from 'lucide-react';
import { GUIDED_PATCH_PRESETS, PATCH_SOCKET_TABLE } from '../pqc/playground/patchRouting';
import { NOISE_LABELS } from '../pqc/playground/vectors';
import type { BasisPresetId, NoiseDetentLevel, TamperTarget } from '../pqc/types';
import {
  DSA_PARAM_OPTIONS,
  EXPERIENCE_OPTIONS,
  INFINITY_SCENARIOS,
  KEM_PARAM_OPTIONS,
  useEnigmaInfinityStore,
} from '../store/useEnigmaInfinityStore';

const SCENARIO_IDS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'] as const;

export function InfinityExperimentPanel() {
  const experience = useEnigmaInfinityStore((s) => s.experience);
  const scenario = useEnigmaInfinityStore((s) => s.scenario);
  const kemParamId = useEnigmaInfinityStore((s) => s.kemParamId);
  const dsaParamId = useEnigmaInfinityStore((s) => s.dsaParamId);
  const messageText = useEnigmaInfinityStore((s) => s.messageText);
  const workflowStage = useEnigmaInfinityStore((s) => s.workflowStage);
  const demoResult = useEnigmaInfinityStore((s) => s.demoResult);
  const isPlaying = useEnigmaInfinityStore((s) => s.isPlaying);
  const isPaused = useEnigmaInfinityStore((s) => s.isPaused);
  const isRunningCrypto = useEnigmaInfinityStore((s) => s.isRunningCrypto);
  const tamperEnabled = useEnigmaInfinityStore((s) => s.tamperEnabled);
  const tamperTarget = useEnigmaInfinityStore((s) => s.tamperTarget);

  const basisPreset = useEnigmaInfinityStore((s) => s.basisPreset);
  const basisShear = useEnigmaInfinityStore((s) => s.basisShear);
  const queryPoint = useEnigmaInfinityStore((s) => s.queryPoint);
  const noiseLevel = useEnigmaInfinityStore((s) => s.noiseLevel);
  const nearestNode = useEnigmaInfinityStore((s) => s.nearestNode);
  const toyLwe = useEnigmaInfinityStore((s) => s.toyLwe);
  const polyOp = useEnigmaInfinityStore((s) => s.polyOp);
  const polyF = useEnigmaInfinityStore((s) => s.polyF);
  const polyG = useEnigmaInfinityStore((s) => s.polyG);
  const polyQ = useEnigmaInfinityStore((s) => s.polyQ);
  const polyResult = useEnigmaInfinityStore((s) => s.polyResult);
  const patchRoutes = useEnigmaInfinityStore((s) => s.patchRoutes);
  const pendingPatchSocket = useEnigmaInfinityStore((s) => s.pendingPatchSocket);
  const patchStatusMessage = useEnigmaInfinityStore((s) => s.patchStatusMessage);
  const playbackSpeed = useEnigmaInfinityStore((s) => s.playbackSpeed);
  const liveCipherMode = useEnigmaInfinityStore((s) => s.liveCipherMode);
  const livePlainStream = useEnigmaInfinityStore((s) => s.livePlainStream);
  const liveCipherStream = useEnigmaInfinityStore((s) => s.liveCipherStream);

  const setExperience = useEnigmaInfinityStore((s) => s.setExperience);
  const setScenario = useEnigmaInfinityStore((s) => s.setScenario);
  const setKemParamId = useEnigmaInfinityStore((s) => s.setKemParamId);
  const setDsaParamId = useEnigmaInfinityStore((s) => s.setDsaParamId);
  const setMessageText = useEnigmaInfinityStore((s) => s.setMessageText);
  const runCompleteMessageDemo = useEnigmaInfinityStore((s) => s.runCompleteMessageDemo);
  const runKemKeygen = useEnigmaInfinityStore((s) => s.runKemKeygen);
  const runKemEncapsulate = useEnigmaInfinityStore((s) => s.runKemEncapsulate);
  const runKemDecapsulate = useEnigmaInfinityStore((s) => s.runKemDecapsulate);
  const runDsaKeygen = useEnigmaInfinityStore((s) => s.runDsaKeygen);
  const runDsaSign = useEnigmaInfinityStore((s) => s.runDsaSign);
  const runDsaVerify = useEnigmaInfinityStore((s) => s.runDsaVerify);
  const pausePlayback = useEnigmaInfinityStore((s) => s.pausePlayback);
  const resumePlayback = useEnigmaInfinityStore((s) => s.resumePlayback);
  const stepPlayback = useEnigmaInfinityStore((s) => s.stepPlayback);
  const replayPlayback = useEnigmaInfinityStore((s) => s.replayPlayback);
  const resetAll = useEnigmaInfinityStore((s) => s.resetAll);
  const setTamperTarget = useEnigmaInfinityStore((s) => s.setTamperTarget);
  const toggleTamperSwitch = useEnigmaInfinityStore((s) => s.toggleTamperSwitch);

  const setBasisPreset = useEnigmaInfinityStore((s) => s.setBasisPreset);
  const setQueryPoint = useEnigmaInfinityStore((s) => s.setQueryPoint);
  const resetLatticePlayground = useEnigmaInfinityStore((s) => s.resetLatticePlayground);
  const setNoiseLevel = useEnigmaInfinityStore((s) => s.setNoiseLevel);
  const setPolyOperands = useEnigmaInfinityStore((s) => s.setPolyOperands);
  const stepPolynomialStage = useEnigmaInfinityStore((s) => s.stepPolynomialStage);
  const regenerateToyLwe = useEnigmaInfinityStore((s) => s.regenerateToyLwe);
  const applyGuidedPatchPreset = useEnigmaInfinityStore((s) => s.applyGuidedPatchPreset);
  const clickPatchSocket = useEnigmaInfinityStore((s) => s.clickPatchSocket);
  const resetPatchRoutes = useEnigmaInfinityStore((s) => s.resetPatchRoutes);
  const clearAllPatchRoutes = useEnigmaInfinityStore((s) => s.clearAllPatchRoutes);
  const cancelPendingPatch = useEnigmaInfinityStore((s) => s.cancelPendingPatch);
  const setPlaybackSpeed = useEnigmaInfinityStore((s) => s.setPlaybackSpeed);
  const setLiveCipherMode = useEnigmaInfinityStore((s) => s.setLiveCipherMode);
  const clearLiveCipherStream = useEnigmaInfinityStore((s) => s.clearLiveCipherStream);

  return (
    <section className="space-y-3 rounded-2xl border border-violet-500/35 bg-zinc-950/82 p-4 text-xs text-zinc-200 shadow-2xl backdrop-blur-xl">
      {/* Experience Selector Tabs */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-1 rounded-xl border border-zinc-800 bg-zinc-900/80 p-1">
          {EXPERIENCE_OPTIONS.map((exp) => (
            <button
              key={exp}
              type="button"
              onClick={() => setExperience(exp)}
              className={`flex-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                experience === exp
                  ? 'bg-violet-500 text-zinc-950 shadow'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {exp === 'math_lab' ? 'Math Lab' : exp === 'ml_kem' ? 'ML-KEM' : 'ML-DSA'}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={resetAll}
          title="Reset ENIGMA Infinity experiment"
          className="flex h-8 w-8 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-violet-500/50 hover:text-violet-200"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* 7 Guided Scenarios A..G */}
      <div>
        <div className="mb-1 flex items-center justify-between text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">
          <span>Guided Scenarios</span>
          <span className="text-violet-300">{INFINITY_SCENARIOS[scenario].shortLabel}</span>
        </div>
        <div className="grid grid-cols-7 gap-1">
          {SCENARIO_IDS.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setScenario(id)}
              title={INFINITY_SCENARIOS[id].title}
              className={`rounded-lg py-1 font-mono text-[11px] font-bold transition ${
                scenario === id
                  ? 'border border-violet-400/60 bg-violet-500/25 text-violet-200'
                  : 'border border-zinc-800 bg-zinc-900/70 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {id}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-zinc-400">
          {INFINITY_SCENARIOS[scenario].description}
        </p>
      </div>

      {/* Flagship 4-Stage Message Experience */}
      <div className="space-y-2 rounded-xl border border-violet-500/30 bg-violet-950/20 p-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold tracking-wider text-violet-200 uppercase">
            4-Stage PQC Message Pipeline
          </span>
          <span className="font-mono text-[10px] text-zinc-400">{workflowStage.toUpperCase()}</span>
        </div>

        <label className="block">
          <span className="sr-only">Message input</span>
          <input
            type="text"
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            placeholder="Enter message (UTF-8 supported)..."
            className="w-full rounded-lg border border-zinc-700 bg-zinc-900/90 px-2.5 py-1.5 font-mono text-xs text-zinc-100 placeholder-zinc-500 focus:border-violet-400 focus:outline-none"
          />
        </label>

        <div className="grid grid-cols-2 gap-1.5">
          <select
            aria-label="ML-KEM Parameter Set"
            value={kemParamId}
            onChange={(e) => setKemParamId(e.target.value as (typeof KEM_PARAM_OPTIONS)[number])}
            className="rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-[11px] text-violet-200"
          >
            {KEM_PARAM_OPTIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <select
            aria-label="ML-DSA Parameter Set"
            value={dsaParamId}
            onChange={(e) => setDsaParamId(e.target.value as (typeof DSA_PARAM_OPTIONS)[number])}
            className="rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-[11px] text-violet-200"
          >
            {DSA_PARAM_OPTIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={isRunningCrypto}
            onClick={() => void runCompleteMessageDemo()}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-violet-500 px-3 py-2 text-xs font-bold text-zinc-950 shadow transition hover:bg-violet-400 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            {isRunningCrypto ? 'Computing...' : 'Run Complete Demo'}
          </button>
          <button
            type="button"
            onClick={() => (isPaused ? resumePlayback() : pausePlayback())}
            disabled={!isPlaying && !isPaused}
            title={isPaused ? 'Resume animation' : 'Pause animation'}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-900 text-zinc-200 disabled:opacity-40"
          >
            <Pause className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={stepPlayback}
            title="Step stage"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-900 text-zinc-200"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={!demoResult.envelope}
            onClick={replayPlayback}
            title="Replay stages"
            className="rounded-xl border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-[10px] font-semibold text-zinc-300 disabled:opacity-40"
          >
            Replay
          </button>
          <button
            type="button"
            onClick={() => setPlaybackSpeed(playbackSpeed === 1 ? 0.5 : 1)}
            title="Toggle slow animation speed (0.5x / 1x)"
            className={`rounded-xl border px-2 py-1.5 font-mono text-[10px] font-semibold transition ${
              playbackSpeed === 0.5
                ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                : 'border-zinc-700 bg-zinc-900 text-zinc-300'
            }`}
          >
            {playbackSpeed === 0.5 ? '0.5×' : '1×'}
          </button>
        </div>

        {/* Mid-pipeline Interactive Live Cipher Stream (Type A-Z -> real AES-256-GCM cryptic lamp) */}
        <div className="space-y-1.5 rounded-lg border border-cyan-500/25 bg-cyan-950/15 p-2">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setLiveCipherMode(!liveCipherMode)}
              className={`rounded-lg border px-2 py-1 text-[10px] font-semibold transition ${
                liveCipherMode
                  ? 'border-cyan-400/60 bg-cyan-500/25 text-cyan-100'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-cyan-500/40'
              }`}
            >
              Live Cipher Stream: {liveCipherMode ? 'ON (Type A–Z)' : 'OFF'}
            </button>
            {liveCipherMode && (livePlainStream || liveCipherStream) ? (
              <button
                type="button"
                onClick={clearLiveCipherStream}
                className="text-[10px] text-zinc-400 hover:text-zinc-200"
              >
                Clear
              </button>
            ) : (
              <span className="text-[10px] text-zinc-400">ML-KEM → AES-GCM key</span>
            )}
          </div>
          {liveCipherMode ? (
            <div className="space-y-0.5 font-mono text-[10px]">
              <div className="truncate text-violet-300">IN: {livePlainStream || '(press A–Z keys)'}</div>
              <div className="truncate text-cyan-300">CIPHER LAMP: {liveCipherStream || '—'}</div>
            </div>
          ) : null}
        </div>

        {/* Recovery Result Banner (Strictly displays after verified decryption) */}
        {demoResult.stage === 'complete' && demoResult.recoveredMessage !== null ? (
          <div className="space-y-0.5 rounded-lg border border-emerald-500/40 bg-emerald-950/35 px-2.5 py-2 font-mono text-[11px] text-emerald-200">
            <div className="flex items-center gap-1.5 font-bold">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              SIGNATURE: VALID · GCM AUTH: VERIFIED
            </div>
            <div>RECOVERED MESSAGE: {demoResult.recoveredMessage}</div>
          </div>
        ) : demoResult.stage === 'rejected' ? (
          <div className="space-y-0.5 rounded-lg border border-red-500/45 bg-red-950/35 px-2.5 py-2 font-mono text-[11px] text-red-200">
            <div className="flex items-center gap-1.5 font-bold">
              <AlertTriangle className="h-3.5 w-3.5 text-red-400" />
              REJECTED ({demoResult.failureLayer.toUpperCase()})
            </div>
            <div className="text-[10px] text-red-300">{demoResult.failureReason}</div>
          </div>
        ) : null}

        {/* Guarded Tamper Switch Controls */}
        <div className="flex items-center gap-1.5 border-t border-zinc-800/80 pt-2">
          <button
            type="button"
            onClick={() => void toggleTamperSwitch()}
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
              tamperEnabled
                ? 'border-red-500/60 bg-red-500/20 text-red-200'
                : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-red-500/40'
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            Tamper: {tamperEnabled ? 'ON' : 'OFF'}
          </button>
          <select
            aria-label="Tamper target artifact"
            value={tamperTarget}
            onChange={(e) => void setTamperTarget(e.target.value as TamperTarget)}
            className="flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-[11px] text-zinc-300"
          >
            <option value="signature">Copy: ML-DSA Signature</option>
            <option value="message">Copy: Signed Message</option>
            <option value="signed_envelope">Copy: Envelope Header</option>
            <option value="kem_ciphertext">Standalone: ML-KEM CT</option>
            <option value="aes_ciphertext">Standalone: AES-GCM CT</option>
          </select>
        </div>
      </div>

      {/* Individual Stage / Algorithm Controls */}
      {experience === 'ml_kem' ? (
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={runKemKeygen}
            className="flex items-center justify-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 py-1.5 text-[11px] font-medium hover:border-violet-400"
          >
            <KeyRound className="h-3 w-3 text-violet-300" />
            1. KeyGen
          </button>
          <button
            type="button"
            onClick={runKemEncapsulate}
            className="rounded-lg border border-zinc-700 bg-zinc-900 py-1.5 text-[11px] font-medium hover:border-violet-400"
          >
            2. Encaps
          </button>
          <button
            type="button"
            onClick={runKemDecapsulate}
            className="rounded-lg border border-zinc-700 bg-zinc-900 py-1.5 text-[11px] font-medium hover:border-violet-400"
          >
            3. Decaps
          </button>
        </div>
      ) : experience === 'ml_dsa' ? (
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={runDsaKeygen}
            className="flex items-center justify-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 py-1.5 text-[11px] font-medium hover:border-violet-400"
          >
            <KeyRound className="h-3 w-3 text-violet-300" />
            1. KeyGen
          </button>
          <button
            type="button"
            onClick={runDsaSign}
            className="rounded-lg border border-zinc-700 bg-zinc-900 py-1.5 text-[11px] font-medium hover:border-violet-400"
          >
            2. Sign
          </button>
          <button
            type="button"
            onClick={runDsaVerify}
            className="flex items-center justify-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 py-1.5 text-[11px] font-medium hover:border-violet-400"
          >
            <ShieldCheck className="h-3 w-3 text-violet-300" />
            3. Verify
          </button>
        </div>
      ) : (
        <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-900/60 p-2.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-violet-300">
            <span className="flex items-center gap-1">
              <Sliders className="h-3.5 w-3.5" /> Lattice & Noise Controls
            </span>
            <button
              type="button"
              onClick={resetLatticePlayground}
              className="text-[10px] text-zinc-400 underline hover:text-zinc-200"
            >
              Reset grid
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1">
            {(['orthogonal', 'skewed', 'shear'] as BasisPresetId[]).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setBasisPreset(preset)}
                className={`rounded-lg py-1 text-[10px] font-semibold uppercase ${
                  basisPreset === preset
                    ? 'bg-violet-500 text-zinc-950'
                    : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <label className="flex items-center justify-between gap-2 text-[10px] text-zinc-400">
            <span>Shear ({basisShear.toFixed(2)})</span>
            <input
              type="range"
              min={-0.35}
              max={0.35}
              step={0.05}
              value={basisShear}
              onChange={(e) => setBasisPreset(basisPreset === 'orthogonal' ? 'shear' : basisPreset, Number(e.target.value))}
              className="w-36 accent-violet-400"
            />
          </label>

          <label className="flex items-center justify-between gap-2 text-[10px] text-zinc-400">
            <span>Query X ({queryPoint[0].toFixed(2)})</span>
            <input
              type="range"
              min={0}
              max={4}
              step={0.1}
              value={queryPoint[0]}
              onChange={(e) => setQueryPoint([Number(e.target.value), queryPoint[1], queryPoint[2]])}
              className="w-36 accent-violet-400"
            />
          </label>

          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] text-zinc-400">Noise Dial:</span>
            <div className="flex gap-1">
              {([0, 1, 2, 3] as NoiseDetentLevel[]).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setNoiseLevel(lvl)}
                  className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                    noiseLevel === lvl
                      ? 'bg-amber-400 text-zinc-950'
                      : 'bg-zinc-800 text-zinc-300'
                  }`}
                >
                  {NOISE_LABELS[lvl]}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-1 border-t border-zinc-800 pt-2">
            <button
              type="button"
              onClick={stepPolynomialStage}
              className="rounded bg-zinc-800 px-2 py-1 text-[10px] text-violet-200 hover:bg-zinc-700"
            >
              Step Poly Roller
            </button>
            <button
              type="button"
              onClick={() => setPolyOperands(polyF, polyG, polyQ, polyOp === 'multiply' ? 'add' : 'multiply')}
              className="rounded bg-zinc-800 px-2 py-1 text-[10px] text-zinc-200 hover:bg-zinc-700"
            >
              Op: {polyOp.toUpperCase()}
            </button>
            <button
              type="button"
              onClick={() => regenerateToyLwe(!toyLwe.noiseEnabled)}
              className="rounded bg-zinc-800 px-2 py-1 text-[10px] text-amber-200 hover:bg-zinc-700"
            >
              LWE e: {toyLwe.noiseEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
          <div className="font-mono text-[10px] text-zinc-400">
            Nearest: {nearestNode.nodeId.replace('INF_LATTICE_NODE_', '')} (d={nearestNode.distanceToQuery}) · Poly={polyResult.formatted}
          </div>
        </div>
      )}

      {/* Patchbay Preset Bar */}
      <details className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-2 text-[11px]">
        <summary className="flex cursor-pointer items-center justify-between font-medium text-zinc-300">
          <span className="flex items-center gap-1.5">
            <Cable className="h-3.5 w-3.5 text-violet-400" /> Educational Patchbay Routing
          </span>
          <span className="font-mono text-[10px] text-zinc-500">Click Sockets A–Z</span>
        </summary>
        <div className="mt-2 space-y-1.5">
          {patchStatusMessage ? (
            <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-violet-300">
              <span>{patchStatusMessage}</span>
              {pendingPatchSocket ? (
                <button
                  type="button"
                  onClick={cancelPendingPatch}
                  className="shrink-0 rounded border border-red-400/50 bg-red-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-red-200 hover:bg-red-500/35"
                >
                  Cancel [{pendingPatchSocket}] ×
                </button>
              ) : null}
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-1">
            {patchRoutes.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => clickPatchSocket(r.fromSocket)}
                title={`Unplug ${r.fromSocket} -> ${r.toSocket}`}
                className="rounded border border-violet-500/40 bg-violet-500/15 px-1.5 py-0.5 font-mono text-[10px] text-violet-200 hover:bg-red-500/20 hover:text-red-200"
              >
                {r.fromSocket}→{r.toSocket} ×
              </button>
            ))}
            {patchRoutes.length > 0 ? (
              <button
                type="button"
                onClick={clearAllPatchRoutes}
                className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-400 hover:text-zinc-200"
              >
                Unplug All
              </button>
            ) : (
              <span className="font-mono text-[10px] text-zinc-500">0/3 cables plugged</span>
            )}
          </div>
          <div className="flex flex-wrap gap-1">
            {GUIDED_PATCH_PRESETS.map((p, idx) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyGuidedPatchPreset(idx)}
                className="rounded bg-zinc-800 px-2 py-1 text-[10px] text-zinc-200 hover:bg-violet-500/20"
              >
                {p.label}
              </button>
            ))}
            <button
              type="button"
              onClick={resetPatchRoutes}
              className="rounded bg-zinc-800 px-2 py-1 text-[10px] text-zinc-400 hover:text-zinc-200"
            >
              Default
            </button>
          </div>
          {/* Direct 2D Companion A-Z Patch Matrix */}
          <div className="space-y-1 border-t border-zinc-800/80 pt-1.5">
            {[
              { title: 'Sources', letters: 'ABCDEFGHI' },
              { title: 'Processors', letters: 'JKLMNOPQR' },
              { title: 'Sinks', letters: 'STUVWXYZ' },
            ].map((row) => (
              <div key={row.title} className="flex items-center gap-1">
                <span className="w-14 shrink-0 font-mono text-[9px] text-zinc-500">{row.title}</span>
                <div className="flex flex-wrap gap-0.5">
                  {row.letters.split('').map((ch) => {
                    const isPending = pendingPatchSocket === ch;
                    const occupied = patchRoutes.some((r) => r.fromSocket === ch || r.toSocket === ch);
                    const info = PATCH_SOCKET_TABLE[ch];
                    return (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => clickPatchSocket(ch)}
                        title={info?.shortLabel ?? ch}
                        className={`h-5 w-5 rounded font-mono text-[10px] font-bold transition ${
                          isPending
                            ? 'border border-cyan-300 bg-cyan-500/30 text-cyan-100 ring-1 ring-cyan-400'
                            : occupied
                              ? 'border border-violet-400/60 bg-violet-500/25 text-violet-200 hover:border-red-400/60 hover:bg-red-500/20'
                              : 'border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-violet-400/60 hover:text-white'
                        }`}
                      >
                        {ch}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </details>
    </section>
  );
}
