'use client';

import { useState, useTransition } from 'react';
import { Check, CheckCircle2, Copy, Lock, RefreshCw, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { StatusBanner } from '@/components/ui/status-banner';
import { APP_COPY } from '@/lib/config/copy';
import { formatInviteCode } from '@/lib/invite/code';

export interface InviteCodeCardProps {
  inviteCode: string;
  inviteEnabled: boolean;
  codeRotatedAt: string | null;
  onToggleEnabled: (nextEnabled: boolean) => Promise<{ ok: boolean; error?: string }>;
  onRotateCode: () => Promise<{ ok: boolean; error?: string }>;
}

function formatDateTimeId(iso: string | null): string | null {
  if (!iso) return null;
  try {
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Makassar',
    }).format(new Date(iso));
  } catch {
    return null;
  }
}

/**
 * Kartu Kode Guru lengkap (Design.md bagian 5 & G9).
 * Menampilkan kode 4-4 tabular, status aktif/ditutup, serta aksi Salin, Bagikan, Tutup/Buka, dan Ganti.
 */
export function InviteCodeCard({
  inviteCode,
  inviteEnabled,
  codeRotatedAt,
  onToggleEnabled,
  onRotateCode,
}: InviteCodeCardProps) {
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const formattedCode = formatInviteCode(inviteCode);
  const rotatedLabel = formatDateTimeId(codeRotatedAt);

  async function handleCopyCode() {
    setErrorMsg(null);
    try {
      await navigator.clipboard.writeText(inviteCode);
      setCopiedNotice(APP_COPY.teacher.codeCard.copied);
    } catch {
      setErrorMsg('Gagal menyalin kode otomatis. Silakan salin secara manual.');
    }
  }

  async function handleShareCode() {
    setErrorMsg(null);
    const shareText = `Gabung ke kelas Nalamatika dengan kode guru: ${inviteCode}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Kode guru Nalamatika',
          text: shareText,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
      }
    }

    try {
      await navigator.clipboard.writeText(shareText);
      setCopiedNotice('Pesan undangan disalin.');
    } catch {
      setErrorMsg('Gagal membagikan kode. Silakan salin kode secara manual.');
    }
  }

  function handleToggle() {
    setErrorMsg(null);
    setCopiedNotice(null);
    startTransition(async () => {
      const res = await onToggleEnabled(!inviteEnabled);
      if (!res.ok) {
        setErrorMsg(res.error ?? APP_COPY.errors.unexpected);
      }
    });
  }

  function handleRotateConfirm() {
    setErrorMsg(null);
    setCopiedNotice(null);
    startTransition(async () => {
      const res = await onRotateCode();
      setConfirmOpen(false);
      if (!res.ok) {
        setErrorMsg(res.error ?? APP_COPY.errors.unexpected);
      } else {
        setCopiedNotice('Kode guru baru aktif. Kode lama sudah tidak berlaku.');
      }
    });
  }

  return (
    <section
      aria-labelledby="teacher-code-heading"
      className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="teacher-code-heading" className="font-display text-xl font-bold text-[var(--ink)]">
          {APP_COPY.teacher.codeCard.title}
        </h2>

        <span
          className={[
            'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold',
            inviteEnabled
              ? 'border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ink)]'
              : 'border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--ink)]',
          ].join(' ')}
        >
          {inviteEnabled ? (
            <CheckCircle2
              size={16}
              strokeWidth={1.75}
              aria-hidden="true"
              className="text-[var(--ok)]"
            />
          ) : (
            <Lock size={16} strokeWidth={1.75} aria-hidden="true" className="text-[var(--bad)]" />
          )}
          <span>
            {inviteEnabled
              ? APP_COPY.teacher.codeCard.statusActive
              : APP_COPY.teacher.codeCard.statusClosed}
          </span>
        </span>
      </div>

      <div className="mt-4 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] px-4 py-5 text-center sm:px-6">
        <p
          data-testid="teacher-invite-code"
          className="font-display tabular-nums text-[28px] font-extrabold tracking-[0.12em] text-[var(--ink)] sm:text-[34px]"
        >
          {formattedCode}
        </p>
        {rotatedLabel && (
          <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
            Terakhir diganti: {rotatedLabel} WITA
          </p>
        )}
      </div>

      {copiedNotice && (
        <div className="mt-3">
          <StatusBanner tone="ok">{copiedNotice}</StatusBanner>
        </div>
      )}

      {errorMsg && (
        <div className="mt-3">
          <StatusBanner tone="bad">{errorMsg}</StatusBanner>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2.5">
        <Button type="button" variant="primary" onClick={handleCopyCode}>
          {copiedNotice === APP_COPY.teacher.codeCard.copied ? (
            <Check size={18} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Copy size={18} strokeWidth={1.75} aria-hidden="true" />
          )}
          <span>{APP_COPY.teacher.codeCard.copy}</span>
        </Button>

        <Button type="button" variant="secondary" onClick={handleShareCode}>
          <Share2 size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>{APP_COPY.teacher.codeCard.share}</span>
        </Button>

        <Button type="button" variant="secondary" loading={isPending} onClick={handleToggle}>
          {inviteEnabled ? APP_COPY.teacher.codeCard.closeCode : APP_COPY.teacher.codeCard.openCode}
        </Button>

        <Button
          type="button"
          variant="secondary"
          disabled={isPending}
          onClick={() => setConfirmOpen(true)}
        >
          <RefreshCw size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>{APP_COPY.teacher.codeCard.rotateCode}</span>
        </Button>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title={APP_COPY.teacher.codeCard.rotateTitle}
        description={APP_COPY.teacher.codeCard.rotateDescription}
        confirmLabel={APP_COPY.teacher.codeCard.rotateConfirm}
        cancelLabel={APP_COPY.teacher.codeCard.cancel}
        destructive={true}
        loading={isPending}
        onConfirm={handleRotateConfirm}
        onCancel={() => setConfirmOpen(false)}
      />
    </section>
  );
}
