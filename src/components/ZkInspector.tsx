import { ShieldCheck } from 'lucide-react';
import { canonicalizeMachineKey } from '../enigma/engine';
import { useEnigmaStore } from '../store/useEnigmaStore';

export function ZkInspector() {
  const telemetry = useEnigmaStore((s) => s.telemetry);
  const keyConfig = useEnigmaStore((s) => s.keyConfig);

  const liveCanonical = canonicalizeMachineKey(keyConfig);

  return (
    <aside className="space-y-3 rounded-2xl border border-zinc-800/80 bg-zinc-950/85 p-4 shadow-2xl backdrop-blur-xl">
      <div className="flex items-center gap-2 border-b border-zinc-800 pb-2.5">
        <ShieldCheck className="h-4 w-4 text-amber-400" />
        <div>
          <h3 className="text-xs font-semibold tracking-wider text-zinc-100 uppercase">
            Zero-Knowledge Inspector
          </h3>
          <p className="text-[11px] text-zinc-400">
            Live cryptographic telemetry (zero server storage)
          </p>
        </div>
      </div>

      <div className="space-y-2.5 font-mono text-[11px]">
        <div>
          <div className="text-[10px] text-zinc-500 uppercase">Canonical Mechanical Key (AAD + IKM)</div>
          <div className="mt-0.5 break-all rounded-lg border border-zinc-800 bg-zinc-900/90 p-2 text-amber-300">
            {liveCanonical}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-2">
            <div className="text-[10px] text-zinc-500 uppercase">KDF</div>
            <div className="mt-0.5 text-zinc-200">
              PBKDF2 ({telemetry ? telemetry.iterations.toLocaleString() : '250,000'})
            </div>
          </div>
          <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-2">
            <div className="text-[10px] text-zinc-500 uppercase">Cipher</div>
            <div className="mt-0.5 text-zinc-200">AES-256-GCM</div>
          </div>
        </div>

        {telemetry ? (
          <>
            <div>
              <div className="text-[10px] text-zinc-500 uppercase">Salt (16B CSPRNG Hex)</div>
              <div className="mt-0.5 break-all rounded-lg border border-zinc-800 bg-zinc-900/90 p-2 text-zinc-300">
                {telemetry.saltHex}
              </div>
            </div>

            <div>
              <div className="text-[10px] text-zinc-500 uppercase">IV / Nonce (12B CSPRNG Hex)</div>
              <div className="mt-0.5 break-all rounded-lg border border-zinc-800 bg-zinc-900/90 p-2 text-zinc-300">
                {telemetry.ivHex}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-2">
                <div className="text-[10px] text-zinc-500 uppercase">Plain</div>
                <div className="mt-0.5 text-zinc-200">{telemetry.plaintextBytes || '—'} B</div>
              </div>
              <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-2">
                <div className="text-[10px] text-zinc-500 uppercase">Deflate</div>
                <div className="mt-0.5 text-zinc-200">{telemetry.compressedBytes} B</div>
              </div>
              <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-2">
                <div className="text-[10px] text-zinc-500 uppercase">URL Hash</div>
                <div className="mt-0.5 text-zinc-200">{telemetry.urlLength} ch</div>
              </div>
            </div>

            <div>
              <div className="text-[10px] text-zinc-500 uppercase">
                Ciphertext + 16B GCM Tag (Hex)
              </div>
              <div className="mt-0.5 max-h-28 overflow-y-auto break-all rounded-lg border border-zinc-800 bg-zinc-900/90 p-2 text-[10px] text-emerald-300/90">
                {telemetry.ciphertextHex}
              </div>
            </div>
          </>
        ) : (
          <p className="rounded-lg border border-dashed border-zinc-800 p-3 font-sans text-xs text-zinc-500">
            Encrypt a secret or load a <code className="text-zinc-300">#v1.</code> link to inspect live Salt, IV, compression stats, and authenticated ciphertext bytes.
          </p>
        )}
      </div>
    </aside>
  );
}
