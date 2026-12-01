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

export function MechanicalKeyControls() {
  const keyConfig = useEnigmaStore((s) => s.keyConfig);
  const setRotorId = useEnigmaStore((s) => s.setRotorId);
  const stepKeyPosition = useEnigmaStore((s) => s.stepKeyPosition);
  const setKeyPosition = useEnigmaStore((s) => s.setKeyPosition);
  const removePlugPair = useEnigmaStore((s) => s.removePlugPair);
  const clearPlugboard = useEnigmaStore((s) => s.clearPlugboard);
  const setCameraPreset = useEnigmaStore((s) => s.setCameraPreset);

  return (
    <div className="space-y-3 rounded-xl border border-zinc-800/90 bg-zinc-900/55 p-3">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
          Mechanical Key Factor
        </span>
        <button
          type="button"
          onClick={() => setCameraPreset('rotors')}
          className="text-[11px] text-amber-400 hover:text-amber-300"
        >
          Focus Rotors
        </button>
      </div>

      {/* 3 Rotor Slots */}
      <div className="grid grid-cols-3 gap-2">
        {([0, 1, 2] as const).map((slot) => (
          <div
            key={slot}
            className="flex flex-col items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950/70 p-2"
          >
            <select
              aria-label={`Rotor ${slot + 1} wheel`}
              value={keyConfig.rotors[slot]}
              onChange={(e) => setRotorId(slot, e.target.value as RotorId)}
              className="w-full rounded bg-zinc-900 px-1.5 py-0.5 text-center font-mono text-xs font-semibold text-amber-300 outline-none ring-1 ring-zinc-700 focus:ring-amber-500"
            >
              {ROTOR_IDS.map((rid) => (
                <option key={rid} value={rid}>
                  Rotor {rid}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => stepKeyPosition(slot, 1)}
                aria-label={`Step rotor ${slot + 1} up`}
                className="rounded p-0.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
              >
                <ChevronUp className="h-3.5 w-3.5" />
              </button>

              <select
                aria-label={`Rotor ${slot + 1} position`}
                value={keyConfig.positions[slot]}
                onChange={(e) => setKeyPosition(slot, e.target.value as Letter)}
                className="rounded bg-zinc-900 px-2 py-0.5 font-mono text-sm font-bold text-zinc-100 outline-none ring-1 ring-zinc-700 focus:ring-amber-500"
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
                className="rounded p-0.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
              >
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Plugboard Pairs */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-zinc-400">
            Plugboard ({keyConfig.plugboard.length}/5 swaps — click 3D sockets)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCameraPreset('plugboard')}
              className="text-amber-400 hover:text-amber-300"
            >
              Zoom Sockets
            </button>
            {keyConfig.plugboard.length > 0 ? (
              <button
                type="button"
                onClick={clearPlugboard}
                className="flex items-center gap-0.5 text-zinc-500 hover:text-red-400"
              >
                <Trash2 className="h-3 w-3" />
                Clear
              </button>
            ) : null}
          </div>
        </div>

        {keyConfig.plugboard.length === 0 ? (
          <p className="text-[11px] italic text-zinc-500">
            No cables patched. Click any two front sockets on the 3D machine to swap letters.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {keyConfig.plugboard.map(([a, b], idx) => (
              <button
                key={`${a}${b}`}
                type="button"
                onClick={() => removePlugPair(idx)}
                title="Click to unplug"
                className="flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-950 px-2.5 py-0.5 font-mono text-xs text-zinc-200 hover:border-red-500/60 hover:text-red-300"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: PLUG_COLORS[idx % PLUG_COLORS.length] }}
                />
                {a}↔{b}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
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
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section className="space-y-3.5 rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-4 shadow-2xl backdrop-blur-xl">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold tracking-wider text-amber-400 uppercase">
          Encrypt Secret
        </h2>
        <button
          type="button"
          onClick={pasteEnvDemo}
          className="flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-zinc-200 transition hover:border-amber-500/50 hover:text-amber-300"
        >
          <FileCode2 className="h-3.5 w-3.5" />
          Paste .env Demo
        </button>
      </div>

      <textarea
        value={plaintextInput}
        onChange={(e) => setPlaintextInput(e.target.value)}
        placeholder="Paste .env secrets, API keys, or private notes (max 64 KiB)..."
        rows={5}
        spellCheck={false}
        className="w-full resize-y rounded-xl border border-zinc-800 bg-zinc-900/90 p-3 font-mono text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/60 focus:outline-none"
      />

      <div>
        <label className="mb-1 block text-[11px] font-medium text-zinc-400">
          Optional Passphrase (adds second factor to 3D rotor state)
        </label>
        <input
          type="password"
          value={passphrase}
          onChange={(e) => setPassphrase(e.target.value)}
          placeholder="Leave blank to rely solely on 3D rotor + plugboard key"
          className="w-full rounded-xl border border-zinc-800 bg-zinc-900/90 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/60 focus:outline-none"
        />
      </div>

      <MechanicalKeyControls />

      {encryptError ? (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {encryptError}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={isProcessing || !plaintextInput.trim()}
          onClick={handleEncryptAndCopy}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 shadow-lg shadow-amber-500/15 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Link2 className="h-4 w-4" />
          {isProcessing ? 'Deriving Key & Encrypting...' : 'Encrypt & Copy ZK Link'}
        </button>

        <button
          type="button"
          disabled={!plaintextInput.trim()}
          onClick={isReplaying ? stopAutoTypeReplay : startAutoTypeReplay}
          title="Animate plaintext across the 3D keys, rotors, and lamps"
          className="flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-xs font-medium text-zinc-200 transition hover:border-amber-500/50 hover:text-amber-300 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {isReplaying ? (
            <>
              <Square className="h-3.5 w-3.5 text-amber-400" />
              Stop Replay
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5 text-amber-400" />
              Auto-Type Replay
            </>
          )}
        </button>
      </div>

      {generatedUrl ? (
        <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-emerald-300">
              Zero-Knowledge Hash Link Ready
            </span>
            <button
              type="button"
              onClick={handleCopyOnly}
              className="flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-300 hover:bg-emerald-500/20"
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="max-h-16 overflow-y-auto break-all rounded bg-zinc-950/80 p-2 font-mono text-[10px] text-zinc-300">
            {generatedUrl}
          </p>
          {exceedsSoftUrlLimit ? (
            <p className="text-[11px] text-amber-300">
              Note: URL exceeds 8,000 characters; some messaging apps may truncate long links.
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
