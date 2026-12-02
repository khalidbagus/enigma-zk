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
import { useEffect, useRef } from 'react';
import { GUIDED_PATCH_PRESETS, PATCH_SOCKET_TABLE } from '../pqc/playground/patchRouting';
import { NOISE_LABELS } from '../pqc/playground/vectors';
import type { BasisPresetId, InfinityExperienceId, NoiseDetentLevel, TamperTarget } from '../pqc/types';
import {
  DSA_PARAM_OPTIONS,
  EXPERIENCE_OPTIONS,
  INFINITY_SCENARIOS,
  KEM_PARAM_OPTIONS,
  useEnigmaInfinityStore,
} from '../store/useEnigmaInfinityStore';
import {
  InstrumentButton,
  InstrumentPanel,
  PanelSection,
  SegmentedControl,
  type SegmentedOption,
  StatusLed,
} from './ui/InstrumentPrimitives';
import { pushToast } from './ui/InstrumentToasts';

const SCENARIO_IDS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'] as const;

const EXPERIENCE_SEGMENT_OPTIONS: readonly SegmentedOption<InfinityExperienceId>[] = EXPERIENCE_OPTIONS.map((exp) => ({
  value: exp,
  label: exp === 'math_lab' ? 'Math Lab' : exp === 'ml_kem' ? 'ML-KEM' : 'ML-DSA',
}));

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

  const prevStageRef = useRef(demoResult.stage);
  useEffect(() => {
    if (prevStageRef.current !== demoResult.stage) {
      if (demoResult.stage === 'complete') {
        pushToast({
          title: 'PQC Envelope Verified',
          detail: 'ML-KEM + AES-GCM + ML-DSA valid',
          tone: 'verified',
        });
      } else if (demoResult.stage === 'rejected') {
        pushToast({
          title: 'Tamper Detected — Rejected',
          detail: `${demoResult.failureLayer.toUpperCase()} verification failed`,
          tone: 'alert',
        });
      }
      prevStageRef.current = demoResult.stage;
    }
  }, [demoResult.stage, demoResult.failureLayer]);

  const stageTone =
    demoResult.stage === 'rejected'
      ? 'alert'
      : demoResult.stage === 'complete'
        ? 'verified'
        : isPlaying
          ? 'active'
          : 'idle';

  return (
    <InstrumentPanel ariaLabel="ENIGMA Infinity post-quantum controls" className="space-y-3">
      {/* Experience Selector Tabs + Reset */}
      <div className="flex items-center gap-2">
        <SegmentedControl
          options={EXPERIENCE_SEGMENT_OPTIONS}
          value={experience}
          onChange={setExperience}
          ariaLabel="ENIGMA Infinity experience mode"
          fullWidth
          accentActive
        />
        <InstrumentButton
          variant="ghost"
          size="icon"
          onClick={resetAll}
          title="Reset ENIGMA Infinity experiment"
          aria-label="Reset ENIGMA Infinity experiment"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </InstrumentButton>
      </div>

      {/* 7 Guided Scenarios A..G */}
      <PanelSection
        title="Guided Scenarios"
        meta={INFINITY_SCENARIOS[scenario].shortLabel}
      >
        <div className="grid grid-cols-7 gap-1">
          {SCENARIO_IDS.map((id) => {
            const active = scenario === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => setScenario(id)}
                title={INFINITY_SCENARIOS[id].title}
                className={`min-h-[28px] rounded-[4px] border font-mono text-[11px] font-semibold transition-[background-color,color,border-color] duration-150 ${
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
        <p className="mt-1.5 text-[11px] leading-snug text-[var(--ink-secondary)]">
          {INFINITY_SCENARIOS[scenario].description}
        </p>
      </PanelSection>

      {/* Flagship 4-Stage Message Experience */}
      <PanelSection
        title="4-Stage PQC Pipeline"
        action={<StatusLed tone={stageTone} label={workflowStage.toUpperCase()} />}
      >
        <div className="space-y-2">
          <label className="block">
            <span className="sr-only">PQC message input</span>
            <input
              type="text"
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="Enter message (UTF-8 supported)..."
              className="instrument-input w-full px-2.5 py-1.5 font-mono text-xs"
            />
          </label>

          <div className="grid grid-cols-2 gap-1.5">
            <select
              aria-label="ML-KEM Parameter Set"
              value={kemParamId}
              onChange={(e) => setKemParamId(e.target.value as (typeof KEM_PARAM_OPTIONS)[number])}
              className="instrument-input min-h-[30px] px-2 py-1 font-mono text-[11px] text-[var(--ink-primary)]"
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
              className="instrument-input min-h-[30px] px-2 py-1 font-mono text-[11px] text-[var(--ink-primary)]"
            >
              {DSA_PARAM_OPTIONS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <InstrumentButton
              variant="primary"
              disabled={isRunningCrypto}
              onClick={() => void runCompleteMessageDemo()}
              className="flex-1"
            >
              <Play className="h-3.5 w-3.5" />
              {isRunningCrypto ? 'Computing…' : 'Run Complete Demo'}
            </InstrumentButton>
            <InstrumentButton
              variant="ghost"
              size="icon"
              onClick={() => (isPaused ? resumePlayback() : pausePlayback())}
              disabled={!isPlaying && !isPaused}
              title={isPaused ? 'Resume animation' : 'Pause animation'}
              aria-label={isPaused ? 'Resume pipeline animation' : 'Pause pipeline animation'}
            >
              <Pause className="h-3.5 w-3.5" />
            </InstrumentButton>
            <InstrumentButton
              variant="ghost"
              size="icon"
              onClick={stepPlayback}
              title="Step stage"
              aria-label="Step pipeline stage"
            >
              <SkipForward className="h-3.5 w-3.5" />
            </InstrumentButton>
            <InstrumentButton
              variant="ghost"
              size="sm"
              disabled={!demoResult.envelope}
              onClick={replayPlayback}
              title="Replay stages"
            >
              Replay
            </InstrumentButton>
            <InstrumentButton
              variant="ghost"
              size="sm"
              active={playbackSpeed === 0.5}
              aria-pressed={playbackSpeed === 0.5}
              onClick={() => setPlaybackSpeed(playbackSpeed === 1 ? 0.5 : 1)}
              title="Toggle slow animation speed (0.5x / 1x)"
              className="font-mono tabular-nums"
            >
              {playbackSpeed === 0.5 ? '0.5×' : '1×'}
            </InstrumentButton>
          </div>

          {/* Live Cipher Stream */}
          <div className="space-y-1.5 rounded-[4px] border border-[var(--hairline)] bg-[var(--surface-inset)] p-2">
            <div className="flex items-center justify-between gap-2">
              <InstrumentButton
                variant="ghost"
                size="sm"
                active={liveCipherMode}
                aria-pressed={liveCipherMode}
                onClick={() => setLiveCipherMode(!liveCipherMode)}
              >
                Live Cipher Stream: {liveCipherMode ? 'ON (Type A–Z)' : 'OFF'}
              </InstrumentButton>
              {liveCipherMode && (livePlainStream || liveCipherStream) ? (
                <button
                  type="button"
                  onClick={clearLiveCipherStream}
                  className="text-[11px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                >
                  Clear
                </button>
              ) : (
                <span className="font-mono text-[10px] text-[var(--ink-secondary)]">
                  ML-KEM → AES-GCM
                </span>
              )}
            </div>
            {liveCipherMode ? (
              <div className="space-y-0.5 font-mono text-[10px]">
                <div className="truncate text-[var(--ink-secondary)]">
                  IN: <span className="text-[var(--ink-primary)]">{livePlainStream || '(press A–Z keys)'}</span>
                </div>
                <div className="truncate text-[var(--ink-secondary)]">
                  CIPHER LAMP: <span className="text-[var(--era-accent)]">{liveCipherStream || '—'}</span>
                </div>
              </div>
            ) : null}
          </div>

          {/* Recovery / Rejection Result Banner */}
          {demoResult.stage === 'complete' && demoResult.recoveredMessage !== null ? (
            <div className="space-y-0.5 rounded-[4px] border border-[var(--status-verified-border)] bg-[var(--status-verified-soft)] px-2.5 py-2 font-mono text-[11px] text-[#6EE7B7]">
              <div className="flex items-center gap-1.5 font-semibold">
                <CheckCircle2 className="h-3.5 w-3.5 text-[var(--status-verified)]" />
                SIGNATURE: VALID · GCM AUTH: VERIFIED
              </div>
              <div className="text-[var(--ink-primary)]">
                RECOVERED MESSAGE: {demoResult.recoveredMessage}
              </div>
            </div>
          ) : demoResult.stage === 'rejected' ? (
            <div className="space-y-0.5 rounded-[4px] border border-[var(--status-alert-border)] bg-[var(--status-alert-soft)] px-2.5 py-2 font-mono text-[11px] text-[#FCA5A5]">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="h-3.5 w-3.5 text-[var(--status-alert)]" />
                REJECTED ({demoResult.failureLayer.toUpperCase()})
              </div>
              <div className="text-[10px] text-[#FCA5A5]">{demoResult.failureReason}</div>
            </div>
          ) : null}

          {/* Guarded Tamper Switch Controls */}
          <div className="flex items-center gap-1.5 pt-0.5">
            <InstrumentButton
              variant={tamperEnabled ? 'danger' : 'ghost'}
              size="sm"
              active={tamperEnabled}
              aria-pressed={tamperEnabled}
              onClick={() => void toggleTamperSwitch()}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Tamper: {tamperEnabled ? 'ON' : 'OFF'}
            </InstrumentButton>
            <select
              aria-label="Tamper target artifact"
              value={tamperTarget}
              onChange={(e) => void setTamperTarget(e.target.value as TamperTarget)}
              className="instrument-input min-h-[28px] flex-1 px-2 py-1 font-mono text-[11px]"
            >
              <option value="signature">Copy: ML-DSA Signature</option>
              <option value="message">Copy: Signed Message</option>
              <option value="signed_envelope">Copy: Envelope Header</option>
              <option value="kem_ciphertext">Standalone: ML-KEM CT</option>
              <option value="aes_ciphertext">Standalone: AES-GCM CT</option>
            </select>
          </div>
        </div>
      </PanelSection>

      {/* Individual Stage / Algorithm Controls */}
      {experience === 'ml_kem' ? (
        <PanelSection title="ML-KEM Stage Steps">
          <div className="grid grid-cols-3 gap-1.5">
            <InstrumentButton variant="secondary" size="sm" onClick={runKemKeygen}>
              <KeyRound className="h-3 w-3 text-[var(--era-accent)]" />
              1. KeyGen
            </InstrumentButton>
            <InstrumentButton variant="secondary" size="sm" onClick={runKemEncapsulate}>
              2. Encaps
            </InstrumentButton>
            <InstrumentButton variant="secondary" size="sm" onClick={runKemDecapsulate}>
              3. Decaps
            </InstrumentButton>
          </div>
        </PanelSection>
      ) : experience === 'ml_dsa' ? (
        <PanelSection title="ML-DSA Stage Steps">
          <div className="grid grid-cols-3 gap-1.5">
            <InstrumentButton variant="secondary" size="sm" onClick={runDsaKeygen}>
              <KeyRound className="h-3 w-3 text-[var(--era-accent)]" />
              1. KeyGen
            </InstrumentButton>
            <InstrumentButton variant="secondary" size="sm" onClick={runDsaSign}>
              2. Sign
            </InstrumentButton>
            <InstrumentButton variant="secondary" size="sm" onClick={runDsaVerify}>
              <ShieldCheck className="h-3 w-3 text-[var(--era-accent)]" />
              3. Verify
            </InstrumentButton>
          </div>
        </PanelSection>
      ) : (
        <PanelSection
          title="Lattice & Noise Controls"
          action={
            <div className="flex items-center gap-2">
              <Sliders className="h-3.5 w-3.5 text-[var(--era-accent)]" aria-hidden="true" />
              <button
                type="button"
                onClick={resetLatticePlayground}
                className="text-[11px] font-medium text-[var(--era-accent)] hover:underline"
              >
                Reset grid
              </button>
            </div>
          }
        >
          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-1">
              {(['orthogonal', 'skewed', 'shear'] as BasisPresetId[]).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  aria-pressed={basisPreset === preset}
                  onClick={() => setBasisPreset(preset)}
                  className={`min-h-[26px] rounded-[4px] border text-[10px] font-semibold uppercase transition-[background-color,color,border-color] duration-150 ${
                    basisPreset === preset
                      ? 'border-[var(--era-accent)] bg-[var(--era-accent)] text-[var(--era-accent-ink)]'
                      : 'border-[var(--hairline)] bg-[var(--surface-inset)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            <label className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-secondary)]">
              <span className="font-mono tabular-nums">Shear ({basisShear.toFixed(2)})</span>
              <input
                type="range"
                min={-0.35}
                max={0.35}
                step={0.05}
                value={basisShear}
                onChange={(e) =>
                  setBasisPreset(basisPreset === 'orthogonal' ? 'shear' : basisPreset, Number(e.target.value))
                }
                className="w-36 accent-[var(--era-accent)]"
              />
            </label>

            <label className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-secondary)]">
              <span className="font-mono tabular-nums">Query X ({queryPoint[0].toFixed(2)})</span>
              <input
                type="range"
                min={0}
                max={4}
                step={0.1}
                value={queryPoint[0]}
                onChange={(e) => setQueryPoint([Number(e.target.value), queryPoint[1], queryPoint[2]])}
                className="w-36 accent-[var(--era-accent)]"
              />
            </label>

            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] text-[var(--ink-secondary)]">Noise Dial:</span>
              <div className="flex gap-1">
                {([0, 1, 2, 3] as NoiseDetentLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    aria-pressed={noiseLevel === lvl}
                    onClick={() => setNoiseLevel(lvl)}
                    className={`min-h-[24px] rounded-[3px] border px-2 font-mono text-[10px] font-semibold tabular-nums ${
                      noiseLevel === lvl
                        ? 'border-[var(--era-accent)] bg-[var(--era-accent)] text-[var(--era-accent-ink)]'
                        : 'border-[var(--hairline)] bg-[var(--surface-inset)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {NOISE_LABELS[lvl]}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 border-t border-[var(--hairline)] pt-2">
              <InstrumentButton variant="ghost" size="sm" onClick={stepPolynomialStage}>
                Step Poly Roller
              </InstrumentButton>
              <InstrumentButton
                variant="ghost"
                size="sm"
                onClick={() =>
                  setPolyOperands(polyF, polyG, polyQ, polyOp === 'multiply' ? 'add' : 'multiply')
                }
              >
                Op: {polyOp.toUpperCase()}
              </InstrumentButton>
              <InstrumentButton
                variant="ghost"
                size="sm"
                active={toyLwe.noiseEnabled}
                onClick={() => regenerateToyLwe(!toyLwe.noiseEnabled)}
              >
                LWE e: {toyLwe.noiseEnabled ? 'ON' : 'OFF'}
              </InstrumentButton>
            </div>
            <div className="font-mono text-[10px] tabular-nums text-[var(--ink-secondary)]">
              Nearest: {nearestNode.nodeId.replace('INF_LATTICE_NODE_', '')} (d={nearestNode.distanceToQuery}) · Poly={polyResult.formatted}
            </div>
          </div>
        </PanelSection>
      )}

      {/* Patchbay Preset Bar */}
      <PanelSection>
        <details className="text-[11px]">
          <summary className="flex cursor-pointer items-center justify-between font-medium text-[var(--ink-primary)]">
            <span className="flex items-center gap-1.5">
              <Cable className="h-3.5 w-3.5 text-[var(--era-accent)]" />
              Educational Patchbay Routing
            </span>
            <span className="font-mono text-[10px] text-[var(--ink-secondary)]">
              Click Sockets A–Z
            </span>
          </summary>
          <div className="mt-2.5 space-y-2">
            {patchStatusMessage ? (
              <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[var(--era-accent)]">
                <span>{patchStatusMessage}</span>
                {pendingPatchSocket ? (
                  <button
                    type="button"
                    onClick={cancelPendingPatch}
                    className="shrink-0 rounded-[3px] border border-[var(--status-alert-border)] bg-[var(--status-alert-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[#FCA5A5]"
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
                  className="rounded-[3px] border border-[var(--era-accent-border)] bg-[var(--era-accent-soft)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--ink-primary)] hover:border-[var(--status-alert-border)] hover:bg-[var(--status-alert-soft)]"
                >
                  {r.fromSocket}→{r.toSocket} ×
                </button>
              ))}
              {patchRoutes.length > 0 ? (
                <button
                  type="button"
                  onClick={clearAllPatchRoutes}
                  className="rounded-[3px] border border-[var(--hairline-strong)] bg-[var(--surface-inset)] px-1.5 py-0.5 text-[10px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                >
                  Unplug All
                </button>
              ) : (
                <span className="font-mono text-[10px] text-[var(--ink-secondary)]">
                  0/3 cables plugged
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-1">
              {GUIDED_PATCH_PRESETS.map((p, idx) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyGuidedPatchPreset(idx)}
                  className="rounded-[3px] border border-[var(--hairline)] bg-[var(--surface-inset)] px-2 py-1 text-[10px] text-[var(--ink-primary)] hover:border-[var(--era-accent-border)]"
                >
                  {p.label}
                </button>
              ))}
              <button
                type="button"
                onClick={resetPatchRoutes}
                className="rounded-[3px] border border-[var(--hairline)] bg-[var(--surface-inset)] px-2 py-1 text-[10px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              >
                Default
              </button>
            </div>
            {/* Direct 2D Companion A-Z Patch Matrix */}
            <div className="space-y-1 border-t border-[var(--hairline)] pt-2">
              {[
                { title: 'Sources', letters: 'ABCDEFGHI' },
                { title: 'Processors', letters: 'JKLMNOPQR' },
                { title: 'Sinks', letters: 'STUVWXYZ' },
              ].map((row) => (
                <div key={row.title} className="flex items-center gap-1">
                  <span className="w-16 shrink-0 font-mono text-[9px] text-[var(--ink-secondary)]">
                    {row.title}
                  </span>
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
                          aria-label={`Patch socket ${ch}${info?.shortLabel ? ` (${info.shortLabel})` : ''}`}
                          className={`h-5 w-5 rounded-[3px] border font-mono text-[10px] font-semibold transition-[background-color,color,border-color] duration-150 ${
                            isPending
                              ? 'border-[var(--era-accent)] bg-[var(--era-accent)] text-[var(--era-accent-ink)]'
                              : occupied
                                ? 'border-[var(--era-accent-border)] bg-[var(--era-accent-soft)] text-[var(--ink-primary)] hover:border-[var(--status-alert-border)]'
                                : 'border-[var(--hairline)] bg-[var(--surface-inset)] text-[var(--ink-secondary)] hover:border-[var(--hairline-strong)] hover:text-[var(--ink-primary)]'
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
      </PanelSection>
    </InstrumentPanel>
  );
}
