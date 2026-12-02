import { useEffect, useState } from 'react';
import type { StatusTone } from './InstrumentPrimitives';

export interface InstrumentToastPayload {
  title: string;
  detail?: string;
  tone?: StatusTone;
}

interface ToastItem extends InstrumentToastPayload {
  id: number;
}

type ToastListener = (toast: ToastItem) => void;

const listeners = new Set<ToastListener>();
let nextToastId = 1;

/**
 * Push a transient machined-instrument notification to the bottom-right HUD rail.
 */
export function pushToast(payload: InstrumentToastPayload): void {
  const item: ToastItem = {
    id: nextToastId++,
    tone: payload.tone ?? 'active',
    title: payload.title,
    detail: payload.detail,
  };
  for (const listener of listeners) {
    listener(item);
  }
}

const DOT_COLOR: Record<StatusTone, string> = {
  idle: 'bg-[var(--ink-muted)]',
  active: 'bg-[var(--era-accent)]',
  verified: 'bg-[var(--status-verified)]',
  alert: 'bg-[var(--status-alert)]',
};

const BORDER_COLOR: Record<StatusTone, string> = {
  idle: 'border-[var(--hairline)]',
  active: 'border-[var(--era-accent-border)]',
  verified: 'border-[var(--status-verified-border)]',
  alert: 'border-[var(--status-alert-border)]',
};

/**
 * Renders up to 3 transient status toasts above the bottom-right telemetry strip.
 */
export function InstrumentToasts() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const timers = new Map<number, ReturnType<typeof setTimeout>>();

    const onToast: ToastListener = (item) => {
      setToasts((prev) => [...prev.slice(-2), item]);
      const timer = setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== item.id));
        timers.delete(item.id);
      }, 2600);
      timers.set(item.id, timer);
    };

    listeners.add(onToast);
    return () => {
      listeners.delete(onToast);
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed right-3 bottom-14 z-20 flex max-w-[280px] flex-col items-end gap-1.5 sm:right-4"
    >
      {toasts.map((t) => {
        const tone = t.tone ?? 'active';
        return (
          <div
            key={t.id}
            className={`instrument-chassis flex items-center gap-2 px-3 py-2 text-xs transition-[opacity,transform] duration-150 ease-[var(--ease-out)] ${BORDER_COLOR[tone]}`}
          >
            <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${DOT_COLOR[tone]}`} />
            <div className="min-w-0">
              <div className="truncate font-medium text-[var(--ink-primary)]">{t.title}</div>
              {t.detail ? (
                <div className="truncate font-mono text-[10px] text-[var(--ink-secondary)]">
                  {t.detail}
                </div>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
