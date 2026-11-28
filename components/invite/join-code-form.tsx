'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import { redeemCodeAction, type RedeemActionState } from '@/lib/actions/invite';
import { APP_COPY } from '@/lib/config/copy';
import { formatInviteCodeInput } from '@/lib/invite/code';

const INITIAL_STATE: RedeemActionState = { ok: false };

export interface JoinCodeFormProps {
  continueTarget: string;
}

/**
 * Form masukkan kode guru (Design.md A2).
 * Huruf otomatis kapital, dikelompokkan 4-4, dan mendukung tempel langsung.
 */
export function JoinCodeForm({ continueTarget }: JoinCodeFormProps) {
  const [codeValue, setCodeValue] = useState('');
  const [state, action, isPending] = useActionState(redeemCodeAction, INITIAL_STATE);

  if (state.ok && state.teacherName) {
    return (
      <div className="space-y-6 text-center">
        <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-[var(--ok-soft)] text-[var(--ok)]">
          <CheckCircle2 size={28} strokeWidth={1.75} aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-[26px] leading-[1.15] font-bold text-[var(--ink)]">
            {APP_COPY.join.successTitle}
          </h1>
          <p className="text-base text-[var(--ink-muted)]">
            Kamu sekarang murid <strong className="text-[var(--ink)]">{state.teacherName}</strong>.
          </p>
        </div>

        <Link
          href={continueTarget}
          className="inline-flex min-h-[48px] w-full items-center justify-center rounded-[12px] border-b-2 border-[var(--forest-press)] bg-[var(--forest)] px-6 py-3 text-base font-semibold text-[var(--on-forest)] transition-transform duration-120 hover:brightness-95 active:translate-y-[1px]"
        >
          {APP_COPY.join.successButton}
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-5" noValidate>
      <div className="space-y-1.5">
        <h1 className="font-display text-[26px] leading-[1.15] font-bold text-[var(--ink)]">
          {APP_COPY.join.title}
        </h1>
        <p className="text-sm leading-[1.45] text-[var(--ink-muted)]">{APP_COPY.join.subtitle}</p>
      </div>

      {state.message && <StatusBanner tone="bad">{state.message}</StatusBanner>}

      <TextField
        id="teacher-invite-code-input"
        name="code"
        type="text"
        label={APP_COPY.join.codeLabel}
        helperText={APP_COPY.join.codeHelp}
        value={codeValue}
        onChange={(event) => setCodeValue(formatInviteCodeInput(event.target.value))}
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        maxLength={9}
        required
        placeholder="ABCD-2345"
        className="font-display tabular-nums text-center text-xl font-bold tracking-[0.14em] uppercase"
      />

      <Button type="submit" variant="primary" fullWidth loading={isPending}>
        {APP_COPY.join.submit}
      </Button>
    </form>
  );
}
