'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ArrowLeft, Check, Download, ExternalLink, Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { StatusBanner } from '@/components/ui/status-banner';
import { useToast } from '@/components/ui/toast-provider';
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
 * Modal ekspor Laporan Belajar PDF 2 langkah: atur periode & pratinjau inline sebelum unduh (BE-4).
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
  const { toast } = useToast();
  const commentId = useId();
  const copy = APP_COPY.teacher.reportDialog;

  const [step, setStep] = useState<'config' | 'preview'>('config');
  const [preset, setPreset] = useState<ReportPreset>('30d');
  const [customStart, setCustomStart] = useState(defaultCustomStart);
  const [customEnd, setCustomEnd] = useState(defaultCustomEnd);
  const [comment, setComment] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewFilename, setPreviewFilename] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const isDateRangeInvalid =
    preset === 'custom' && Boolean(customStart && customEnd && customStart > customEnd);

  function revokePreviewUrl() {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewUrl(null);
  }

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, []);

  function handleClose() {
    if (loading) return;
    revokePreviewUrl();
    setStep('config');
    setError(null);
    onClose();
  }

  async function requestReportPdf(previewOnly: boolean) {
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
        preview: previewOnly,
      }),
    });

    if (!response.ok) {
      let message = 'Gagal membuat laporan PDF.';
      try {
        const errPayload = (await response.json()) as { error?: string };
        if (errPayload.error) message = errPayload.error;
      } catch {
        // abaikan respons non-JSON
      }
      throw new Error(message);
    }

    const blob = await response.blob();
    const filename = extractFilenameFromHeader(
      response.headers.get('Content-Disposition'),
      `Laporan-Belajar_${studentId}.pdf`,
    );
    return { blob, filename };
  }

  async function handlePreview() {
    setError(null);
    if (preset === 'custom' && (!customStart || !customEnd)) {
      setError('Pilih tanggal mulai dan tanggal akhir untuk rentang khusus.');
      return;
    }
    if (isDateRangeInvalid) {
      setError('Tanggal mulai tidak boleh setelah tanggal selesai.');
      return;
    }

    setLoading(true);
    try {
      const { blob, filename } = await requestReportPdf(true);
      revokePreviewUrl();
      const nextUrl = URL.createObjectURL(blob);
      previewUrlRef.current = nextUrl;
      setPreviewUrl(nextUrl);
      setPreviewFilename(filename);
      setStep('preview');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Tidak dapat terhubung ke server untuk membuat pratinjau PDF.',
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleDownload() {
    setError(null);
    if (preset === 'custom' && (!customStart || !customEnd)) {
      setError('Pilih tanggal mulai dan tanggal akhir untuk rentang khusus.');
      return;
    }
    if (isDateRangeInvalid) {
      setError('Tanggal mulai tidak boleh setelah tanggal selesai.');
      return;
    }

    setLoading(true);
    try {
      const { blob, filename } = await requestReportPdf(false);
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);

      toast({
        title: 'Laporan PDF diunduh',
        description: filename,
        tone: 'success',
      });
      onDownloaded?.();
      revokePreviewUrl();
      setStep('config');
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Tidak dapat terhubung ke server untuk mengunduh PDF.',
      );
    } finally {
      setLoading(false);
    }
  }

  const activePresetLabel = copy.presets.find((p) => p.value === preset)?.label ?? preset;

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={
        step === 'preview' ? `Pratinjau PDF · ${studentName}` : `${copy.title} · ${studentName}`
      }
      description={
        step === 'preview'
          ? `Pratinjau periode ${activePresetLabel}. Riwayat unduhan baru dicatat setelah Anda menekan Unduh PDF.`
          : copy.description
      }
      size={step === 'preview' ? 'xl' : 'md'}
      busy={loading}
      footer={
        step === 'config' ? (
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" disabled={loading} onClick={handleClose}>
              {copy.cancelAction}
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={loading || isDateRangeInvalid}
              onClick={handleDownload}
            >
              <Download size={16} strokeWidth={1.8} aria-hidden="true" />
              <span>Unduh langsung</span>
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={isDateRangeInvalid}
              loading={loading}
              loadingText="Menyiapkan pratinjau..."
              onClick={handlePreview}
            >
              <Eye size={17} strokeWidth={1.8} aria-hidden="true" />
              <span>Lihat pratinjau PDF</span>
            </Button>
          </div>
        ) : (
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              variant="secondary"
              disabled={loading}
              onClick={() => setStep('config')}
            >
              <ArrowLeft size={16} strokeWidth={1.8} aria-hidden="true" />
              <span>Ubah pengaturan</span>
            </Button>

            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              {previewUrl && (
                <a
                  href={previewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--surface-soft)]"
                >
                  <ExternalLink size={16} strokeWidth={1.8} aria-hidden="true" />
                  <span>Buka di tab baru</span>
                </a>
              )}
              <Button
                type="button"
                variant="primary"
                loading={loading}
                loadingText={copy.downloading}
                onClick={handleDownload}
              >
                <Download size={17} strokeWidth={1.8} aria-hidden="true" />
                <span>{copy.downloadAction}</span>
              </Button>
            </div>
          </div>
        )
      }
    >
      {step === 'config' ? (
        <div className="space-y-5">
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
                      'flex min-h-[44px] items-center gap-2.5 rounded-[12px] border px-3.5 py-2 text-left text-sm font-semibold transition-colors',
                      active
                        ? 'border-[var(--forest)] bg-[var(--forest-soft)] text-[var(--ink)]'
                        : 'border-[var(--line-strong)] bg-[var(--surface-soft)] text-[var(--ink-muted)] hover:text-[var(--ink)]',
                    ].join(' ')}
                  >
                    <span
                      aria-hidden="true"
                      className={[
                        'inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
                        active
                          ? 'border-[var(--forest)] bg-[var(--forest)] text-[var(--on-forest)]'
                          : 'border-[var(--line-strong)] bg-[var(--surface)]',
                      ].join(' ')}
                    >
                      {active ? <Check size={10} strokeWidth={2.7} /> : null}
                    </span>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {preset === 'custom' && (
            <div className="space-y-2">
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
                    name="reportCustomStart"
                    type="date"
                    max={customEnd || undefined}
                    value={customStart}
                    onChange={(event) => setCustomStart(event.target.value)}
                    className="min-h-[46px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2 text-base text-[var(--ink)] sm:text-sm"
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
                    name="reportCustomEnd"
                    type="date"
                    min={customStart || undefined}
                    value={customEnd}
                    onChange={(event) => setCustomEnd(event.target.value)}
                    className="min-h-[46px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2 text-base text-[var(--ink)] sm:text-sm"
                  />
                </div>
              </div>
              {isDateRangeInvalid && (
                <p role="alert" className="text-xs font-medium text-[var(--bad)]">
                  Tanggal mulai tidak boleh setelah tanggal selesai.
                </p>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor={commentId} className="block text-sm font-semibold text-[var(--ink)]">
                {copy.commentLabel}
              </label>
              <span className="tabular-nums text-xs font-medium text-[var(--ink-muted)]">
                {comment.length}/{MAX_COMMENT_LENGTH}
              </span>
            </div>
            <textarea
              id={commentId}
              name="reportComment"
              rows={3}
              maxLength={MAX_COMMENT_LENGTH}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              placeholder={copy.commentPlaceholder}
              className="min-h-[92px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-base text-[var(--ink)] placeholder:text-[var(--ink-muted)] sm:text-sm"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[var(--ink-muted)]">{copy.commentHint}</p>
              {latestCommentBody && comment.trim().length === 0 ? (
                <button
                  type="button"
                  onClick={() => setComment(latestCommentBody.slice(0, MAX_COMMENT_LENGTH))}
                  className="inline-flex min-h-[36px] items-center rounded-[10px] px-2 text-xs font-semibold text-[var(--forest)] underline underline-offset-4 hover:opacity-80"
                >
                  Pakai catatan terakhir
                </button>
              ) : null}
            </div>
          </div>

          {error && <StatusBanner tone="bad">{error}</StatusBanner>}
        </div>
      ) : (
        <div className="space-y-3">
          {error && <StatusBanner tone="bad">{error}</StatusBanner>}
          {previewUrl ? (
            <>
              <div className="space-y-2 rounded-[14px] border border-[var(--line)] bg-[var(--surface-soft)] p-3.5 md:hidden">
                <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                  Beberapa peramban HP tidak menampilkan pratinjau PDF di dalam bingkai. Gunakan
                  tombol di bawah untuk membuka atau mengunduh langsung.
                </p>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={previewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-[11px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)]"
                  >
                    <ExternalLink size={14} strokeWidth={1.8} aria-hidden="true" />
                    <span>Buka di tab baru</span>
                  </a>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    loading={loading}
                    onClick={handleDownload}
                    className="flex-1"
                  >
                    <Download size={14} strokeWidth={1.8} aria-hidden="true" />
                    <span>Unduh langsung</span>
                  </Button>
                </div>
              </div>

              <div className="overflow-hidden rounded-[14px] border border-[var(--line)] bg-[var(--surface-soft)]">
                <iframe
                  src={previewUrl}
                  title={`Pratinjau ${previewFilename || 'Laporan Belajar PDF'}`}
                  className="h-[54vh] w-full bg-white sm:h-[60vh]"
                />
              </div>
            </>
          ) : (
            <p className="text-sm text-[var(--ink-muted)]">Pratinjau tidak tersedia.</p>
          )}
        </div>
      )}
    </Modal>
  );
}
