import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { ReactNode } from 'react';

export type StatusBannerTone = 'ok' | 'bad' | 'info' | 'warn';

export interface StatusBannerProps {
  tone: StatusBannerTone;
  title?: string;
  children: ReactNode;
  className?: string;
}

const TONE_STYLES: Record<StatusBannerTone, { container: string; iconColor: string }> = {
  ok: {
    container: 'border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ink)]',
    iconColor: 'text-[var(--ok)]',
  },
  bad: {
    container: 'border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--ink)]',
    iconColor: 'text-[var(--bad)]',
  },
  info: {
    container: 'border-[var(--forest)] bg-[var(--forest-soft)] text-[var(--ink)]',
    iconColor: 'text-[var(--forest)]',
  },
  warn: {
    container: 'border-[var(--line-strong)] bg-[var(--mustard-soft)] text-[var(--ink)]',
    iconColor: 'text-[var(--ink)]',
  },
};

export function StatusBanner({ tone, title, children, className = '' }: StatusBannerProps) {
  const styles = TONE_STYLES[tone];
  const Icon =
    tone === 'ok'
      ? CheckCircle2
      : tone === 'bad'
        ? AlertCircle
        : tone === 'warn'
          ? AlertTriangle
          : Info;

  return (
    <div
      role={tone === 'bad' ? 'alert' : 'status'}
      aria-live={tone === 'bad' ? 'assertive' : 'polite'}
      className={[
        'flex items-start gap-3 rounded-[12px] border px-4 py-3 text-sm leading-[1.45]',
        styles.container,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <Icon
        size={18}
        strokeWidth={1.75}
        aria-hidden="true"
        className={`mt-0.5 shrink-0 ${styles.iconColor}`}
      />
      <div className="min-w-0 flex-1 space-y-0.5">
        {title && <p className="font-semibold text-[var(--ink)]">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}
