'use client';

import { useEffect, useId, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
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

const PANEL_TRANSITION = {
  type: 'tween' as const,
  duration: 0.32,
  ease: [0.16, 1, 0.3, 1] as const,
};

function subscribeViewport(onStoreChange: () => void) {
  const mq = window.matchMedia('(min-width: 768px)');
  mq.addEventListener('change', onStoreChange);
  return () => mq.removeEventListener('change', onStoreChange);
}

function getIsDesktopSnapshot() {
  return window.matchMedia('(min-width: 768px)').matches;
}

function getIsDesktopServerSnapshot() {
  return false;
}

function subscribeClientOnly() {
  return () => {};
}

function getIsClientSnapshot() {
  return true;
}

function getIsClientServerSnapshot() {
  return false;
}

/**
 * Panel geser responsif:
 * - Mobile (< 768px): Bottom Sheet naik dari bawah & turun ke bawah (`y: 100% <-> 0`).
 * - Desktop (>= 768px): Side Drawer geser masuk & keluar dari kanan (`x: 100% <-> 0`).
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
  const shouldReduceMotion = useReducedMotion();
  const isClient = useSyncExternalStore(
    subscribeClientOnly,
    getIsClientSnapshot,
    getIsClientServerSnapshot,
  );
  const isDesktop = useSyncExternalStore(
    subscribeViewport,
    getIsDesktopSnapshot,
    getIsDesktopServerSnapshot,
  );

  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busy && !document.querySelector('dialog[open]')) {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, busy, onClose]);

  const panelInitial = shouldReduceMotion
    ? { opacity: 0 }
    : isDesktop
      ? { x: '100%', y: 0, opacity: 1 }
      : { x: 0, y: '100%', opacity: 1 };

  const panelAnimate = shouldReduceMotion ? { opacity: 1 } : { x: 0, y: 0, opacity: 1 };

  const panelExit = shouldReduceMotion
    ? { opacity: 0 }
    : isDesktop
      ? { x: '100%', y: 0, opacity: 1 }
      : { x: 0, y: '100%', opacity: 1 };

  if (!isClient) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={subtitle ? subtitleId : undefined}
          className="fixed inset-0 z-40 m-0 flex items-end justify-center overflow-hidden md:items-stretch md:justify-end"
        >
          {/* Latar belakang gelap transparan */}
          <motion.button
            type="button"
            aria-label="Tutup panel"
            disabled={busy}
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ type: 'tween', duration: shouldReduceMotion ? 0.05 : 0.24 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
          />

          {/* Kontainer Drawer / Bottom Sheet */}
          <motion.div
            key={isDesktop ? 'drawer-desktop' : 'drawer-mobile'}
            initial={panelInitial}
            animate={panelAnimate}
            exit={panelExit}
            transition={shouldReduceMotion ? { type: 'tween', duration: 0.05 } : PANEL_TRANSITION}
            className={[
              'relative z-10 flex max-h-[92dvh] w-full flex-col rounded-t-[24px] border-x border-t border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] shadow-[var(--shadow-md)] will-change-transform md:h-full md:max-h-none md:rounded-t-none md:rounded-l-[20px] md:border-y-0 md:border-r-0 md:border-l',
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
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
