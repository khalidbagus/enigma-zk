import { useProgress } from '@react-three/drei';
import { useEffect, useRef, useState } from 'react';
import { StatusLed } from './ui/InstrumentPrimitives';

const STATIONS = [
  { label: 'GEN 0', threshold: 25 },
  { label: 'GEN I', threshold: 50 },
  { label: 'GEN II', threshold: 75 },
  { label: 'GEN III', threshold: 100 },
] as const;

function formatAssetLabel(item: string): string {
  if (!item) return 'Initializing WebGL2 shaders…';
  const clean = item.split('?')[0].split('/').pop() ?? '';
  if (!clean || clean.startsWith('blob:') || clean.startsWith('data:')) {
    return 'Decoding Draco 3D geometry…';
  }
  return clean;
}

/**
 * Translucent machined-instrument loading overlay that fades out once GLB rigs finish decoding.
 */
export function SceneLoadingOverlay() {
  const { active, progress, loaded, total, item } = useProgress();
  const [visible, setVisible] = useState(true);
  const [fading, setFading] = useState(false);
  const startedRef = useRef(false);

  if (active || loaded > 0 || total > 0) {
    startedRef.current = true;
  }

  useEffect(() => {
    if (!visible) return;

    const finished = !active && (progress >= 100 || loaded > 0) && startedRef.current;
    if (finished) {
      const fadeTimer = setTimeout(() => setFading(true), 220);
      const hideTimer = setTimeout(() => setVisible(false), 480);
      return () => {
        clearTimeout(fadeTimer);
        clearTimeout(hideTimer);
      };
    }

    // Warm-cache or fast-mount fallback: dismiss if Three.js never reports active loading
    if (!active && !startedRef.current) {
      const idleTimer = setTimeout(() => {
        setFading(true);
        setTimeout(() => setVisible(false), 260);
      }, 1500);
      return () => clearTimeout(idleTimer);
    }

    // Hard safety cap so an unreachable or stalled asset never traps the HUD
    const safetyTimer = setTimeout(() => {
      setFading(true);
      setTimeout(() => setVisible(false), 260);
    }, 10000);
    return () => clearTimeout(safetyTimer);
  }, [active, progress, loaded, visible]);

  if (!visible) return null;

  const pct = Math.min(100, Math.max(0, Math.round(progress)));
  const assetLabel = formatAssetLabel(item);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading 3D cryptographic workstation"
      className={`fixed inset-0 z-20 flex items-center justify-center bg-[#090A0D]/72 px-4 backdrop-blur-sm transition-opacity duration-250 ease-[var(--ease-out)] ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <div className="instrument-chassis instrument-chassis-rule w-full max-w-[340px] space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold tracking-[0.08em] text-[var(--ink-primary)] uppercase">
            ENIGMA WORKSTATION
          </span>
          <StatusLed tone="active" label="LOADING" />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2 font-mono text-[11px]">
            <span className="truncate text-[var(--ink-secondary)]">{assetLabel}</span>
            <span className="shrink-0 font-semibold tabular-nums text-[var(--era-accent)]">
              {pct}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-[3px] border border-[var(--hairline)] bg-[var(--surface-inset)]">
            <div
              className="h-full bg-[var(--era-accent)] transition-[width] duration-150 ease-[var(--ease-out)]"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5 pt-0.5">
          {STATIONS.map((st) => {
            const ready = pct >= st.threshold;
            return (
              <div
                key={st.label}
                className={`flex items-center justify-center gap-1 rounded-[3px] border py-1 font-mono text-[10px] font-medium ${
                  ready
                    ? 'border-[var(--era-accent-border)] bg-[var(--era-accent-soft)] text-[var(--ink-primary)]'
                    : 'border-[var(--hairline)] bg-[var(--surface-inset)] text-[var(--ink-muted)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    ready ? 'bg-[var(--era-accent)]' : 'bg-[var(--hairline-strong)]'
                  }`}
                />
                {st.label}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
