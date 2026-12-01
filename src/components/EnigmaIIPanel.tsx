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
import { useEnigmaIIStore } from '../store/useEnigmaIIStore';

export function EnigmaIIPanel() {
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

  return (
    <section className="rounded-2xl border border-amber-500/30 bg-zinc-950/80 p-4 text-zinc-100 shadow-2xl backdrop-blur-xl">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-amber-400" />
          <h2 className="text-xs font-bold tracking-wider text-amber-300 uppercase">
            ENIGMA II · AES-256-GCM Engine
          </h2>
        </div>
        <span
          className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
            authStatus === 'VERIFIED'
              ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
              : authStatus === 'REJECTED'
                ? 'border border-red-500/40 bg-red-500/15 text-red-300'
                : authStatus === 'ENCRYPTED'
                  ? 'border border-amber-500/40 bg-amber-500/15 text-amber-300'
                  : 'border border-zinc-700 bg-zinc-900 text-zinc-400'
          }`}
        >
          {authStatus}
        </span>
      </div>

      {/* Key Cartridge Controls */}
      <div className="mb-3 rounded-xl border border-zinc-800 bg-zinc-900/70 p-2.5">
        <div className="mb-1.5 flex items-center justify-between text-[11px]">
          <span className="flex items-center gap-1.5 font-medium text-zinc-300">
            <KeyRound className="h-3.5 w-3.5 text-amber-400" />
            256-bit Key Cartridge (Non-Extractable CSPRNG)
          </span>
          <span className="font-mono text-[10px] text-amber-300">
            {cartridge ? cartridge.id : 'UNALLOCATED'} · {keyCartridgeStatus}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => (keyInserted ? ejectKeyCartridge() : void insertKeyCartridge())}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              keyInserted
                ? 'border border-amber-500/40 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                : 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
            }`}
          >
            {keyInserted ? 'Eject Cartridge' : 'Insert Cartridge'}
          </button>
          <button
            type="button"
            onClick={() => void rotateKeyCartridge()}
            className="flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800/80 px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:border-amber-500/40"
          >
            <RefreshCw className="h-3 w-3" />
            New Key
          </button>
        </div>
      </div>

      {/* Plaintext & AAD Inputs */}
      <div className="mb-3 space-y-2">
        <div>
          <label className="mb-1 block text-[11px] font-medium text-zinc-400">
            Plaintext Payload (UTF-8)
          </label>
          <textarea
            value={plaintext}
            onChange={(e) => setPlaintext(e.target.value)}
            rows={3}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-900/90 px-3 py-2 font-mono text-xs text-zinc-100 outline-none focus:border-amber-500/60"
            placeholder="Enter message to encrypt with AES-256-GCM..."
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium text-zinc-400">
            Additional Authenticated Data (AAD)
          </label>
          <input
            type="text"
            value={aad}
            onChange={(e) => setAad(e.target.value)}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-900/90 px-3 py-1.5 font-mono text-xs text-zinc-100 outline-none focus:border-amber-500/60"
            placeholder="Optional authenticated header"
          />
        </div>
      </div>

      {/* Primary Crypto Actions */}
      <div className="mb-3 grid grid-cols-3 gap-1.5">
        <button
          type="button"
          disabled={isCryptoBusy}
          onClick={() => void runEncrypt()}
          className="flex items-center justify-center gap-1 rounded-xl bg-amber-500 px-2.5 py-2 text-xs font-semibold text-zinc-950 shadow transition hover:bg-amber-400 disabled:opacity-50"
        >
          <Lock className="h-3.5 w-3.5" />
          Encrypt
        </button>
        <button
          type="button"
          disabled={isCryptoBusy}
          onClick={() => void runDecrypt()}
          className="flex items-center justify-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25 disabled:opacity-50"
        >
          <Unlock className="h-3.5 w-3.5" />
          Decrypt
        </button>
        <button
          type="button"
          disabled={isCryptoBusy}
          onClick={() => void runTamperTest()}
          title="Flip final byte of GCM auth tag to verify rejection"
          className="flex items-center justify-center gap-1 rounded-xl border border-red-500/40 bg-red-500/15 px-2.5 py-2 text-xs font-semibold text-red-300 transition hover:bg-red-500/25 disabled:opacity-50"
        >
          <ShieldAlert className="h-3.5 w-3.5" />
          Tamper Tag
        </button>
      </div>

      {/* Transport & Conceptual 14-Round Pipeline */}
      <div className="mb-3 rounded-xl border border-zinc-800 bg-zinc-900/70 p-2.5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-amber-300">
            AES-256 14-Round Visualizer (Conceptual)
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={aesRoundSequence}
              disabled={isSequencePlaying}
              title="RUN"
              className="flex items-center gap-1 rounded-md bg-amber-500/20 px-2 py-1 text-[11px] font-medium text-amber-300 hover:bg-amber-500/30 disabled:opacity-40"
            >
              <Play className="h-3 w-3" />
              RUN
            </button>
            <button
              type="button"
              onClick={pauseSequence}
              title="PAUSE"
              className="flex items-center gap-1 rounded-md bg-zinc-800 px-2 py-1 text-[11px] font-medium text-zinc-300 hover:bg-zinc-700"
            >
              <Pause className="h-3 w-3" />
              PAUSE
            </button>
            <button
              type="button"
              onClick={stepSequence}
              title="STEP"
              className="flex items-center gap-1 rounded-md bg-zinc-800 px-2 py-1 text-[11px] font-medium text-zinc-300 hover:bg-zinc-700"
            >
              <StepForward className="h-3 w-3" />
              STEP
            </button>
            <button
              type="button"
              onClick={replaySequence}
              title="Replay"
              className="flex items-center gap-1 rounded-md bg-zinc-800 px-2 py-1 text-[11px] font-medium text-zinc-300 hover:bg-zinc-700"
            >
              <RefreshCw className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={resetAll}
              title="RESET"
              className="flex items-center gap-1 rounded-md bg-zinc-800 px-2 py-1 text-[11px] font-medium text-zinc-300 hover:bg-zinc-700"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
        </div>

        <div className="mb-1.5 grid grid-cols-14 gap-1">
          {Array.from({ length: 14 }, (_, idx) => {
            const r = idx + 1;
            const active = highlightedRound === r;
            const done = currentRound >= r;
            return (
              <button
                key={r}
                type="button"
                onClick={() => aesRoundHighlight(r)}
                title={`Round ${r}${r === 14 ? ' (Final: no MixColumns)' : ''}`}
                className={`h-5 rounded text-[9px] font-mono font-bold transition ${
                  active
                    ? 'bg-amber-400 text-zinc-950 shadow-[0_0_8px_rgba(255,200,87,0.7)]'
                    : done
                      ? 'bg-amber-500/45 text-amber-100'
                      : 'bg-zinc-800 text-zinc-500 hover:bg-zinc-700'
                }`}
              >
                {r}
              </button>
            );
          })}
        </div>
        <p className="font-mono text-[10px] text-zinc-400">{roundLabel}</p>

        {/* GHASH 4x4 status */}
        <div className="mt-2 flex items-center justify-between border-t border-zinc-800 pt-2 text-[10px]">
          <span className="flex items-center gap-1 font-mono text-zinc-400">
            <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
            GHASH 4×4: <strong className="text-zinc-200">{ghashState}</strong> ({ghashActiveCells}/16)
          </span>
          <div className="grid grid-cols-4 gap-0.5">
            {Array.from({ length: 16 }, (_, idx) => {
              const lit = idx + 1 <= ghashActiveCells;
              return (
                <span
                  key={idx}
                  className={`h-2 w-2 rounded-[2px] ${
                    ghashState === 'FAILURE'
                      ? 'bg-red-500'
                      : ghashState === 'SUCCESS'
                        ? 'bg-emerald-400'
                        : lit
                          ? 'bg-amber-400'
                          : 'bg-zinc-700'
                  }`}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Educational Rotor Controls (Non-entropy) */}
      <div className="mb-3 rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-2">
        <div className="mb-1 flex items-center justify-between text-[10px] text-zinc-400">
          <span>Visualization Selectors (Non-Entropy Educational Controls)</span>
          {plugboard.length > 0 ? (
            <button
              type="button"
              onClick={clearPlugboard}
              className="text-amber-400 hover:underline"
            >
              Clear {plugboard.length} Cables
            </button>
          ) : null}
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {([0, 1, 2] as const).map((slot) => (
            <button
              key={slot}
              type="button"
              onClick={() => stepRotor(slot, 1)}
              className="rounded-lg border border-zinc-800 bg-zinc-950/70 px-2 py-1 text-left font-mono text-[10px] hover:border-amber-500/40"
            >
              <span className="block text-[9px] text-zinc-500">{rotorRoles[slot]}</span>
              <span className="font-bold text-amber-300">
                R{slot + 1}: {rotorPositions[slot]}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Output Telemetry / Decrypted Result / Errors */}
      {ciphertextHex ? (
        <div className="space-y-1 rounded-xl border border-zinc-800 bg-zinc-950/90 p-2.5 font-mono text-[10px]">
          <div className="truncate text-zinc-400">
            IV (96b): <span className="text-amber-300">{ivHex}</span>
          </div>
          <div className="truncate text-zinc-400">
            TAG (128b): <span className="text-amber-300">{authTagHex}</span>
          </div>
          <div className="truncate text-zinc-400">
            CT: <span className="text-zinc-200">{ciphertextHex.slice(0, 48)}…</span>
          </div>
        </div>
      ) : null}

      {decryptedText !== null ? (
        <div className="mt-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-2.5">
          <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Verified Plaintext Released
          </div>
          <pre className="max-h-24 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-emerald-100">
            {decryptedText}
          </pre>
        </div>
      ) : null}

      {error ? (
        <div className="mt-2 flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-2.5 text-xs text-red-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <span>{error}</span>
        </div>
      ) : null}
    </section>
  );
}
