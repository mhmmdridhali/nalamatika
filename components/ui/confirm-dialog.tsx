'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from './button';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  confirmDisabled?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: ReactNode;
}

/**
 * Dialog konfirmasi merusak (Design.md bagian 5, 10, 12).
 * Menggunakan elemen <dialog> asli agar selalu di top-layer, mendukung Esc, dan mengelola fokus.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Batal',
  destructive = true,
  loading = false,
  confirmDisabled = false,
  onConfirm,
  onCancel,
  children,
}: ConfirmDialogProps) {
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

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        if (!loading) {
          onCancel();
        }
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current && !loading) {
          onCancel();
        }
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-[460px] rounded-[24px] border border-[var(--line)] bg-[var(--surface)] p-6 text-[var(--ink)] shadow-[0_8px_24px_rgba(0,0,0,0.22)] backdrop:bg-black/55"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 id={titleId} className="font-display text-xl font-bold text-[var(--ink)]">
          {title}
        </h2>
        <button
          type="button"
          onClick={onCancel}
          disabled={loading}
          aria-label="Tutup dialog"
          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[12px] text-[var(--ink-muted)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
        >
          <X size={20} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      <p id={descriptionId} className="mt-2 text-base leading-[1.5] text-[var(--ink-muted)]">
        {description}
      </p>

      {children && <div className="mt-4">{children}</div>}

      <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="secondary"
          onClick={onCancel}
          disabled={loading}
          className="w-full sm:w-auto"
        >
          {cancelLabel}
        </Button>
        <Button
          type="button"
          variant={destructive ? 'danger' : 'primary'}
          onClick={onConfirm}
          loading={loading}
          disabled={confirmDisabled}
          className="w-full sm:w-auto"
        >
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
