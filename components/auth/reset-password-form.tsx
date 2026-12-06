'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast-provider';
import { updatePasswordAction, type AuthActionState } from '@/lib/actions/auth';
import { APP_COPY } from '@/lib/config/copy';

const INITIAL_STATE: AuthActionState = { ok: false };

export function ResetPasswordForm({ redirectTarget }: { redirectTarget: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [state, action, pending] = useActionState(updatePasswordAction, INITIAL_STATE);

  useEffect(() => {
    if (!state.ok) return;
    toast({
      title: 'Kata sandi baru disimpan',
      description: 'Mengarahkan ke ruang belajarmu...',
      tone: 'success',
    });
    const timer = window.setTimeout(() => {
      router.push(redirectTarget);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [state.ok, redirectTarget, router, toast]);

  const toggleButton = (
    <button
      type="button"
      onClick={() => setShowPassword((prev) => !prev)}
      aria-label={showPassword ? APP_COPY.auth.hidePassword : APP_COPY.auth.showPassword}
      aria-pressed={showPassword}
      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] text-[var(--ink-muted)] hover:text-[var(--ink)]"
    >
      {showPassword ? (
        <EyeOff size={18} strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <Eye size={18} strokeWidth={1.75} aria-hidden="true" />
      )}
    </button>
  );

  return (
    <form action={action} className="space-y-4" noValidate>
      {state.message && <StatusBanner tone={state.ok ? 'ok' : 'bad'}>{state.message}</StatusBanner>}

      <TextField
        id="new-password"
        name="password"
        type={showPassword ? 'text' : 'password'}
        label={APP_COPY.auth.newPasswordLabel}
        helperText={APP_COPY.auth.passwordHelpSignUp}
        autoComplete="new-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
        error={state.fieldErrors?.password}
        trailingAction={toggleButton}
      />

      <TextField
        id="confirm-password"
        name="confirmPassword"
        type={showPassword ? 'text' : 'password'}
        label={APP_COPY.auth.newPasswordConfirmLabel}
        autoComplete="new-password"
        value={confirmPassword}
        onChange={(e) => setConfirmPassword(e.target.value)}
        required
        error={state.fieldErrors?.confirmPassword}
      />

      <Button
        type="submit"
        variant="primary"
        fullWidth
        disabled={pending || state.ok}
        loading={pending || state.ok}
        loadingText={state.ok ? 'Mengalihkan...' : undefined}
      >
        {APP_COPY.auth.newPasswordSubmit}
      </Button>
    </form>
  );
}
