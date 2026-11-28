'use client';

import { useActionState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import { updatePasswordAction, type AuthActionState } from '@/lib/actions/auth';
import { APP_COPY } from '@/lib/config/copy';

const INITIAL_STATE: AuthActionState = { ok: false };

export function ResetPasswordForm({ redirectTarget }: { redirectTarget: string }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(updatePasswordAction, INITIAL_STATE);

  useEffect(() => {
    if (!state.ok) return;
    const timer = window.setTimeout(() => {
      router.push(redirectTarget);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [state.ok, redirectTarget, router]);

  return (
    <form action={action} className="space-y-4" noValidate>
      {state.message && <StatusBanner tone={state.ok ? 'ok' : 'bad'}>{state.message}</StatusBanner>}

      <TextField
        id="new-password"
        name="password"
        type="password"
        label={APP_COPY.auth.newPasswordLabel}
        helperText={APP_COPY.auth.passwordHelpSignUp}
        autoComplete="new-password"
        required
        error={state.fieldErrors?.password}
      />

      <TextField
        id="confirm-password"
        name="confirmPassword"
        type="password"
        label={APP_COPY.auth.newPasswordConfirmLabel}
        autoComplete="new-password"
        required
        error={state.fieldErrors?.confirmPassword}
      />

      <Button type="submit" variant="primary" fullWidth loading={pending}>
        {APP_COPY.auth.newPasswordSubmit}
      </Button>
    </form>
  );
}
