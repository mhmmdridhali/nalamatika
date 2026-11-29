'use client';

import { motion } from 'framer-motion';
import { CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { useActionState, useState } from 'react';
import { NalaMascot } from '@/components/brand/nala-mascot';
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
 * Form masukkan kode guru: huruf otomatis kapital, format 4-4, dan animasi sukses bersama Nala.
 */
export function JoinCodeForm({ continueTarget }: JoinCodeFormProps) {
  const [codeValue, setCodeValue] = useState('');
  const [state, action, isPending] = useActionState(redeemCodeAction, INITIAL_STATE);

  if (state.ok && state.teacherName) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'tween', duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="space-y-6 text-center"
      >
        <div className="flex flex-col items-center gap-3">
          <NalaMascot mood="excited" size={112} interactive={false} />
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ok-soft)] px-3 py-1 text-xs font-bold text-[var(--ok)]">
            <CheckCircle2 size={15} strokeWidth={2.2} aria-hidden="true" />
            <span>Terhubung ke kelas</span>
          </div>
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
          className="inline-flex min-h-[48px] w-full items-center justify-center rounded-[12px] border-b-2 border-[var(--forest-press)] bg-[var(--forest)] px-6 py-3 text-base font-semibold text-[var(--on-forest)] transition-transform duration-150 hover:brightness-95 active:translate-y-[1px]"
        >
          {APP_COPY.join.successButton}
        </Link>
      </motion.div>
    );
  }

  return (
    <form action={action} className="space-y-5" noValidate>
      <div className="space-y-1.5">
        <h1 className="font-display text-[26px] leading-[1.15] font-bold text-[var(--ink)]">
          {APP_COPY.join.title}
        </h1>
        <p className="text-sm leading-[1.5] text-[var(--ink-muted)]">{APP_COPY.join.subtitle}</p>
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
