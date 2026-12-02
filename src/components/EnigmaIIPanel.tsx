import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  KeyRound,
  Lock,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  StepForward,
  Unlock,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useEnigmaIIStore } from '../store/useEnigmaIIStore';
import {
  InstrumentButton,
  InstrumentPanel,
  PanelSection,
  SegmentedControl,
  type SegmentedOption,
  StatusLed,
  TelemetryRow,
} from './ui/InstrumentPrimitives';
import { pushToast } from './ui/InstrumentToasts';

type EnigmaIITab = 'cipher' | 'rounds';

const ENIGMA_II_TABS: readonly SegmentedOption<EnigmaIITab>[] = [
  { value: 'cipher', label: 'Cipher & Key' },
  { value: 'rounds', label: '14-Round Lab' },
];

export function EnigmaIIPanel() {
  const [tab, setTab] = useState<EnigmaIITab>('cipher');

  const plaintext = useEnigmaIIStore((s) => s.plaintext);
  const aad = useEnigmaIIStore((s) => s.aad);
  const setPlaintext = useEnigmaIIStore((s) => s.setPlaintext);
  const setAad = useEnigmaIIStore((s) => s.setAad);
  const cartridge = useEnigmaIIStore((s) => s.cartridge);
  const keyInserted = useEnigmaIIStore((s) => s.keyInserted);
  const keyCartridgeStatus = useEnigmaIIStore((s) => s.keyCartridgeStatus);
  const insertKeyCartridge = useEnigmaIIStore((s) => s.insertKeyCartridge);
  const ejectKeyCartridge = useEnigmaIIStore((s) => s.ejectKeyCartridge);
  const rotateKeyCartridge = useEnigmaIIStore((s) => s.rotateKeyCartridge);

  const currentRound = useEnigmaIIStore((s) => s.currentRound);
  const highlightedRound = useEnigmaIIStore((s) => s.highlightedRound);
  const roundLabel = useEnigmaIIStore((s) => s.roundLabel);
  const isSequencePlaying = useEnigmaIIStore((s) => s.isSequencePlaying);
  const ghashState = useEnigmaIIStore((s) => s.ghashState);
  const ghashActiveCells = useEnigmaIIStore((s) => s.ghashActiveCells);

  const ciphertextHex = useEnigmaIIStore((s) => s.ciphertextHex);
  const authTagHex = useEnigmaIIStore((s) => s.authTagHex);
  const ivHex = useEnigmaIIStore((s) => s.ivHex);
  const decryptedText = useEnigmaIIStore((s) => s.decryptedText);
  const authStatus = useEnigmaIIStore((s) => s.authStatus);
  const error = useEnigmaIIStore((s) => s.error);
  const isCryptoBusy = useEnigmaIIStore((s) => s.isCryptoBusy);

  const rotorPositions = useEnigmaIIStore((s) => s.rotorPositions);
  const rotorRoles = useEnigmaIIStore((s) => s.rotorRoles);
  const stepRotor = useEnigmaIIStore((s) => s.stepRotor);
  const plugboard = useEnigmaIIStore((s) => s.plugboard);
  const clearPlugboard = useEnigmaIIStore((s) => s.clearPlugboard);

  const runEncrypt = useEnigmaIIStore((s) => s.runEncrypt);
  const runDecrypt = useEnigmaIIStore((s) => s.runDecrypt);
  const runTamperTest = useEnigmaIIStore((s) => s.runTamperTest);
  const aesRoundSequence = useEnigmaIIStore((s) => s.aesRoundSequence);
  const pauseSequence = useEnigmaIIStore((s) => s.pauseSequence);
  const stepSequence = useEnigmaIIStore((s) => s.stepSequence);
  const replaySequence = useEnigmaIIStore((s) => s.replaySequence);
  const resetAll = useEnigmaIIStore((s) => s.resetAll);
  const aesRoundHighlight = useEnigmaIIStore((s) => s.aesRoundHighlight);

  const prevAuthRef = useRef(authStatus);
  useEffect(() => {
    if (prevAuthRef.current !== authStatus) {
      if (authStatus === 'VERIFIED') {
        pushToast({ title: 'AES-GCM Tag Verified', detail: 'Plaintext authenticated', tone: 'verified' });
      } else if (authStatus === 'REJECTED') {
        pushToast({ title: 'GCM Auth Tag Rejected', detail: 'Tampered payload or AAD', tone: 'alert' });
      }
      prevAuthRef.current = authStatus;
    }
  }, [authStatus]);

  const authTone =
    authStatus === 'VERIFIED'
      ? 'verified'
      : authStatus === 'REJECTED'
        ? 'alert'
        : authStatus === 'ENCRYPTED'
          ? 'active'
          : 'idle';

  return (
    <InstrumentPanel ariaLabel="ENIGMA II AES-256-GCM controls" className="space-y-3">
      {/* Header + Mode Switcher */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-[var(--era-accent)]" />
            <h2 className="text-[11px] font-semibold tracking-[0.08em] text-[var(--ink-primary)] uppercase">
              AES-256-GCM Engine
            </h2>
          </div>
          <StatusLed tone={authTone} label={authStatus} />
        </div>

        <SegmentedControl
          options={ENIGMA_II_TABS}
          value={tab}
          onChange={setTab}
          ariaLabel="ENIGMA II panel sections"
          fullWidth
          accentActive
        />
      </div>

      {tab === 'cipher' ? (
        <>
          <PanelSection
            title="256-Bit Key Cartridge"
            meta={cartridge ? `${cartridge.id} · ${keyCartridgeStatus}` : `UNALLOCATED · ${keyCartridgeStatus}`}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <InstrumentButton
                variant={keyInserted ? 'secondary' : 'primary'}
                size="sm"
                active={keyInserted}
                onClick={() => (keyInserted ? ejectKeyCartridge() : void insertKeyCartridge())}
              >
                <KeyRound className="h-3.5 w-3.5" />
                {keyInserted ? 'Eject Cartridge' : 'Insert Cartridge'}
              </InstrumentButton>
              <InstrumentButton
                variant="ghost"
                size="sm"
                onClick={() => void rotateKeyCartridge()}
              >
                <RefreshCw className="h-3 w-3" />
                New Key
              </InstrumentButton>
            </div>
          </PanelSection>

          <PanelSection title="Payload & Authenticated Header">
            <div className="space-y-2">
              <div>
                <label htmlFor="ii-plaintext" className="mb-1 block text-[11px] font-medium text-[var(--ink-secondary)]">
                  Plaintext Payload (UTF-8)
                </label>
                <textarea
                  id="ii-plaintext"
                  value={plaintext}
                  onChange={(e) => setPlaintext(e.target.value)}
                  rows={3}
                  className="instrument-input w-full px-2.5 py-1.5 font-mono text-xs"
                  placeholder="Enter message to encrypt with AES-256-GCM..."
                />
              </div>
              <div>
                <label htmlFor="ii-aad" className="mb-1 block text-[11px] font-medium text-[var(--ink-secondary)]">
                  Additional Authenticated Data (AAD)
                </label>
                <input
                  id="ii-aad"
                  type="text"
                  value={aad}
                  onChange={(e) => setAad(e.target.value)}
                  className="instrument-input w-full px-2.5 py-1.5 font-mono text-xs"
                  placeholder="Optional authenticated header"
                />
              </div>
            </div>
          </PanelSection>

          <PanelSection>
            <div className="grid grid-cols-3 gap-1.5">
              <InstrumentButton
                variant="primary"
                disabled={isCryptoBusy}
                onClick={() => void runEncrypt()}
              >
                <Lock className="h-3.5 w-3.5" />
                Encrypt
              </InstrumentButton>
              <InstrumentButton
                variant="verified"
                disabled={isCryptoBusy}
                onClick={() => void runDecrypt()}
              >
                <Unlock className="h-3.5 w-3.5" />
                Decrypt
              </InstrumentButton>
              <InstrumentButton
                variant="danger"
                disabled={isCryptoBusy}
                onClick={() => void runTamperTest()}
                title="Flip final byte of GCM auth tag to verify rejection"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                Tamper
              </InstrumentButton>
            </div>
          </PanelSection>

          {ciphertextHex ? (
            <PanelSection title="Output Telemetry">
              <div className="rounded-[4px] border border-[var(--hairline)] bg-[var(--surface-inset)] px-2.5 py-1.5">
                <TelemetryRow label="IV (96b)" value={ivHex} valueClassName="text-[var(--era-accent)]" />
                <TelemetryRow label="TAG (128b)" value={authTagHex} valueClassName="text-[var(--era-accent)]" />
                <TelemetryRow label="CT" value={`${ciphertextHex.slice(0, 48)}…`} />
              </div>
            </PanelSection>
          ) : null}

          {decryptedText !== null ? (
            <div className="rounded-[4px] border border-[var(--status-verified-border)] bg-[var(--status-verified-soft)] p-2.5">
              <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#6EE7B7]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Verified Plaintext Released
              </div>
              <pre className="max-h-24 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-[var(--ink-primary)]">
                {decryptedText}
              </pre>
            </div>
          ) : null}

          {error ? (
            <div className="flex items-start gap-2 rounded-[4px] border border-[var(--status-alert-border)] bg-[var(--status-alert-soft)] p-2.5 text-xs text-[#FCA5A5]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-alert)]" />
              <span>{error}</span>
            </div>
          ) : null}
        </>
      ) : (
        <>
          <PanelSection
            title="AES-256 14-Round Pipeline"
            meta={`R${currentRound}/14`}
          >
            <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
              <InstrumentButton
                variant="primary"
                size="sm"
                onClick={aesRoundSequence}
                disabled={isSequencePlaying}
                className="flex-1"
              >
                <Play className="h-3 w-3" />
                Run
              </InstrumentButton>
              <InstrumentButton
                variant="secondary"
                size="sm"
                onClick={pauseSequence}
              >
                <Pause className="h-3 w-3" />
                Pause
              </InstrumentButton>
              <InstrumentButton
                variant="secondary"
                size="sm"
                onClick={stepSequence}
              >
                <StepForward className="h-3 w-3" />
                Step
              </InstrumentButton>
              <InstrumentButton
                variant="ghost"
                size="icon"
                onClick={replaySequence}
                title="Replay 14-round sequence"
                aria-label="Replay 14-round AES sequence"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </InstrumentButton>
              <InstrumentButton
                variant="ghost"
                size="icon"
                onClick={resetAll}
                title="Reset ENIGMA II"
                aria-label="Reset ENIGMA II state"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </InstrumentButton>
            </div>

            {/* 7x2 Grid with 28px+ hit targets */}
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: 14 }, (_, idx) => {
                const r = idx + 1;
                const active = highlightedRound === r;
                const done = currentRound >= r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => aesRoundHighlight(r)}
                    aria-pressed={active}
                    aria-label={`Inspect AES round ${r}${r === 14 ? ' (Final: no MixColumns)' : ''}`}
                    title={`Round ${r}${r === 14 ? ' (Final: no MixColumns)' : ''}`}
                    className={`h-7 rounded-[3px] border font-mono text-[11px] font-semibold tabular-nums transition-[background-color,color,border-color] duration-150 ${
                      active
                        ? 'border-[var(--era-accent)] bg-[var(--era-accent)] text-[var(--era-accent-ink)]'
                        : done
                          ? 'border-[var(--era-accent-border)] bg-[var(--era-accent-soft)] text-[var(--ink-primary)]'
                          : 'border-[var(--hairline)] bg-[var(--surface-inset)] text-[var(--ink-secondary)] hover:border-[var(--hairline-strong)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {r}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 font-mono text-[11px] text-[var(--ink-secondary)]">{roundLabel}</p>
          </PanelSection>

          <PanelSection
            title="GHASH 4×4 Matrix"
            meta={`${ghashState} (${ghashActiveCells}/16)`}
            action={<ShieldCheck className="h-3.5 w-3.5 text-[var(--era-accent)]" />}
          >
            <div className="flex items-center justify-between rounded-[4px] border border-[var(--hairline)] bg-[var(--surface-inset)] px-2.5 py-2">
              <span className="font-mono text-[11px] text-[var(--ink-secondary)]">
                Auth Tag Accumulator
              </span>
              <div className="grid grid-cols-4 gap-1">
                {Array.from({ length: 16 }, (_, idx) => {
                  const lit = idx + 1 <= ghashActiveCells;
                  return (
                    <span
                      key={idx}
                      className={`h-2.5 w-2.5 rounded-[2px] ${
                        ghashState === 'FAILURE'
                          ? 'bg-[var(--status-alert)]'
                          : ghashState === 'SUCCESS'
                            ? 'bg-[var(--status-verified)]'
                            : lit
                              ? 'bg-[var(--era-accent)]'
                              : 'bg-[var(--hairline-strong)]'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </PanelSection>

          <PanelSection
            title="Visualization Selectors"
            meta="Non-entropy"
            action={
              plugboard.length > 0 ? (
                <button
                  type="button"
                  onClick={clearPlugboard}
                  className="text-[11px] font-medium text-[var(--era-accent)] hover:underline"
                >
                  Clear {plugboard.length} Cables
                </button>
              ) : undefined
            }
          >
            <div className="grid grid-cols-3 gap-1.5">
              {([0, 1, 2] as const).map((slot) => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => stepRotor(slot, 1)}
                  className="min-h-[42px] rounded-[4px] border border-[var(--hairline)] bg-[var(--surface-inset)] px-2 py-1.5 text-left font-mono transition-[border-color] duration-150 hover:border-[var(--era-accent-border)]"
                >
                  <span className="block truncate text-[10px] text-[var(--ink-secondary)]">
                    {rotorRoles[slot]}
                  </span>
                  <span className="text-[11px] font-semibold tabular-nums text-[var(--era-accent)]">
                    R{slot + 1}: {rotorPositions[slot]}
                  </span>
                </button>
              ))}
            </div>
          </PanelSection>
        </>
      )}
    </InstrumentPanel>
  );
}
