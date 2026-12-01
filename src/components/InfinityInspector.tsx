import { AlertTriangle, CheckCircle2, Info, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import {
  ML_DSA_SPECS,
  ML_KEM_SPECS,
  PQC_IMPLEMENTATION_LIMITATIONS,
  PQC_STANDARDS_REFERENCES,
} from '../pqc/algorithms';
import { TOY_LWE_DISCLAIMER } from '../pqc/playground/toyLwe';
import { useEnigmaInfinityStore } from '../store/useEnigmaInfinityStore';

export function InfinityInspector() {
  const kemParamId = useEnigmaInfinityStore((s) => s.kemParamId);
  const dsaParamId = useEnigmaInfinityStore((s) => s.dsaParamId);
  const standaloneKemMeta = useEnigmaInfinityStore((s) => s.standaloneKemMeta);
  const standaloneDsaMeta = useEnigmaInfinityStore((s) => s.standaloneDsaMeta);
  const demoResult = useEnigmaInfinityStore((s) => s.demoResult);
  const patchRoutes = useEnigmaInfinityStore((s) => s.patchRoutes);
  const events = useEnigmaInfinityStore((s) => s.events);
  const basisMatrix = useEnigmaInfinityStore((s) => s.basisMatrix);
  const nearestNode = useEnigmaInfinityStore((s) => s.nearestNode);
  const selectedNodes = useEnigmaInfinityStore((s) => s.selectedNodes);
  const selectedDelta = useEnigmaInfinityStore((s) => s.selectedDelta);
  const toyLwe = useEnigmaInfinityStore((s) => s.toyLwe);
  const polyResult = useEnigmaInfinityStore((s) => s.polyResult);

  const kemSpec = ML_KEM_SPECS[kemParamId];
  const dsaSpec = ML_DSA_SPECS[dsaParamId];
  const activeKem = demoResult.stage !== 'idle' ? demoResult.kem : standaloneKemMeta;
  const activeDsa = demoResult.stage !== 'idle' ? demoResult.dsa : standaloneDsaMeta;

  return (
    <aside className="space-y-3 rounded-2xl border border-violet-500/30 bg-zinc-950/82 p-4 text-xs text-zinc-200 shadow-2xl backdrop-blur-xl">
      <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
        <div className="flex items-center gap-2 font-semibold text-violet-200">
          <ShieldCheck className="h-4 w-4 text-violet-400" />
          PQC & Math Telemetry Inspector
        </div>
        <span className="rounded bg-violet-500/20 px-1.5 py-0.5 font-mono text-[10px] text-violet-300">
          PUBLIC METADATA ONLY
        </span>
      </div>

      {/* Standardized Crypto Metadata */}
      <div className="space-y-1.5 rounded-xl border border-zinc-800 bg-zinc-900/60 p-2.5 font-mono text-[11px]">
        <div className="flex items-center justify-between text-violet-300">
          <span>{kemSpec.id}</span>
          <span>Cat {kemSpec.securityCategory} · k={kemSpec.k}</span>
        </div>
        <div className="flex justify-between text-zinc-400">
          <span>ek / dk / CT:</span>
          <span className="text-zinc-200">
            {kemSpec.publicKeyBytes} / {kemSpec.secretKeyBytes} / {kemSpec.ciphertextBytes} B
          </span>
        </div>
        <div className="flex justify-between text-zinc-400">
          <span>ek SHA-256 fp:</span>
          <span className="text-violet-200">{activeKem.publicKeyFingerprint ?? '---- ----'}</span>
        </div>
        <div className="flex justify-between text-zinc-400">
          <span>Secret agreement:</span>
          <span className={activeKem.secretsMatch ? 'text-amber-300' : activeKem.secretsMatch === false ? 'text-red-400' : 'text-zinc-400'}>
            {activeKem.secretsMatch === true
              ? `AGREED (${activeKem.lastDecapsulateMs ?? 0} ms)`
              : activeKem.secretsMatch === false
                ? 'IMPLICIT MISMATCH'
                : 'IDLE'}
          </span>
        </div>
      </div>

      <div className="space-y-1.5 rounded-xl border border-zinc-800 bg-zinc-900/60 p-2.5 font-mono text-[11px]">
        <div className="flex items-center justify-between text-violet-300">
          <span>{dsaSpec.id}</span>
          <span>Cat {dsaSpec.securityCategory} · {dsaSpec.matrixShape}</span>
        </div>
        <div className="flex justify-between text-zinc-400">
          <span>pk / sk / Sig:</span>
          <span className="text-zinc-200">
            {dsaSpec.publicKeyBytes} / {dsaSpec.secretKeyBytes} / {dsaSpec.signatureBytes} B
          </span>
        </div>
        <div className="flex justify-between text-zinc-400">
          <span>Sig fp:</span>
          <span className="text-violet-200">{activeDsa.signatureFingerprint ?? '---- ----'}</span>
        </div>
        <div className="flex justify-between text-zinc-400">
          <span>Verification:</span>
          <span className={activeDsa.verified ? 'text-emerald-300' : activeDsa.verified === false ? 'text-red-400' : 'text-zinc-400'}>
            {activeDsa.verified === true
              ? `VALID (${activeDsa.lastVerifyMs ?? 0} ms)`
              : activeDsa.verified === false
                ? 'REJECTED'
                : 'IDLE'}
          </span>
        </div>
      </div>

      {/* Authenticated Envelope Layers */}
      {demoResult.envelope ? (
        <div className="space-y-1 rounded-xl border border-zinc-800 bg-zinc-900/60 p-2.5 font-mono text-[11px]">
          <div className="flex items-center gap-1.5 text-amber-300">
            <Lock className="h-3.5 w-3.5" />
            Binary Signed Envelope ({demoResult.envelope.totalEnvelopeBytes} B)
          </div>
          <div className="text-zinc-400">IV: {demoResult.envelope.ivHex}</div>
          <div className="text-zinc-400">HKDF Salt Hash: {demoResult.envelope.saltHex}</div>
          <div className="flex items-center gap-1.5 pt-1">
            {demoResult.tampered ? (
              <AlertTriangle className="h-3.5 w-3.5 text-red-400" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            )}
            <span className={demoResult.tampered ? 'text-red-300' : 'text-emerald-300'}>
              {demoResult.tampered
                ? `Layer failure: ${demoResult.failureLayer.toUpperCase()}`
                : 'ML-KEM + HKDF + AES-GCM + ML-DSA Verified'}
            </span>
          </div>
        </div>
      ) : null}

      {/* Educational Toy Math Summary */}
      <div className="space-y-1.5 rounded-xl border border-zinc-800 bg-zinc-900/60 p-2.5 font-mono text-[11px]">
        <div className="flex items-center gap-1.5 text-violet-300">
          <KeyRound className="h-3.5 w-3.5" />
          Educational Playground Readout
        </div>
        <div className="text-zinc-300">Basis: {basisMatrix.label}</div>
        <div className="text-zinc-400">
          Nearest: <span className="text-violet-200">({nearestNode.mathCoords.join(',')})</span> d={nearestNode.distanceToQuery}
        </div>
        {selectedDelta && selectedNodes.length >= 2 ? (
          <div className="text-zinc-400">
            Delta vec: [{selectedDelta.delta.join(', ')}] len={selectedDelta.length}
          </div>
        ) : null}
        <div className="text-zinc-400">
          Poly (mod {polyResult.q}): {polyResult.formatted}
        </div>
        <div className="text-zinc-400">
          Toy LWE b: [{toyLwe.bModQ.join(', ')}]
        </div>
        <div className="text-zinc-400">
          Patchbus ({patchRoutes.length}/3):{' '}
          {patchRoutes.map((r) => `${r.fromSocket}->${r.toSocket}`).join(', ') || 'None'}
        </div>
      </div>

      {/* Event Stream */}
      {events.length > 0 ? (
        <div className="space-y-1 rounded-xl border border-zinc-800 bg-zinc-900/60 p-2.5">
          <div className="text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">
            Safe Metadata Event Log
          </div>
          <div className="max-h-28 space-y-1 overflow-y-auto pr-1 font-mono text-[10px]">
            {[...events].reverse().slice(0, 5).map((ev) => (
              <div key={ev.id} className="rounded bg-zinc-950/80 px-2 py-1 text-zinc-300">
                <div className="text-violet-300">{ev.label}</div>
                <div className="truncate text-zinc-500">{ev.detail}</div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Scientific & Security Disclaimers */}
      <details className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-2 text-[11px] text-zinc-400">
        <summary className="flex cursor-pointer items-center gap-1.5 font-medium text-zinc-300">
          <Info className="h-3.5 w-3.5 text-violet-400" />
          Standards, Limitations & Toy-Math Boundary
        </summary>
        <p className="mt-1.5 leading-relaxed">{PQC_IMPLEMENTATION_LIMITATIONS}</p>
        <p className="mt-1.5 leading-relaxed text-amber-200/80">{TOY_LWE_DISCLAIMER}</p>
        <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[10px]">
          {PQC_STANDARDS_REFERENCES.map((ref) => (
            <li key={ref.name}>
              <a
                href={ref.url}
                target="_blank"
                rel="noreferrer"
                className="text-violet-300 underline hover:text-violet-200"
              >
                {ref.name}
              </a>{' '}
              — {ref.note}
            </li>
          ))}
        </ul>
      </details>
    </aside>
  );
}
