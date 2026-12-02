import { ShieldCheck } from 'lucide-react';
import { canonicalizeMachineKey } from '../enigma/engine';
import { useEnigmaStore } from '../store/useEnigmaStore';
import {
  InstrumentPanel,
  PanelSection,
  StatusLed,
  TelemetryRow,
} from './ui/InstrumentPrimitives';

export function ZkInspector() {
  const telemetry = useEnigmaStore((s) => s.telemetry);
  const keyConfig = useEnigmaStore((s) => s.keyConfig);

  const liveCanonical = canonicalizeMachineKey(keyConfig);

  return (
    <InstrumentPanel as="aside" ariaLabel="Zero-Knowledge Inspector" className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--era-accent)]" />
          <div>
            <h3 className="text-[11px] font-semibold tracking-[0.08em] text-[var(--ink-primary)] uppercase">
              Zero-Knowledge Inspector
            </h3>
            <p className="text-[11px] text-[var(--ink-secondary)]">
              Client-side telemetry only
            </p>
          </div>
        </div>
        <StatusLed tone="active" label="LOCAL ONLY" />
      </div>

      <PanelSection title="Canonical Mechanical Key (AAD + IKM)">
        <div className="break-all rounded-[4px] border border-[var(--hairline)] bg-[var(--surface-inset)] p-2 font-mono text-[11px] text-[var(--era-accent)]">
          {liveCanonical}
        </div>
        <div className="mt-2 rounded-[4px] border border-[var(--hairline)] bg-[var(--surface-inset)] px-2.5 py-1.5">
          <TelemetryRow
            label="KDF"
            value={`PBKDF2 (${telemetry ? telemetry.iterations.toLocaleString() : '250,000'})`}
          />
          <TelemetryRow label="Cipher" value="AES-256-GCM" />
        </div>
      </PanelSection>

      {telemetry ? (
        <PanelSection title="Payload Telemetry">
          <div className="space-y-2 font-mono text-[11px]">
            <div>
              <div className="mb-0.5 text-[10px] text-[var(--ink-secondary)] uppercase">
                Salt (16B CSPRNG Hex)
              </div>
              <div className="break-all rounded-[4px] border border-[var(--hairline)] bg-[var(--surface-inset)] p-2 text-[var(--ink-primary)]">
                {telemetry.saltHex}
              </div>
            </div>

            <div>
              <div className="mb-0.5 text-[10px] text-[var(--ink-secondary)] uppercase">
                IV / Nonce (12B CSPRNG Hex)
              </div>
              <div className="break-all rounded-[4px] border border-[var(--hairline)] bg-[var(--surface-inset)] p-2 text-[var(--ink-primary)]">
                {telemetry.ivHex}
              </div>
            </div>

            <div className="rounded-[4px] border border-[var(--hairline)] bg-[var(--surface-inset)] px-2.5 py-1.5">
              <TelemetryRow label="Plain" value={`${telemetry.plaintextBytes || '—'} B`} />
              <TelemetryRow label="Deflate" value={`${telemetry.compressedBytes} B`} />
              <TelemetryRow label="URL Hash" value={`${telemetry.urlLength} ch`} />
            </div>

            <div>
              <div className="mb-0.5 text-[10px] text-[var(--ink-secondary)] uppercase">
                Ciphertext + 16B GCM Tag (Hex)
              </div>
              <div className="max-h-28 overflow-y-auto break-all rounded-[4px] border border-[var(--hairline)] bg-[var(--surface-inset)] p-2 text-[10px] text-[#6EE7B7]">
                {telemetry.ciphertextHex}
              </div>
            </div>
          </div>
        </PanelSection>
      ) : (
        <PanelSection>
          <p className="rounded-[4px] border border-dashed border-[var(--hairline-strong)] p-3 text-xs text-[var(--ink-secondary)]">
            Encrypt a secret or load a <code className="text-[var(--ink-primary)]">#v1.</code> link to inspect live Salt, IV, compression stats, and authenticated ciphertext bytes.
          </p>
        </PanelSection>
      )}
    </InstrumentPanel>
  );
}
