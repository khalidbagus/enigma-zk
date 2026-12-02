import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileCode2,
  Link2,
  Play,
  Square,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { ALPHABET, ROTOR_IDS, type Letter, type RotorId } from '../enigma/engine';
import { PLUG_COLORS } from '../scene/meshContract';
import { useEnigmaStore } from '../store/useEnigmaStore';
import {
  InstrumentButton,
  InstrumentPanel,
  PanelSection,
} from './ui/InstrumentPrimitives';
import { pushToast } from './ui/InstrumentToasts';

export function MechanicalKeyControls() {
  const keyConfig = useEnigmaStore((s) => s.keyConfig);
  const setRotorId = useEnigmaStore((s) => s.setRotorId);
  const stepKeyPosition = useEnigmaStore((s) => s.stepKeyPosition);
  const setKeyPosition = useEnigmaStore((s) => s.setKeyPosition);
  const removePlugPair = useEnigmaStore((s) => s.removePlugPair);
  const clearPlugboard = useEnigmaStore((s) => s.clearPlugboard);
  const setCameraPreset = useEnigmaStore((s) => s.setCameraPreset);

  return (
    <PanelSection
      title="Mechanical Key Factor"
      action={
        <button
          type="button"
          onClick={() => setCameraPreset('rotors')}
          className="text-[11px] font-medium text-[var(--era-accent)] hover:underline"
        >
          Focus Rotors
        </button>
      }
    >
      {/* 3 Rotor Slots */}
      <div className="grid grid-cols-3 gap-2">
        {([0, 1, 2] as const).map((slot) => (
          <div
            key={slot}
            className="flex flex-col items-center gap-1.5 rounded-[4px] border border-[var(--hairline)] bg-[var(--surface-inset)] p-2"
          >
            <span className="text-[9px] font-semibold tracking-[0.08em] text-[var(--ink-secondary)] uppercase">
              Wheel {slot + 1}
            </span>
            <select
              aria-label={`Rotor ${slot + 1} wheel`}
              value={keyConfig.rotors[slot]}
              onChange={(e) => setRotorId(slot, e.target.value as RotorId)}
              className="w-full rounded-[3px] border border-[var(--hairline-strong)] bg-[var(--surface-panel-solid)] px-1.5 py-1 text-center font-mono text-xs font-semibold text-[var(--era-accent)] focus:border-[var(--era-accent-border)] focus:outline-none"
            >
              {ROTOR_IDS.map((rid) => (
                <option key={rid} value={rid}>
                  {rid}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => stepKeyPosition(slot, 1)}
                aria-label={`Step rotor ${slot + 1} up`}
                className="flex h-6 w-6 items-center justify-center rounded-[3px] text-[var(--ink-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--ink-primary)]"
              >
                <ChevronUp className="h-3.5 w-3.5" />
              </button>

              <select
                aria-label={`Rotor ${slot + 1} position`}
                value={keyConfig.positions[slot]}
                onChange={(e) => setKeyPosition(slot, e.target.value as Letter)}
                className="rounded-[3px] border border-[var(--hairline-strong)] bg-[var(--surface-panel-solid)] px-2 py-0.5 font-mono text-sm font-semibold tabular-nums text-[var(--ink-primary)] focus:border-[var(--era-accent-border)] focus:outline-none"
              >
                {ALPHABET.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => stepKeyPosition(slot, -1)}
                aria-label={`Step rotor ${slot + 1} down`}
                className="flex h-6 w-6 items-center justify-center rounded-[3px] text-[var(--ink-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--ink-primary)]"
              >
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Plugboard Pairs */}
      <div className="mt-3 space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-[var(--ink-secondary)]">
            Plugboard (<span className="font-mono tabular-nums">{keyConfig.plugboard.length}/5</span> swaps)
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setCameraPreset('plugboard')}
              className="font-medium text-[var(--era-accent)] hover:underline"
            >
              Zoom Sockets
            </button>
            {keyConfig.plugboard.length > 0 ? (
              <button
                type="button"
                onClick={clearPlugboard}
                className="flex items-center gap-1 text-[var(--ink-secondary)] hover:text-[var(--status-alert)]"
              >
                <Trash2 className="h-3 w-3" />
                Clear
              </button>
            ) : null}
          </div>
        </div>

        {keyConfig.plugboard.length === 0 ? (
          <p className="text-[11px] text-[var(--ink-secondary)]">
            No cables patched. Click any two front sockets on the 3D machine to swap letters.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {keyConfig.plugboard.map(([a, b], idx) => (
              <button
                key={`${a}${b}`}
                type="button"
                onClick={() => removePlugPair(idx)}
                title={`Unplug ${a}↔${b}`}
                aria-label={`Unplug ${a} to ${b}`}
                className="inline-flex items-center gap-1.5 rounded-[3px] border border-[var(--hairline-strong)] bg-[var(--surface-inset)] px-2 py-0.5 font-mono text-xs text-[var(--ink-primary)] hover:border-[var(--status-alert-border)] hover:text-[#FCA5A5]"
              >
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: PLUG_COLORS[idx % PLUG_COLORS.length] }}
                />
                {a}↔{b}
              </button>
            ))}
          </div>
        )}
      </div>
    </PanelSection>
  );
}

export function EncryptPanel() {
  const plaintextInput = useEnigmaStore((s) => s.plaintextInput);
  const setPlaintextInput = useEnigmaStore((s) => s.setPlaintextInput);
  const passphrase = useEnigmaStore((s) => s.passphrase);
  const setPassphrase = useEnigmaStore((s) => s.setPassphrase);
  const pasteEnvDemo = useEnigmaStore((s) => s.pasteEnvDemo);
  const encryptAndBuildLink = useEnigmaStore((s) => s.encryptAndBuildLink);
  const generatedUrl = useEnigmaStore((s) => s.generatedUrl);
  const exceedsSoftUrlLimit = useEnigmaStore((s) => s.exceedsSoftUrlLimit);
  const encryptError = useEnigmaStore((s) => s.encryptError);
  const isProcessing = useEnigmaStore((s) => s.isProcessing);
  const isReplaying = useEnigmaStore((s) => s.isReplaying);
  const startAutoTypeReplay = useEnigmaStore((s) => s.startAutoTypeReplay);
  const stopAutoTypeReplay = useEnigmaStore((s) => s.stopAutoTypeReplay);

  const [copied, setCopied] = useState(false);

  const handleEncryptAndCopy = async () => {
    await encryptAndBuildLink();
    const url = useEnigmaStore.getState().generatedUrl;
    if (url && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        pushToast({ title: 'ZK Link Copied', detail: '#v1. fragment ready', tone: 'verified' });
        setTimeout(() => setCopied(false), 2200);
      } catch {
        // Clipboard permission denied; URL still shown in panel
      }
    }
  };

  const handleCopyOnly = async () => {
    if (!generatedUrl || !navigator.clipboard) return;
    await navigator.clipboard.writeText(generatedUrl);
    setCopied(true);
    pushToast({ title: 'ZK Link Copied', detail: '#v1. fragment ready', tone: 'verified' });
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <InstrumentPanel ariaLabel="Encrypt secret controls" className="space-y-3">
      <PanelSection
        first
        title="Encrypt Secret"
        action={
          <InstrumentButton size="sm" variant="ghost" onClick={pasteEnvDemo}>
            <FileCode2 className="h-3.5 w-3.5" />
            Paste .env Demo
          </InstrumentButton>
        }
      >
        <div className="space-y-2.5">
          <label className="block">
            <span className="sr-only">Secret plaintext</span>
            <textarea
              value={plaintextInput}
              onChange={(e) => setPlaintextInput(e.target.value)}
              placeholder="Paste .env secrets, API keys, or private notes (max 64 KiB)..."
              rows={4}
              spellCheck={false}
              className="instrument-input w-full resize-y p-2.5 font-mono text-xs"
            />
          </label>

          <div>
            <label htmlFor="zk-encrypt-passphrase" className="mb-1 block text-[11px] font-medium text-[var(--ink-secondary)]">
              Optional Passphrase (second factor)
            </label>
            <input
              id="zk-encrypt-passphrase"
              type="password"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="Leave blank to rely solely on 3D rotor + plugboard key"
              className="instrument-input w-full px-2.5 py-1.5 text-xs"
            />
          </div>
        </div>
      </PanelSection>

      <MechanicalKeyControls />

      {encryptError ? (
        <div className="rounded-[4px] border border-[var(--status-alert-border)] bg-[var(--status-alert-soft)] px-2.5 py-2 text-xs text-[#FCA5A5]">
          {encryptError}
        </div>
      ) : null}

      <PanelSection>
        <div className="flex flex-wrap gap-2">
          <InstrumentButton
            variant="primary"
            disabled={isProcessing || !plaintextInput.trim()}
            onClick={handleEncryptAndCopy}
            className="flex-1"
          >
            <Link2 className="h-3.5 w-3.5" />
            {isProcessing ? 'Encrypting…' : 'Encrypt & Copy ZK Link'}
          </InstrumentButton>

          <InstrumentButton
            variant="secondary"
            disabled={!plaintextInput.trim()}
            onClick={isReplaying ? stopAutoTypeReplay : startAutoTypeReplay}
            title="Animate plaintext across the 3D keys, rotors, and lamps"
          >
            {isReplaying ? (
              <>
                <Square className="h-3.5 w-3.5 text-[var(--era-accent)]" />
                Stop Replay
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 text-[var(--era-accent)]" />
                Replay
              </>
            )}
          </InstrumentButton>
        </div>
      </PanelSection>

      {generatedUrl ? (
        <PanelSection
          title="Zero-Knowledge Link"
          action={
            <InstrumentButton size="sm" variant="verified" onClick={handleCopyOnly}>
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Copied' : 'Copy'}
            </InstrumentButton>
          }
        >
          <p className="max-h-16 overflow-y-auto break-all rounded-[4px] border border-[var(--status-verified-border)] bg-[var(--surface-inset)] p-2 font-mono text-[10px] text-[var(--ink-primary)]">
            {generatedUrl}
          </p>
          {exceedsSoftUrlLimit ? (
            <p className="mt-1.5 text-[11px] text-[var(--era-accent)]">
              Note: URL exceeds 8,000 characters; some messaging apps may truncate long links.
            </p>
          ) : null}
        </PanelSection>
      ) : null}
    </InstrumentPanel>
  );
}
