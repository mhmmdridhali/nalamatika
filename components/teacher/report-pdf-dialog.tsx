'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Download, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StatusBanner } from '@/components/ui/status-banner';
import { APP_COPY } from '@/lib/config/copy';
import type { ReportPreset } from '@/lib/report/helpers';

export interface ReportPdfDialogProps {
  open: boolean;
  studentId: string;
  studentName: string;
  defaultCustomStart: string;
  defaultCustomEnd: string;
  latestCommentBody?: string | null;
  onClose: () => void;
  onDownloaded?: () => void;
}

const MAX_COMMENT_LENGTH = 600;

function extractFilenameFromHeader(headerValue: string | null, fallbackName: string): string {
  if (!headerValue) return fallbackName;
  const match = headerValue.match(/filename="?([^";\n]+)"?/i);
  return match?.[1]?.trim() || fallbackName;
}

/**
 * Dialog ekspor Laporan Belajar PDF (G4, `Design.md` bagian 11 & `FR-RPT-1..6`).
 */
export function ReportPdfDialog({
  open,
  studentId,
  studentName,
  defaultCustomStart,
  defaultCustomEnd,
  latestCommentBody,
  onClose,
  onDownloaded,
}: ReportPdfDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const descriptionId = useId();
  const commentId = useId();
  const copy = APP_COPY.teacher.reportDialog;

  const [preset, setPreset] = useState<ReportPreset>('30d');
  const [customStart, setCustomStart] = useState(defaultCustomStart);
  const [customEnd, setCustomEnd] = useState(defaultCustomEnd);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setError(null);
      setSuccessNotice(null);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  async function handleDownload() {
    setError(null);
    setSuccessNotice(null);
    if (preset === 'custom' && (!customStart || !customEnd)) {
      setError('Pilih tanggal mulai dan tanggal akhir untuk rentang khusus.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`/api/laporan/${studentId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          preset,
          periodStart: preset === 'custom' ? customStart : null,
          periodEnd: preset === 'custom' ? customEnd : null,
          comment: comment.trim().length > 0 ? comment.trim() : null,
        }),
      });

      if (!response.ok) {
        let message = 'Gagal membuat laporan PDF.';
        try {
          const errPayload = (await response.json()) as { error?: string };
          if (errPayload.error) {
            message = errPayload.error;
          }
        } catch {
          // Abaikan bila respons bukan JSON
        }
        setError(message);
        return;
      }

      const blob = await response.blob();
      const filename = extractFilenameFromHeader(
        response.headers.get('Content-Disposition'),
        `Laporan-Belajar_${studentId}.pdf`,
      );

      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);

      setSuccessNotice(`Berhasil mengunduh ${filename}.`);
      onDownloaded?.();
    } catch {
      setError('Tidak dapat terhubung ke server untuk membuat PDF.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        if (!loading) onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current && !loading) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-[540px] rounded-[24px] border border-[var(--line)] bg-[var(--surface)] p-6 text-[var(--ink)] shadow-[0_8px_24px_rgba(0,0,0,0.22)] backdrop:bg-black/55"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id={titleId} className="font-display text-xl font-bold text-[var(--ink)]">
            {copy.title}
          </h2>
          <p className="mt-0.5 text-sm font-semibold text-[var(--forest)]">{studentName}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          aria-label="Tutup dialog laporan PDF"
          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[12px] text-[var(--ink-muted)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
        >
          <X size={20} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      <p id={descriptionId} className="mt-2 text-sm leading-[1.5] text-[var(--ink-muted)]">
        {copy.description}
      </p>

      <div className="mt-5 space-y-5">
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold text-[var(--ink)]">Periode laporan</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {copy.presets.map((item) => {
              const active = preset === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setPreset(item.value)}
                  aria-pressed={active}
                  className={[
                    'min-h-[44px] rounded-[12px] border px-3.5 py-2 text-left text-sm font-semibold transition-colors',
                    active
                      ? 'border-[var(--forest)] bg-[var(--forest-soft)] text-[var(--ink)]'
                      : 'border-[var(--line-strong)] bg-[var(--paper)] text-[var(--ink-muted)] hover:text-[var(--ink)]',
                  ].join(' ')}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        {preset === 'custom' ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="report-custom-start"
                className="block text-sm font-semibold text-[var(--ink)]"
              >
                Dari tanggal
              </label>
              <input
                id="report-custom-start"
                type="date"
                value={customStart}
                onChange={(event) => setCustomStart(event.target.value)}
                className="min-h-[48px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2 text-base text-[var(--ink)]"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="report-custom-end"
                className="block text-sm font-semibold text-[var(--ink)]"
              >
                Sampai tanggal
              </label>
              <input
                id="report-custom-end"
                type="date"
                value={customEnd}
                onChange={(event) => setCustomEnd(event.target.value)}
                className="min-h-[48px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2 text-base text-[var(--ink)]"
              />
            </div>
          </div>
        ) : null}

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor={commentId} className="block text-sm font-semibold text-[var(--ink)]">
              {copy.commentLabel}
            </label>
            <span className="text-xs font-medium text-[var(--ink-muted)]">
              {comment.length}/{MAX_COMMENT_LENGTH}
            </span>
          </div>
          <textarea
            id={commentId}
            rows={3}
            maxLength={MAX_COMMENT_LENGTH}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder={copy.commentPlaceholder}
            className="min-h-[96px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-base text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[var(--ink-muted)]">{copy.commentHint}</p>
            {latestCommentBody && comment.trim().length === 0 ? (
              <button
                type="button"
                onClick={() => setComment(latestCommentBody.slice(0, MAX_COMMENT_LENGTH))}
                className="inline-flex min-h-[44px] items-center rounded-[10px] px-2 text-xs font-semibold text-[var(--forest)] underline underline-offset-4 hover:opacity-80"
              >
                Pakai catatan terakhir
              </button>
            ) : null}
          </div>
        </div>

        {error ? <StatusBanner tone="bad">{error}</StatusBanner> : null}
        {successNotice ? <StatusBanner tone="ok">{successNotice}</StatusBanner> : null}
      </div>

      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" disabled={loading} onClick={onClose}>
          {copy.cancelAction}
        </Button>
        <Button type="button" variant="primary" loading={loading} onClick={handleDownload}>
          <Download size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>{loading ? copy.downloading : copy.downloadAction}</span>
        </Button>
      </div>
    </dialog>
  );
}
