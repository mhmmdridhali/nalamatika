'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  busy?: boolean;
  footer?: ReactNode;
  children?: ReactNode;
}

const SIZE_CLASSES = {
  sm: 'max-w-[440px]',
  md: 'max-w-[560px]',
  lg: 'max-w-[740px]',
  xl: 'max-w-[920px]',
} as const;

/**
 * Dialog modal standar berbasis elemen <dialog> native agar selalu di top-layer
 * dengan manajemen fokus otomatis dan dukungan ESC.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  size = 'md',
  busy = false,
  footer,
  children,
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) {
          onClose();
        }
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current && !busy) {
          onClose();
        }
      }}
      className={[
        'animate-nala-pop-in m-auto w-[calc(100%-1.5rem)] rounded-[24px] border border-[var(--line)] bg-[var(--surface)] p-0 text-[var(--ink)] shadow-[var(--shadow-md)] backdrop:bg-[var(--backdrop)] backdrop:backdrop-blur-[2px]',
        SIZE_CLASSES[size],
      ].join(' ')}
    >
      <div className="flex max-h-[88dvh] flex-col">
        <header className="flex items-start justify-between gap-3 border-b border-[var(--line)] px-5 py-4 sm:px-6">
          <div className="min-w-0 space-y-1">
            <h2 id={titleId} className="font-display text-xl font-bold text-[var(--ink)]">
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className="text-sm text-[var(--ink-muted)]">
                {description}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Tutup dialog"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[12px] text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-soft)] hover:text-[var(--ink)]"
          >
            <X size={20} strokeWidth={1.85} aria-hidden="true" />
          </button>
        </header>

        {children !== undefined && children !== null && children !== false && (
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        )}

        {footer && (
          <footer className="border-t border-[var(--line)] bg-[var(--surface-soft)] px-5 py-4 sm:px-6">
            {footer}
          </footer>
        )}
      </div>
    </dialog>
  );
}
