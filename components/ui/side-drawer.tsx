'use client';

import { useEffect, useId, type ReactNode } from 'react';
import { X } from 'lucide-react';

export interface SideDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  width?: 'md' | 'lg' | 'xl';
  busy?: boolean;
  footer?: ReactNode;
  children: ReactNode;
}

const WIDTH_CLASSES = {
  md: 'md:max-w-[500px]',
  lg: 'md:max-w-[640px]',
  xl: 'md:max-w-[780px]',
} as const;

/**
 * Panel geser responsif: Bottom Sheet di HP/tablet kecil (< 768px) dan Side Drawer kanan di layar lebar (>= 768px).
 */
export function SideDrawer({
  open,
  onClose,
  title,
  subtitle,
  width = 'lg',
  busy = false,
  footer,
  children,
}: SideDrawerProps) {
  const titleId = useId();
  const subtitleId = useId();

  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busy) {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, busy, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={subtitle ? subtitleId : undefined}
      className="fixed inset-0 z-40 flex items-end justify-center md:items-stretch md:justify-end"
    >
      {/* Latar belakang gelap transparan */}
      <button
        type="button"
        aria-label="Tutup panel"
        disabled={busy}
        onClick={onClose}
        className="fixed inset-0 bg-black/50 backdrop-blur-[2px] transition-opacity"
      />

      {/* Kontainer Drawer / Bottom Sheet */}
      <div
        className={[
          'animate-nala-slide-up md:animate-nala-slide-right relative z-10 flex max-h-[90dvh] w-full flex-col rounded-t-[24px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] shadow-[var(--shadow-md)] md:h-full md:max-h-none md:rounded-t-none md:rounded-l-[24px]',
          WIDTH_CLASSES[width],
        ].join(' ')}
      >
        {/* Pegangan visual mobile bottom sheet */}
        <div className="flex justify-center pt-2.5 md:hidden" aria-hidden="true">
          <span className="h-1.5 w-11 rounded-full bg-[var(--line-strong)]/40" />
        </div>

        <header className="flex items-start justify-between gap-3 border-b border-[var(--line)] px-5 py-4 sm:px-6">
          <div className="min-w-0 space-y-0.5">
            <h2 id={titleId} className="font-display text-xl font-bold text-[var(--ink)]">
              {title}
            </h2>
            {subtitle && (
              <p id={subtitleId} className="text-sm text-[var(--ink-muted)]">
                {subtitle}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Tutup panel"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[12px] text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-soft)] hover:text-[var(--ink)]"
          >
            <X size={20} strokeWidth={1.85} aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>

        {footer && (
          <footer className="border-t border-[var(--line)] bg-[var(--surface-soft)] px-5 py-4 sm:px-6">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}
