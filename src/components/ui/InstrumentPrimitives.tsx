import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type StatusTone = 'idle' | 'active' | 'verified' | 'alert';

interface InstrumentPanelProps {
  as?: 'section' | 'aside';
  accentRule?: boolean;
  ariaLabel?: string;
  className?: string;
  children: ReactNode;
}

/**
 * Primary matte anodized chassis shell for left docks and right inspector drawers.
 */
export function InstrumentPanel({
  as = 'section',
  accentRule = true,
  ariaLabel,
  className = '',
  children,
}: InstrumentPanelProps) {
  const Tag = as;
  return (
    <Tag
      aria-label={ariaLabel}
      className={`instrument-chassis ${accentRule ? 'instrument-chassis-rule' : ''} p-3.5 text-xs ${className}`}
    >
      {children}
    </Tag>
  );
}

interface PanelSectionProps {
  title?: ReactNode;
  meta?: ReactNode;
  action?: ReactNode;
  first?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Flat structural divider section inside an InstrumentPanel (avoids nested card-in-card boxes).
 */
export function PanelSection({
  title,
  meta,
  action,
  first = false,
  className = '',
  children,
}: PanelSectionProps) {
  return (
    <div
      className={`${first ? '' : 'border-t border-[var(--hairline)] pt-3'} ${className}`}
    >
      {title || meta || action ? (
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {title ? (
              <span className="text-[11px] font-semibold tracking-[0.08em] text-[var(--ink-secondary)] uppercase">
                {title}
              </span>
            ) : null}
            {meta ? (
              <span className="truncate font-mono text-[11px] text-[var(--ink-muted)]">
                {meta}
              </span>
            ) : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      ) : null}
      {children}
    </div>
  );
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  title?: string;
  dotColor?: string;
}

interface SegmentedControlProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  accentActive?: boolean;
  className?: string;
}

/**
 * Concentric segmented switcher (`6px` outer track, `4px` inner buttons) with explicit `aria-pressed`.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = 'sm',
  fullWidth = false,
  accentActive = false,
  className = '',
}: SegmentedControlProps<T>) {
  const buttonHeight = size === 'md' ? 'min-h-[30px] px-2.5 text-xs' : 'min-h-[28px] px-2.5 text-[11px]';

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`inline-flex items-center gap-0.5 rounded-[6px] border border-[var(--hairline)] bg-[var(--surface-inset)] p-[2px] ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
    >
      {options.map((opt) => {
        const isActive = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            title={opt.title}
            aria-pressed={isActive}
            onClick={() => onChange(opt.value)}
            className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[4px] font-medium transition-[background-color,color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.98] ${buttonHeight} ${
              fullWidth ? 'flex-1' : ''
            } ${
              isActive
                ? accentActive
                  ? 'bg-[var(--era-accent)] font-semibold text-[var(--era-accent-ink)]'
                  : 'bg-[var(--surface-elevated)] text-[var(--ink-primary)] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            {opt.dotColor ? (
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{
                  backgroundColor:
                    isActive && accentActive ? 'var(--era-accent-ink)' : opt.dotColor,
                }}
              />
            ) : null}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'verified';
type ButtonSize = 'sm' | 'md' | 'icon';

interface InstrumentButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  active?: boolean;
}

/**
 * Tactile instrument control button with >=28-32px hit targets and instant active feedback.
 */
export function InstrumentButton({
  variant = 'secondary',
  size = 'md',
  active = false,
  className = '',
  type = 'button',
  children,
  ...rest
}: InstrumentButtonProps) {
  const sizeClass =
    size === 'icon'
      ? 'h-8 w-8 p-0'
      : size === 'sm'
        ? 'min-h-[28px] px-2.5 py-1 text-[11px]'
        : 'min-h-[32px] px-3 py-1.5 text-xs';

  const variantClass: Record<ButtonVariant, string> = {
    primary:
      'border border-[var(--era-accent)] bg-[var(--era-accent)] font-semibold text-[var(--era-accent-ink)] hover:brightness-110',
    secondary: active
      ? 'border border-[var(--era-accent-border)] bg-[var(--era-accent-soft)] text-[var(--ink-primary)]'
      : 'border border-[var(--hairline-strong)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] hover:border-[var(--era-accent-border)]',
    ghost: active
      ? 'border border-[var(--era-accent-border)] bg-[var(--era-accent-soft)] text-[var(--ink-primary)]'
      : 'border border-[var(--hairline)] bg-[var(--surface-inset)] text-[var(--ink-secondary)] hover:border-[var(--hairline-strong)] hover:text-[var(--ink-primary)]',
    danger: active
      ? 'border border-[var(--status-alert)] bg-[var(--status-alert)] font-semibold text-[#090A0D]'
      : 'border border-[var(--status-alert-border)] bg-[var(--status-alert-soft)] text-[#FCA5A5] hover:bg-[rgba(240,82,82,0.22)]',
    verified: active
      ? 'border border-[var(--status-verified)] bg-[var(--status-verified)] font-semibold text-[#090A0D]'
      : 'border border-[var(--status-verified-border)] bg-[var(--status-verified-soft)] text-[#6EE7B7] hover:bg-[rgba(52,211,153,0.22)]',
  };

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[4px] font-medium transition-[background-color,color,border-color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100 ${sizeClass} ${variantClass[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

interface StatusLedProps {
  tone?: StatusTone;
  label: string;
  className?: string;
}

/**
 * Paired hardware LED + uppercase monospace badge (never carries status by color alone).
 */
export function StatusLed({ tone = 'idle', label, className = '' }: StatusLedProps) {
  const toneStyles: Record<StatusTone, { box: string; dot: string }> = {
    idle: {
      box: 'border-[var(--hairline)] bg-[var(--surface-inset)] text-[var(--ink-secondary)]',
      dot: 'bg-[var(--ink-muted)]',
    },
    active: {
      box: 'border-[var(--era-accent-border)] bg-[var(--era-accent-soft)] text-[var(--ink-primary)]',
      dot: 'bg-[var(--era-accent)]',
    },
    verified: {
      box: 'border-[var(--status-verified-border)] bg-[var(--status-verified-soft)] text-[#6EE7B7]',
      dot: 'bg-[var(--status-verified)]',
    },
    alert: {
      box: 'border-[var(--status-alert-border)] bg-[var(--status-alert-soft)] text-[#FCA5A5]',
      dot: 'bg-[var(--status-alert)]',
    },
  };

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[3px] border px-2 py-0.5 font-mono text-[10px] font-semibold tracking-[0.04em] uppercase ${toneStyles[tone].box} ${className}`}
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${toneStyles[tone].dot}`} />
      {label}
    </span>
  );
}

interface TelemetryRowProps {
  label: string;
  value: ReactNode;
  valueClassName?: string;
}

/**
 * Single-line monospace tabular-nums key/value telemetry row.
 */
export function TelemetryRow({
  label,
  value,
  valueClassName = 'text-[var(--ink-primary)]',
}: TelemetryRowProps) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-0.5 font-mono text-[11px]">
      <span className="shrink-0 text-[var(--ink-secondary)]">{label}</span>
      <span className={`truncate text-right tabular-nums ${valueClassName}`}>{value}</span>
    </div>
  );
}
