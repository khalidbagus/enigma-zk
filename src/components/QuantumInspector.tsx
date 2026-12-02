import { Activity, ShieldAlert, ShieldCheck, Terminal } from 'lucide-react';
import { useQuantumStore } from '../store/useQuantumStore';
import {
  InstrumentPanel,
  PanelSection,
  StatusLed,
  TelemetryRow,
} from './ui/InstrumentPrimitives';

export function QuantumInspector() {
  const experiment = useQuantumStore((s) => s.experiment);
  const channelNoise = useQuantumStore((s) => s.channelNoise);
  const eveEnabled = useQuantumStore((s) => s.eveEnabled);
  const playbackRoundIndex = useQuantumStore((s) => s.playbackRoundIndex);
  const isPlaying = useQuantumStore((s) => s.isPlaying);

  const rounds = experiment?.rounds ?? [];
  const sifting = experiment?.sifting;
  const estimation = experiment?.estimation;
  const privacy = experiment?.privacy;

  const qberPct =
    estimation && estimation.qber !== null ? `${(estimation.qber * 100).toFixed(2)}%` : '—';
  const expectedNoisePct = `${((2 * channelNoise) / 3 * 100).toFixed(1)}%`;

  const visibleLimit =
    rounds.length === 0 ? 0 : isPlaying ? Math.min(rounds.length, playbackRoundIndex + 1) : rounds.length;
  const recentRounds = rounds.slice(Math.max(0, visibleLimit - 8), visibleLimit).reverse();

  const budgetTone =
    estimation?.status === 'aborted'
      ? 'alert'
      : estimation?.status === 'accepted'
        ? 'verified'
        : 'idle';

  return (
    <InstrumentPanel as="aside" ariaLabel="Protocol Telemetry" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-[var(--era-accent)]" />
          <h2 className="text-[11px] font-semibold tracking-[0.08em] text-[var(--ink-primary)] uppercase">
            Protocol Telemetry
          </h2>
        </div>
        <span className="font-mono text-[10px] tabular-nums text-[var(--ink-secondary)]">
          {visibleLimit}/{rounds.length} rounds
        </span>
      </div>

      {/* Primary Metrics */}
      <PanelSection title="Sifting & QBER">
        <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
          <div className="rounded-[4px] border border-[var(--hairline)] bg-[var(--surface-inset)] p-2">
            <div className="text-[10px] text-[var(--ink-secondary)]">Basis Agreement</div>
            <div className="text-sm font-semibold tabular-nums text-[var(--era-accent)]">
              {sifting ? `${(sifting.basisAgreementRate * 100).toFixed(1)}%` : '—'}
            </div>
            <div className="text-[10px] tabular-nums text-[var(--ink-secondary)]">
              {sifting ? `${sifting.siftedRounds.length} kept / ${sifting.discardedCount} disc` : 'Idle'}
            </div>
          </div>

          <div className="rounded-[4px] border border-[var(--hairline)] bg-[var(--surface-inset)] p-2">
            <div className="text-[10px] text-[var(--ink-secondary)]">Estimated QBER</div>
            <div
              className={`text-sm font-semibold tabular-nums ${
                estimation?.status === 'aborted'
                  ? 'text-[var(--status-alert)]'
                  : estimation?.status === 'accepted'
                    ? 'text-[var(--status-verified)]'
                    : 'text-[var(--ink-primary)]'
              }`}
            >
              {qberPct}
            </div>
            <div className="text-[10px] tabular-nums text-[var(--ink-secondary)]">
              {estimation
                ? `${estimation.mismatches}/${estimation.sampleSize} revealed err`
                : 'Thresh: 11.0%'}
            </div>
          </div>
        </div>
      </PanelSection>

      {/* Theoretical vs Observed Note */}
      <PanelSection
        title="Error & Security Budget"
        action={
          <StatusLed
            tone={budgetTone}
            label={`p=${(channelNoise * 100).toFixed(0)}% · ${eveEnabled ? 'EVE ON' : 'EVE OFF'}`}
          />
        }
      >
        <div className="rounded-[4px] border border-[var(--hairline)] bg-[var(--surface-inset)] px-2.5 py-1.5">
          <TelemetryRow
            label="Pauli (2p/3)"
            value={expectedNoisePct}
            valueClassName="text-[var(--era-accent)]"
          />
          {privacy ? (
            <>
              <TelemetryRow
                label="h₂(q)"
                value={privacy.binaryEntropy !== null ? privacy.binaryEntropy.toFixed(4) : '—'}
              />
              <TelemetryRow
                label="Secret frac r"
                value={privacy.secretFraction.toFixed(3)}
                valueClassName="text-[var(--era-accent)]"
              />
              <TelemetryRow
                label="Est / Toeplitz"
                value={`${privacy.estimatedSecretBits} / ${privacy.extractedBits.length} b`}
                valueClassName="text-[#6EE7B7]"
              />
              <TelemetryRow label="Key Preview" value={privacy.extractedHexPreview || '—'} />
            </>
          ) : null}
        </div>
        {estimation ? (
          <p className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-snug text-[var(--ink-secondary)]">
            {estimation.status === 'aborted' ? (
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--status-alert)]" />
            ) : (
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--era-accent)]" />
            )}
            <span>{estimation.note}</span>
          </p>
        ) : null}
      </PanelSection>

      {/* Explicit Authentication Assumption */}
      <PanelSection title="Authentication Model">
        <p className="text-[11px] leading-snug text-[var(--ink-secondary)]">
          Classical basis reconciliation and QBER sample exchange assume an authenticated classical channel. The front plugboard visualizes classical auth metadata; quantum secrecy relies strictly on BB84 disturbance.
        </p>
      </PanelSection>

      {/* Recent Photon Rounds */}
      <PanelSection
        title="Recent Photon Rounds"
        action={<Activity className="h-3.5 w-3.5 text-[var(--era-accent)]" aria-hidden="true" />}
      >
        {recentRounds.length === 0 ? (
          <div className="rounded-[4px] border border-dashed border-[var(--hairline)] py-2.5 text-center font-mono text-[10px] text-[var(--ink-secondary)]">
            Run or Step an experiment to inspect photon-by-photon telemetry.
          </div>
        ) : (
          <div className="max-h-40 space-y-1 overflow-y-auto pr-0.5 font-mono text-[10px] tabular-nums">
            {recentRounds.map((r) => (
              <div
                key={r.roundIndex}
                className="flex items-center justify-between rounded-[3px] border border-[var(--hairline)] bg-[var(--surface-inset)] px-2 py-1"
              >
                <span className="text-[var(--ink-secondary)]">#{r.roundIndex + 1}</span>
                <span className="text-[var(--era-accent)]">
                  A:{r.aliceBit}({r.aliceBasis}·|{r.preparedState}⟩)
                </span>
                {r.eve.intercepted ? (
                  <span className="text-[var(--status-alert)]">E:{r.eve.eveBasis}</span>
                ) : (
                  <span className="text-[var(--ink-muted)]">E:—</span>
                )}
                <span className="text-[var(--ink-primary)]">
                  B:{r.bobBit}({r.bobBasis})
                </span>
                <span
                  className={
                    r.revealedInSample
                      ? 'text-[#E2A43B]'
                      : r.basisMatch
                        ? r.bitError
                          ? 'text-[var(--status-alert)]'
                          : 'text-[var(--status-verified)]'
                        : 'text-[var(--ink-secondary)]'
                  }
                >
                  {r.revealedInSample
                    ? r.bitError
                      ? 'QBER ERR'
                      : 'SAMPLE'
                    : r.basisMatch
                      ? r.bitError
                        ? 'ERR'
                        : 'KEEP'
                      : 'DISC'}
                </span>
              </div>
            ))}
          </div>
        )}
      </PanelSection>
    </InstrumentPanel>
  );
}
