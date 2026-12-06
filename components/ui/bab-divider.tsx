import type { ReactNode } from 'react';

export interface BabDividerProps {
  label: string;
  title?: string;
  subtitle?: string;
  headingId?: string;
  badge?: ReactNode;
  className?: string;
}

/**
 * Pemisah antar Bab atau seksi halaman agar struktur belajar terbaca jernih tanpa kartu berlebih.
 */
export function BabDivider({
  label,
  title,
  subtitle,
  headingId,
  badge,
  className = '',
}: BabDividerProps) {
  return (
    <div className={['space-y-1.5 py-2', className].filter(Boolean).join(' ')}>
      <div className="flex items-center gap-3">
        <span className="inline-flex shrink-0 items-center rounded-full border border-[var(--forest-soft)] bg-[var(--forest-soft)] px-3 py-1 text-xs font-bold tracking-wide text-[var(--forest)] uppercase">
          {label}
        </span>
        <div aria-hidden="true" className="h-px flex-1 bg-[var(--line)]" />
        {badge && <div className="shrink-0">{badge}</div>}
      </div>

      {(title || subtitle) && (
        <div className="pl-1">
          {title && (
            <h2
              id={headingId}
              className="font-display text-lg font-bold text-[var(--ink)] sm:text-xl"
            >
              {title}
            </h2>
          )}
          {subtitle && <p className="text-sm text-[var(--ink-muted)]">{subtitle}</p>}
        </div>
      )}
    </div>
  );
}
