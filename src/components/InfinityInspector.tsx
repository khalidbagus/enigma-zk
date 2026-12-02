import { AlertTriangle, CheckCircle2, Info, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import {
  ML_DSA_SPECS,
  ML_KEM_SPECS,
  PQC_IMPLEMENTATION_LIMITATIONS,
  PQC_STANDARDS_REFERENCES,
} from '../pqc/algorithms';
import { TOY_LWE_DISCLAIMER } from '../pqc/playground/toyLwe';
import { useEnigmaInfinityStore } from '../store/useEnigmaInfinityStore';
import {
  InstrumentPanel,
  PanelSection,
  StatusLed,
  TelemetryRow,
} from './ui/InstrumentPrimitives';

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
    <InstrumentPanel as="aside" ariaLabel="PQC & Math Telemetry Inspector" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--era-accent)]" />
          <h3 className="truncate text-[11px] font-semibold tracking-[0.08em] text-[var(--ink-primary)] uppercase">
            PQC Telemetry
          </h3>
        </div>
        <StatusLed tone="active" label="PUBLIC METADATA" />
      </div>

      {/* ML-KEM Standardized Metadata */}
      <PanelSection title={kemSpec.id} meta={`Cat ${kemSpec.securityCategory} · k=${kemSpec.k}`}>
        <div className="rounded-[4px] border border-[var(--hairline)] bg-[var(--surface-inset)] px-2.5 py-1.5">
          <TelemetryRow
            label="ek / dk / CT"
            value={`${kemSpec.publicKeyBytes} / ${kemSpec.secretKeyBytes} / ${kemSpec.ciphertextBytes} B`}
          />
          <TelemetryRow
            label="ek SHA-256 fp"
            value={activeKem.publicKeyFingerprint ?? '---- ----'}
            valueClassName="text-[var(--era-accent)]"
          />
          <TelemetryRow
            label="Secret agreement"
            value={
              activeKem.secretsMatch === true
                ? `AGREED (${activeKem.lastDecapsulateMs ?? 0} ms)`
                : activeKem.secretsMatch === false
                  ? 'IMPLICIT MISMATCH'
                  : 'IDLE'
            }
            valueClassName={
              activeKem.secretsMatch
                ? 'text-[#6EE7B7]'
                : activeKem.secretsMatch === false
                  ? 'text-[var(--status-alert)]'
                  : 'text-[var(--ink-secondary)]'
            }
          />
        </div>
      </PanelSection>

      {/* ML-DSA Standardized Metadata */}
      <PanelSection title={dsaSpec.id} meta={`Cat ${dsaSpec.securityCategory} · ${dsaSpec.matrixShape}`}>
        <div className="rounded-[4px] border border-[var(--hairline)] bg-[var(--surface-inset)] px-2.5 py-1.5">
          <TelemetryRow
            label="pk / sk / Sig"
            value={`${dsaSpec.publicKeyBytes} / ${dsaSpec.secretKeyBytes} / ${dsaSpec.signatureBytes} B`}
          />
          <TelemetryRow
            label="Sig fp"
            value={activeDsa.signatureFingerprint ?? '---- ----'}
            valueClassName="text-[var(--era-accent)]"
          />
          <TelemetryRow
            label="Verification"
            value={
              activeDsa.verified === true
                ? `VALID (${activeDsa.lastVerifyMs ?? 0} ms)`
                : activeDsa.verified === false
                  ? 'REJECTED'
                  : 'IDLE'
            }
            valueClassName={
              activeDsa.verified
                ? 'text-[#6EE7B7]'
                : activeDsa.verified === false
                  ? 'text-[var(--status-alert)]'
                  : 'text-[var(--ink-secondary)]'
            }
          />
        </div>
      </PanelSection>

      {/* Authenticated Envelope Layers */}
      {demoResult.envelope ? (
        <PanelSection
          title="Binary Signed Envelope"
          meta={`${demoResult.envelope.totalEnvelopeBytes} B`}
          action={<Lock className="h-3.5 w-3.5 text-[var(--era-accent)]" aria-hidden="true" />}
        >
          <div className="rounded-[4px] border border-[var(--hairline)] bg-[var(--surface-inset)] px-2.5 py-1.5">
            <TelemetryRow label="IV" value={demoResult.envelope.ivHex} />
            <TelemetryRow label="HKDF Salt Hash" value={demoResult.envelope.saltHex} />
            <div className="mt-1 flex items-center gap-1.5 border-t border-[var(--hairline)] pt-1.5 font-mono text-[11px]">
              {demoResult.tampered ? (
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--status-alert)]" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--status-verified)]" />
              )}
              <span className={demoResult.tampered ? 'text-[#FCA5A5]' : 'text-[#6EE7B7]'}>
                {demoResult.tampered
                  ? `Layer failure: ${demoResult.failureLayer.toUpperCase()}`
                  : 'ML-KEM + HKDF + AES-GCM + ML-DSA Verified'}
              </span>
            </div>
          </div>
        </PanelSection>
      ) : null}

      {/* Educational Toy Math Summary */}
      <PanelSection
        title="Playground Readout"
        action={<KeyRound className="h-3.5 w-3.5 text-[var(--era-accent)]" aria-hidden="true" />}
      >
        <div className="rounded-[4px] border border-[var(--hairline)] bg-[var(--surface-inset)] px-2.5 py-1.5">
          <TelemetryRow label="Basis" value={basisMatrix.label} />
          <TelemetryRow
            label="Nearest"
            value={`(${nearestNode.mathCoords.join(',')}) d=${nearestNode.distanceToQuery}`}
            valueClassName="text-[var(--era-accent)]"
          />
          {selectedDelta && selectedNodes.length >= 2 ? (
            <TelemetryRow
              label="Delta vec"
              value={`[${selectedDelta.delta.join(', ')}] len=${selectedDelta.length}`}
            />
          ) : null}
          <TelemetryRow label={`Poly (mod ${polyResult.q})`} value={polyResult.formatted} />
          <TelemetryRow label="Toy LWE b" value={`[${toyLwe.bModQ.join(', ')}]`} />
          <TelemetryRow
            label={`Patchbus (${patchRoutes.length}/3)`}
            value={patchRoutes.map((r) => `${r.fromSocket}->${r.toSocket}`).join(', ') || 'None'}
          />
        </div>
      </PanelSection>

      {/* Event Stream */}
      {events.length > 0 ? (
        <PanelSection title="Metadata Event Log">
          <div className="max-h-28 space-y-1 overflow-y-auto pr-1 font-mono text-[10px]">
            {[...events].reverse().slice(0, 5).map((ev) => (
              <div
                key={ev.id}
                className="rounded-[3px] border border-[var(--hairline)] bg-[var(--surface-inset)] px-2 py-1 text-[var(--ink-primary)]"
              >
                <div className="text-[var(--era-accent)]">{ev.label}</div>
                <div className="truncate text-[var(--ink-secondary)]">{ev.detail}</div>
              </div>
            ))}
          </div>
        </PanelSection>
      ) : null}

      {/* Scientific & Security Disclaimers */}
      <PanelSection>
        <details className="text-[11px] text-[var(--ink-secondary)]">
          <summary className="flex cursor-pointer items-center gap-1.5 font-medium text-[var(--ink-primary)]">
            <Info className="h-3.5 w-3.5 text-[var(--era-accent)]" />
            Standards, Limitations &amp; Toy-Math Boundary
          </summary>
          <p className="mt-1.5 leading-relaxed">{PQC_IMPLEMENTATION_LIMITATIONS}</p>
          <p className="mt-1.5 leading-relaxed text-[#E2A43B]">{TOY_LWE_DISCLAIMER}</p>
          <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[10px]">
            {PQC_STANDARDS_REFERENCES.map((ref) => (
              <li key={ref.name}>
                <a
                  href={ref.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[var(--era-accent)] underline hover:brightness-110"
                >
                  {ref.name}
                </a>{' '}
                — {ref.note}
              </li>
            ))}
          </ul>
        </details>
      </PanelSection>
    </InstrumentPanel>
  );
}
