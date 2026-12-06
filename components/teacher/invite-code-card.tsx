'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Check, CheckCircle2, Copy, Lock, LockOpen, RefreshCw, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { StatusBanner } from '@/components/ui/status-banner';
import { useToast } from '@/components/ui/toast-provider';
import { APP_COPY } from '@/lib/config/copy';
import { formatInviteCode } from '@/lib/invite/code';
import { DEFAULT_TIMEZONE } from '@/lib/mastery/rules';
import { formatDateTimeInTimeZone } from '@/lib/mastery/streak';

export interface InviteCodeCardProps {
  inviteCode: string;
  inviteEnabled: boolean;
  codeRotatedAt: string | null;
  timezone?: string;
  onToggleEnabled: (nextEnabled: boolean) => Promise<{ ok: boolean; error?: string }>;
  onRotateCode: () => Promise<{ ok: boolean; error?: string }>;
}

/**
 * Kartu Kode Guru lengkap (Design.md bagian 5 & G9).
 */
export function InviteCodeCard({
  inviteCode,
  inviteEnabled,
  codeRotatedAt,
  timezone = DEFAULT_TIMEZONE,
  onToggleEnabled,
  onRotateCode,
}: InviteCodeCardProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [copiedRecently, setCopiedRecently] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<'toggle' | 'rotate' | null>(null);
  const [isPending, startTransition] = useTransition();

  const formattedCode = formatInviteCode(inviteCode);
  const rotatedLabel = codeRotatedAt ? formatDateTimeInTimeZone(codeRotatedAt, timezone) : null;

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
    setPendingAction('toggle');
    startTransition(async () => {
      try {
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
      } finally {
        setPendingAction(null);
      }
    });
  }

  function handleRotateConfirm() {
    setErrorMsg(null);
    setPendingAction('rotate');
    startTransition(async () => {
      try {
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
      } finally {
        setPendingAction(null);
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
          {rotatedLabel && rotatedLabel !== '—'
            ? `Terakhir diganti: ${rotatedLabel}`
            : 'Bagikan kode ini ke siswa untuk bergabung ke kelas Anda.'}
        </p>
      </div>

      {errorMsg && <StatusBanner tone="bad">{errorMsg}</StatusBanner>}

      <div className="flex flex-col gap-3 rounded-[12px] border border-[var(--line)] bg-[var(--surface-soft)] p-3">
        <p
          data-testid="teacher-invite-code"
          className="font-mono tabular-nums text-base font-extrabold tracking-[0.14em] text-[var(--ink)] sm:text-lg"
        >
          {formattedCode}
        </p>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button type="button" variant="primary" size="xs" onClick={handleCopyCode}>
            {copiedRecently ? (
              <Check size={14} strokeWidth={2.1} aria-hidden="true" />
            ) : (
              <Copy size={14} strokeWidth={1.9} aria-hidden="true" />
            )}
            <span>{copiedRecently ? 'Tersalin' : 'Salin'}</span>
          </Button>

          <Button type="button" variant="secondary" size="xs" onClick={handleShareCode}>
            <Share2 size={14} strokeWidth={1.85} aria-hidden="true" />
            <span>Bagikan</span>
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="xs"
            disabled={isPending}
            loading={isPending && pendingAction === 'toggle'}
            aria-label={
              inviteEnabled
                ? APP_COPY.teacher.codeCard.closeCode
                : APP_COPY.teacher.codeCard.openCode
            }
            onClick={handleToggle}
          >
            {inviteEnabled ? (
              <Lock size={14} strokeWidth={1.85} aria-hidden="true" />
            ) : (
              <LockOpen size={14} strokeWidth={1.85} aria-hidden="true" />
            )}
            <span>{inviteEnabled ? 'Tutup' : 'Buka'}</span>
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="xs"
            disabled={isPending}
            loading={isPending && pendingAction === 'rotate'}
            aria-label={APP_COPY.teacher.codeCard.rotateCode}
            onClick={() => setConfirmOpen(true)}
            className="text-[var(--bad)] hover:bg-[var(--bad-soft)]"
          >
            <RefreshCw size={14} strokeWidth={1.85} aria-hidden="true" />
            <span>Ganti</span>
          </Button>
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
