import { AlertTriangle, Check, Copy, KeyRound, Unlock } from 'lucide-react';
import { useState } from 'react';
import { useEnigmaStore } from '../store/useEnigmaStore';
import { MechanicalKeyControls } from './EncryptPanel';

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
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section className="space-y-3.5 rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-4 shadow-2xl backdrop-blur-xl">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold tracking-wider text-emerald-400 uppercase">
          Decrypt Secret
        </h2>
        {incomingHash ? (
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
            #v1. Payload Loaded
          </span>
        ) : null}
      </div>

      <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3 text-xs text-zinc-300">
        <div className="flex items-start gap-2">
          <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <p>
            Dial the matching <strong>3D rotors</strong>, <strong>starting letters</strong>, and{' '}
            <strong>plugboard cables</strong> used by the sender, then unlock.
          </p>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-[11px] font-medium text-zinc-400">
          Enigma ZK Link or #v1. Hash Fragment
        </label>
        <textarea
          value={incomingHash ?? ''}
          onChange={(e) => setIncomingHash(e.target.value)}
          placeholder="Auto-filled from URL #v1.... or paste full Enigma ZK link here"
          rows={2}
          spellCheck={false}
          className="w-full resize-none rounded-xl border border-zinc-800 bg-zinc-900/90 p-2.5 font-mono text-[11px] text-zinc-200 placeholder:text-zinc-500 focus:border-emerald-500/60 focus:outline-none"
        />
      </div>

      <div>
        <label className="mb-1 block text-[11px] font-medium text-zinc-400">
          Passphrase (if set by sender)
        </label>
        <input
          type="password"
          value={passphrase}
          onChange={(e) => setPassphrase(e.target.value)}
          placeholder="Optional passphrase"
          className="w-full rounded-xl border border-zinc-800 bg-zinc-900/90 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500/60 focus:outline-none"
        />
      </div>

      <MechanicalKeyControls />

      {decryptError ? (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-xs text-red-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <span>{decryptError}</span>
        </div>
      ) : null}

      <button
        type="button"
        disabled={isProcessing || !incomingHash}
        onClick={decryptIncomingHash}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 shadow-lg shadow-emerald-500/15 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-45"
      >
        <Unlock className="h-4 w-4" />
        {isProcessing ? 'Aligning Rotors & Decoding...' : 'Unlock Secret'}
      </button>

      {decryptedPlaintext !== null ? (
        <div className="space-y-2 rounded-xl border border-emerald-500/40 bg-emerald-950/25 p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-emerald-300">
              AES-256-GCM Authenticated & Decrypted
            </span>
            <button
              type="button"
              onClick={handleCopyPlaintext}
              className="flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-300 hover:bg-emerald-500/20"
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Copied' : 'Copy Secret'}
            </button>
          </div>
          <pre className="max-h-44 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-zinc-950/90 p-2.5 font-mono text-xs text-zinc-100">
            {decryptedPlaintext}
          </pre>
        </div>
      ) : null}
    </section>
  );
}
