import { useProgress } from '@react-three/drei';
import { Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { MachineId } from '../store/useEnigmaStore';
import { StatusLed, type StatusTone } from './ui/InstrumentPrimitives';

interface SceneLoadingOverlayProps {
  readyMachines: Record<MachineId, boolean>;
  scenePainted: boolean;
}

const STATIONS: {
  id: MachineId;
  gen: string;
  label: string;
  accent: string;
  tint: string;
  borderTint: string;
}[] = [
  {
    id: 'classic',
    gen: 'GEN 0',
    label: 'Classic ZK',
    accent: '#E2A43B',
    tint: 'rgba(226, 164, 59, 0.10)',
    borderTint: 'rgba(226, 164, 59, 0.42)',
  },
  {
    id: 'enigma_ii',
    gen: 'GEN I',
    label: 'ENIGMA II',
    accent: '#E2A43B',
    tint: 'rgba(226, 164, 59, 0.10)',
    borderTint: 'rgba(226, 164, 59, 0.42)',
  },
  {
    id: 'enigma_q',
    gen: 'GEN II',
    label: 'ENIGMA Q',
    accent: '#38C6D9',
    tint: 'rgba(56, 198, 217, 0.10)',
    borderTint: 'rgba(56, 198, 217, 0.42)',
  },
  {
    id: 'enigma_infinity',
    gen: 'GEN III',
    label: 'ENIGMA ∞',
    accent: '#9D7BFF',
    tint: 'rgba(157, 123, 255, 0.10)',
    borderTint: 'rgba(157, 123, 255, 0.42)',
  },
];

function formatAssetLabel(item: string, readyCount: number, scenePainted: boolean): string {
  if (scenePainted) return 'GPU scene ready';
  if (readyCount > 0 && readyCount < 4) return `Mounting 3D hardware (${readyCount}/4)…`;
  if (readyCount === 4) return 'Compiling WebGL2 shaders & lighting…';
  if (!item) return 'Initializing Draco & WebGL2…';
  const clean = item.split('?')[0].split('/').pop() ?? '';
  if (!clean || clean.startsWith('blob:') || clean.startsWith('data:')) {
    return 'Decoding Draco 3D geometry…';
  }
  return `Loading ${clean}`;
}

/**
 * Multi-era machined instrument loading overlay gated on actual 3D rig mount + WebGL frame paint.
 */
export function SceneLoadingOverlay({ readyMachines, scenePainted }: SceneLoadingOverlayProps) {
  const { progress, item } = useProgress();
  const [visible, setVisible] = useState(true);
  const [fading, setFading] = useState(false);
  const [safetyTimedOut, setSafetyTimedOut] = useState(false);
  const maxPctRef = useRef(0);

  const readyCount =
    (readyMachines.classic ? 1 : 0) +
    (readyMachines.enigma_ii ? 1 : 0) +
    (readyMachines.enigma_q ? 1 : 0) +
    (readyMachines.enigma_infinity ? 1 : 0);

  // Monotonic combined progress:
  // 0..70% network/Draco fetch -> 70..95% rig mount & material patch -> 100% WebGL first frames painted
  const rawCombined =
    scenePainted || safetyTimedOut
      ? 100
      : Math.min(95, Math.round(Math.min(100, Math.max(0, progress)) * 0.7 + (readyCount / 4) * 25));

  if (rawCombined > maxPctRef.current) {
    maxPctRef.current = rawCombined;
  }
  const pct = maxPctRef.current;

  useEffect(() => {
    const timer = setTimeout(() => setSafetyTimedOut(true), 12000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!visible) return;
    if (!scenePainted && !safetyTimedOut) return;

    const fadeTimer = setTimeout(() => setFading(true), 140);
    const hideTimer = setTimeout(() => setVisible(false), 480);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, [scenePainted, safetyTimedOut, visible]);

  if (!visible) return null;

  let phaseLabel = 'FETCHING';
  let phaseTone: StatusTone = 'active';
  if (scenePainted || safetyTimedOut) {
    phaseLabel = 'ONLINE';
    phaseTone = 'verified';
  } else if (readyMachines.classic) {
    phaseLabel = 'COMPILING GPU';
  } else if (progress >= 95) {
    phaseLabel = 'DECODING';
  }

  const sublabel = formatAssetLabel(item, readyCount, scenePainted || safetyTimedOut);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading ENIGMA 3D cryptographic workstation"
      className={`fixed inset-0 z-20 flex items-center justify-center bg-[#090A0D]/76 px-4 backdrop-blur-md transition-[opacity,transform] duration-300 ease-[var(--ease-out)] ${
        fading ? 'pointer-events-none scale-[0.985] opacity-0' : 'scale-100 opacity-100'
      }`}
    >
      {/* Subtle tri-era ambient glow behind instrument chassis */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-72 w-[420px] rounded-full opacity-80 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(226,164,59,0.10) 0%, rgba(56,198,217,0.08) 45%, rgba(157,123,255,0.08) 75%, transparent 100%)',
        }}
      />

      <div className="instrument-chassis relative w-full max-w-[380px] overflow-hidden">
        {/* 2px Tri-Era Spectrum Top Rule */}
        <div
          aria-hidden="true"
          className="h-[2px] w-full"
          style={{
            background: 'linear-gradient(90deg, #E2A43B 0%, #38C6D9 52%, #9D7BFF 100%)',
          }}
        />

        <div className="space-y-4 p-4">
          {/* Header with Kinetic Rotor Dial Emblem */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border border-[var(--hairline-strong)] bg-[var(--surface-inset)]">
                <svg
                  viewBox="0 0 36 36"
                  className="h-7 w-7 animate-spin"
                  style={{ animationDuration: '9s' }}
                  aria-hidden="true"
                >
                  <circle
                    cx="18"
                    cy="18"
                    r="14"
                    fill="none"
                    stroke="#2A2F3B"
                    strokeWidth="1.5"
                  />
                  <circle
                    cx="18"
                    cy="18"
                    r="14"
                    fill="none"
                    stroke="#E2A43B"
                    strokeWidth="1.75"
                    strokeDasharray="22 66"
                    strokeLinecap="round"
                  />
                  <circle
                    cx="18"
                    cy="18"
                    r="9.5"
                    fill="none"
                    stroke="#38C6D9"
                    strokeWidth="1.5"
                    strokeDasharray="16 44"
                    strokeDashoffset="12"
                    strokeLinecap="round"
                  />
                  <circle
                    cx="18"
                    cy="18"
                    r="5"
                    fill="none"
                    stroke="#9D7BFF"
                    strokeWidth="1.5"
                    strokeDasharray="10 22"
                    strokeLinecap="round"
                  />
                </svg>
                <span
                  aria-hidden="true"
                  className="absolute h-1.5 w-1.5 rounded-full bg-[#ECEAE4]"
                />
              </div>

              <div className="min-w-0">
                <div className="truncate text-[11px] font-semibold tracking-[0.08em] text-[var(--ink-primary)] uppercase">
                  ENIGMA Workstation
                </div>
                <div className="truncate text-[11px] text-[var(--ink-secondary)]">
                  Four-Generation 3D Bench
                </div>
              </div>
            </div>

            <StatusLed tone={phaseTone} label={phaseLabel} />
          </div>

          {/* Combined Progress Track */}
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2 font-mono text-[11px]">
              <span className="truncate text-[var(--ink-secondary)]">{sublabel}</span>
              <span className="shrink-0 font-semibold tabular-nums text-[var(--ink-primary)]">
                {pct}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-[3px] border border-[var(--hairline)] bg-[var(--surface-inset)]">
              <div
                className="h-full transition-[width] duration-200 ease-[var(--ease-out)]"
                style={{
                  width: `${pct}%`,
                  background: 'linear-gradient(90deg, #E2A43B 0%, #38C6D9 55%, #9D7BFF 100%)',
                }}
              />
            </div>
          </div>

          {/* 2x2 Live Four-Generation Hardware Status Grid */}
          <div className="grid grid-cols-2 gap-1.5 pt-0.5">
            {STATIONS.map((st) => {
              const ready = readyMachines[st.id];
              return (
                <div
                  key={st.id}
                  className="flex items-center justify-between gap-2 rounded-[4px] border px-2.5 py-1.5 transition-[background-color,border-color] duration-200 ease-[var(--ease-out)]"
                  style={{
                    backgroundColor: ready ? st.tint : 'var(--surface-inset)',
                    borderColor: ready ? st.borderTint : 'var(--hairline)',
                  }}
                >
                  <div className="min-w-0">
                    <div
                      className="font-mono text-[9px] font-semibold tracking-[0.08em] uppercase"
                      style={{ color: st.accent }}
                    >
                      {st.gen}
                    </div>
                    <div className="truncate text-[11px] font-medium text-[var(--ink-primary)]">
                      {st.label}
                    </div>
                  </div>
                  {ready ? (
                    <span
                      aria-label={`${st.label} ready`}
                      className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] border border-[rgba(52,211,153,0.42)] bg-[rgba(52,211,153,0.14)] text-[#34D399]"
                    >
                      <Check className="h-2.5 w-2.5" />
                    </span>
                  ) : (
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 animate-pulse rounded-full"
                      style={{ backgroundColor: st.accent, opacity: 0.6 }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
