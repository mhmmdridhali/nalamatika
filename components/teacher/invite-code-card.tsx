'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Check, CheckCircle2, Copy, Lock, LockOpen, RefreshCw, Share2 } from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { StatusBanner } from '@/components/ui/status-banner';
import { useToast } from '@/components/ui/toast-provider';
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
 */
export function InviteCodeCard({
  inviteCode,
  inviteEnabled,
  codeRotatedAt,
  onToggleEnabled,
  onRotateCode,
}: InviteCodeCardProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [copiedRecently, setCopiedRecently] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const formattedCode = formatInviteCode(inviteCode);
  const rotatedLabel = formatDateTimeId(codeRotatedAt);

  async function handleCopyCode() {
    setErrorMsg(null);
    try {
      await navigator.clipboard.writeText(inviteCode);
      setCopiedRecently(true);
      toast({
        title: APP_COPY.teacher.codeCard.copied,
        description: `Kode ${formattedCode} siap dibagikan ke siswa.`,
        tone: 'success',
      });
      window.setTimeout(() => setCopiedRecently(false), 1800);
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
      toast({ title: 'Pesan undangan disalin ke papan klip', tone: 'success' });
    } catch {
      setErrorMsg('Gagal membagikan kode. Silakan salin kode secara manual.');
    }
  }

  function handleToggle() {
    setErrorMsg(null);
    const nextState = !inviteEnabled;
    startTransition(async () => {
      const res = await onToggleEnabled(nextState);
      if (!res.ok) {
        setErrorMsg(res.error ?? APP_COPY.errors.unexpected);
        return;
      }
      toast({
        title: nextState ? 'Pendaftaran kode guru dibuka' : 'Pendaftaran kode guru ditutup',
        tone: 'success',
      });
      router.refresh();
    });
  }

  function handleRotateConfirm() {
    setErrorMsg(null);
    startTransition(async () => {
      const res = await onRotateCode();
      setConfirmOpen(false);
      if (!res.ok) {
        setErrorMsg(res.error ?? APP_COPY.errors.unexpected);
      } else {
        toast({
          title: 'Kode guru baru aktif',
          description: 'Kode lama langsung tidak berlaku untuk pendaftaran baru.',
          tone: 'success',
        });
        router.refresh();
      }
    });
  }

  return (
    <section
      aria-labelledby="teacher-code-heading"
      className="flex h-full flex-col justify-between gap-3.5 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5"
    >
      <div className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="teacher-code-heading"
            className="font-display text-base font-bold text-[var(--ink)] sm:text-lg"
          >
            {APP_COPY.teacher.codeCard.title}
          </h2>

          <span
            className={[
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
              inviteEnabled
                ? 'border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ink)]'
                : 'border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--ink)]',
            ].join(' ')}
          >
            {inviteEnabled ? (
              <CheckCircle2
                size={13}
                strokeWidth={1.85}
                aria-hidden="true"
                className="text-[var(--ok)]"
              />
            ) : (
              <Lock size={13} strokeWidth={1.85} aria-hidden="true" className="text-[var(--bad)]" />
            )}
            <span>
              {inviteEnabled
                ? APP_COPY.teacher.codeCard.statusActive
                : APP_COPY.teacher.codeCard.statusClosed}
            </span>
          </span>
        </div>

        <p className="text-xs text-[var(--ink-muted)]">
          {rotatedLabel
            ? `Terakhir diganti: ${rotatedLabel} WITA`
            : 'Bagikan kode ini ke siswa untuk bergabung ke kelas Anda.'}
        </p>
      </div>

      {errorMsg && <StatusBanner tone="bad">{errorMsg}</StatusBanner>}

      <div className="flex min-h-[48px] flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--line)] bg-[var(--surface-soft)] py-1.5 pr-1.5 pl-3.5">
        <p
          data-testid="teacher-invite-code"
          className="font-mono tabular-nums text-base font-extrabold tracking-[0.14em] text-[var(--ink)] sm:text-lg"
        >
          {formattedCode}
        </p>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopyCode}
            title={copiedRecently ? 'Kode tersalin' : APP_COPY.teacher.codeCard.copy}
            aria-label={copiedRecently ? 'Kode tersalin' : APP_COPY.teacher.codeCard.copy}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-[var(--forest)] text-[var(--on-forest)] transition-all hover:brightness-95 active:scale-[0.97]"
          >
            {copiedRecently ? (
              <Check size={15} strokeWidth={2.1} aria-hidden="true" />
            ) : (
              <Copy size={15} strokeWidth={1.9} aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={handleShareCode}
            title={APP_COPY.teacher.codeCard.share}
            aria-label={APP_COPY.teacher.codeCard.share}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)] hover:text-[var(--forest)]"
          >
            <Share2 size={15} strokeWidth={1.85} aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={isPending}
            onClick={handleToggle}
            title={
              inviteEnabled
                ? APP_COPY.teacher.codeCard.closeCode
                : APP_COPY.teacher.codeCard.openCode
            }
            aria-label={
              inviteEnabled
                ? APP_COPY.teacher.codeCard.closeCode
                : APP_COPY.teacher.codeCard.openCode
            }
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)] hover:text-[var(--forest)] disabled:cursor-not-allowed disabled:opacity-55"
          >
            {inviteEnabled ? (
              <Lock size={15} strokeWidth={1.85} aria-hidden="true" />
            ) : (
              <LockOpen size={15} strokeWidth={1.85} aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            disabled={isPending}
            onClick={() => setConfirmOpen(true)}
            title={APP_COPY.teacher.codeCard.rotateCode}
            aria-label={APP_COPY.teacher.codeCard.rotateCode}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] transition-colors hover:bg-[var(--bad-soft)] hover:text-[var(--bad)] disabled:cursor-not-allowed disabled:opacity-55"
          >
            <RefreshCw size={15} strokeWidth={1.85} aria-hidden="true" />
          </button>
        </div>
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
