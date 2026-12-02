import { AlertTriangle, Check, Copy, KeyRound, Unlock } from 'lucide-react';
import { useState } from 'react';
import { useEnigmaStore } from '../store/useEnigmaStore';
import { MechanicalKeyControls } from './EncryptPanel';
import {
  InstrumentButton,
  InstrumentPanel,
  PanelSection,
  StatusLed,
} from './ui/InstrumentPrimitives';
import { pushToast } from './ui/InstrumentToasts';

export function DecryptPanel() {
  const incomingHash = useEnigmaStore((s) => s.incomingHash);
  const setIncomingHash = useEnigmaStore((s) => s.setIncomingHash);
  const passphrase = useEnigmaStore((s) => s.passphrase);
  const setPassphrase = useEnigmaStore((s) => s.setPassphrase);
  const decryptIncomingHash = useEnigmaStore((s) => s.decryptIncomingHash);
  const decryptedPlaintext = useEnigmaStore((s) => s.decryptedPlaintext);
  const decryptError = useEnigmaStore((s) => s.decryptError);
  const isProcessing = useEnigmaStore((s) => s.isProcessing);

  const [copied, setCopied] = useState(false);

  const handleCopyPlaintext = async () => {
    if (!decryptedPlaintext || !navigator.clipboard) return;
    await navigator.clipboard.writeText(decryptedPlaintext);
    setCopied(true);
    pushToast({ title: 'Secret Copied', tone: 'verified' });
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <InstrumentPanel ariaLabel="Decrypt secret controls" className="space-y-3">
      <PanelSection
        first
        title="Decrypt Secret"
        action={incomingHash ? <StatusLed tone="verified" label="#v1. Loaded" /> : undefined}
      >
        <div className="space-y-2.5">
          <div className="flex items-start gap-2 rounded-[4px] border border-[var(--hairline)] bg-[var(--surface-inset)] p-2.5 text-[11px] leading-snug text-[var(--ink-secondary)]">
            <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--era-accent)]" />
            <p>
              Dial the matching <strong className="text-[var(--ink-primary)]">3D rotors</strong>,{' '}
              <strong className="text-[var(--ink-primary)]">starting letters</strong>, and{' '}
              <strong className="text-[var(--ink-primary)]">plugboard cables</strong> used by the sender, then unlock.
            </p>
          </div>

          <div>
            <label htmlFor="zk-hash-input" className="mb-1 block text-[11px] font-medium text-[var(--ink-secondary)]">
              Enigma ZK Link or #v1. Hash Fragment
            </label>
            <textarea
              id="zk-hash-input"
              value={incomingHash ?? ''}
              onChange={(e) => setIncomingHash(e.target.value)}
              placeholder="Auto-filled from URL #v1.... or paste full Enigma ZK link here"
              rows={2}
              spellCheck={false}
              className="instrument-input w-full resize-none p-2 font-mono text-[11px]"
            />
          </div>

          <div>
            <label htmlFor="zk-decrypt-passphrase" className="mb-1 block text-[11px] font-medium text-[var(--ink-secondary)]">
              Passphrase (if set by sender)
            </label>
            <input
              id="zk-decrypt-passphrase"
              type="password"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="Optional passphrase"
              className="instrument-input w-full px-2.5 py-1.5 text-xs"
            />
          </div>
        </div>
      </PanelSection>

      <MechanicalKeyControls />

      {decryptError ? (
        <div className="flex items-start gap-2 rounded-[4px] border border-[var(--status-alert-border)] bg-[var(--status-alert-soft)] px-2.5 py-2 text-xs text-[#FCA5A5]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-alert)]" />
          <span>{decryptError}</span>
        </div>
      ) : null}

      <PanelSection>
        <InstrumentButton
          variant="verified"
          disabled={isProcessing || !incomingHash}
          onClick={decryptIncomingHash}
          className="w-full"
        >
          <Unlock className="h-3.5 w-3.5" />
          {isProcessing ? 'Aligning Rotors & Decoding…' : 'Unlock Secret'}
        </InstrumentButton>
      </PanelSection>

      {decryptedPlaintext !== null ? (
        <PanelSection
          title="Authenticated Plaintext"
          action={
            <InstrumentButton size="sm" variant="verified" onClick={handleCopyPlaintext}>
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Copied' : 'Copy Secret'}
            </InstrumentButton>
          }
        >
          <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-[4px] border border-[var(--status-verified-border)] bg-[var(--surface-inset)] p-2.5 font-mono text-xs text-[var(--ink-primary)]">
            {decryptedPlaintext}
          </pre>
        </PanelSection>
      ) : null}
    </InstrumentPanel>
  );
}
