import { Activity, ShieldAlert, ShieldCheck, Terminal } from 'lucide-react';
import { useQuantumStore } from '../store/useQuantumStore';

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

  return (
    <section className="rounded-2xl border border-cyan-500/30 bg-zinc-950/85 p-4 text-zinc-100 shadow-2xl backdrop-blur-xl">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-cyan-400" />
          <h2 className="text-xs font-bold tracking-wider text-cyan-300 uppercase">
            Protocol Telemetry
          </h2>
        </div>
        <span className="font-mono text-[10px] text-zinc-400">
          {visibleLimit}/{rounds.length} rounds
        </span>
      </div>

      {/* Primary Metrics */}
      <div className="mb-3 grid grid-cols-2 gap-2 font-mono text-[11px]">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-2">
          <div className="text-[10px] text-zinc-400">Basis Agreement</div>
          <div className="text-sm font-bold text-cyan-300">
            {sifting ? `${(sifting.basisAgreementRate * 100).toFixed(1)}%` : '—'}
          </div>
          <div className="text-[10px] text-zinc-500">
            {sifting ? `${sifting.siftedRounds.length} kept / ${sifting.discardedCount} disc` : 'Idle'}
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-2">
          <div className="text-[10px] text-zinc-400">Estimated QBER</div>
          <div
            className={`text-sm font-bold ${
              estimation?.status === 'aborted'
                ? 'text-red-400'
                : estimation?.status === 'accepted'
                  ? 'text-emerald-300'
                  : 'text-zinc-300'
            }`}
          >
            {qberPct}
          </div>
          <div className="text-[10px] text-zinc-500">
            {estimation
              ? `${estimation.mismatches}/${estimation.sampleSize} revealed err`
              : `Thresh: 11.0%`}
          </div>
        </div>
      </div>

      {/* Theoretical vs Observed Note */}
      <div className="mb-3 rounded-xl border border-zinc-800 bg-zinc-900/70 p-2.5 text-[11px]">
        <div className="mb-1 flex items-center justify-between font-semibold text-zinc-300">
          <span className="flex items-center gap-1.5">
            {estimation?.status === 'aborted' ? (
              <ShieldAlert className="h-3.5 w-3.5 text-red-400" />
            ) : (
              <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
            )}
            Error &amp; Security Budget
          </span>
          <span className="font-mono text-[10px] text-zinc-400">
            p={(channelNoise * 100).toFixed(0)}% · Eve {eveEnabled ? 'ON' : 'OFF'}
          </span>
        </div>
        <div className="space-y-1 font-mono text-[10px] text-zinc-400">
          <div>
            Pauli expectation (2p/3 without Eve):{' '}
            <span className="text-sky-300">{expectedNoisePct}</span>
          </div>
          {privacy && (
            <>
              <div>
                h₂(q):{' '}
                <span className="text-zinc-200">
                  {privacy.binaryEntropy !== null ? privacy.binaryEntropy.toFixed(4) : '—'}
                </span>{' '}
                · Secret frac r:{' '}
                <span className="text-cyan-300">{privacy.secretFraction.toFixed(3)}</span>
              </div>
              <div>
                Secret bits est:{' '}
                <span className="text-cyan-300">{privacy.estimatedSecretBits}</span> · Toeplitz out:{' '}
                <span className="text-emerald-300">{privacy.extractedBits.length}</span> bits
              </div>
              <div className="truncate text-zinc-300">
                Key Preview: {privacy.extractedHexPreview || '—'}
              </div>
            </>
          )}
        </div>
        {estimation && (
          <p className="mt-1.5 text-[10px] leading-snug text-zinc-400">{estimation.note}</p>
        )}
      </div>

      {/* Explicit Authentication Assumption */}
      <div className="mb-3 rounded-xl border border-sky-500/20 bg-sky-950/20 px-2.5 py-2 text-[10px] leading-snug text-sky-200/80">
        <strong>Modeling Note:</strong> Classical basis reconciliation and QBER sample exchange assume an authenticated classical channel (preventing MITM tampering on public messages). The front plugboard visualizes classical authentication metadata; quantum secrecy itself relies only on BB84 quantum disturbance.
      </div>

      {/* Recent Photon Rounds */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-2.5">
        <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-zinc-300">
          <Activity className="h-3.5 w-3.5 text-cyan-400" />
          Recent Photon Rounds
        </div>
        {recentRounds.length === 0 ? (
          <div className="py-2 text-center font-mono text-[10px] text-zinc-500">
            Run or Step an experiment to inspect photon-by-photon telemetry.
          </div>
        ) : (
          <div className="max-h-40 space-y-1 overflow-y-auto pr-0.5 font-mono text-[10px]">
            {recentRounds.map((r) => (
              <div
                key={r.roundIndex}
                className="flex items-center justify-between rounded border border-zinc-800/80 bg-zinc-950/70 px-2 py-1"
              >
                <span className="text-zinc-500">#{r.roundIndex + 1}</span>
                <span className="text-cyan-300">
                  A:{r.aliceBit}({r.aliceBasis}·|{r.preparedState}⟩)
                </span>
                {r.eve.intercepted ? (
                  <span className="text-red-400">E:{r.eve.eveBasis}</span>
                ) : (
                  <span className="text-zinc-600">E:—</span>
                )}
                <span className="text-sky-300">
                  B:{r.bobBit}({r.bobBasis})
                </span>
                <span
                  className={
                    r.revealedInSample
                      ? 'text-amber-300'
                      : r.basisMatch
                        ? r.bitError
                          ? 'text-red-400'
                          : 'text-emerald-300'
                        : 'text-zinc-500'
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
      </div>
    </section>
  );
}
