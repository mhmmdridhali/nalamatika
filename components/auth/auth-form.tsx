'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import { Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import {
  requestPasswordResetAction,
  signInWithPasswordAction,
  signUpWithPasswordAction,
  type AuthActionState,
} from '@/lib/actions/auth';
import { APP_COPY } from '@/lib/config/copy';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export interface AuthFormProps {
  initialMode: 'signin' | 'signup';
  safeNext: string | null;
  initialErrorCode?: string | null;
}

const INITIAL_STATE: AuthActionState = { ok: false };

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.25 0-6-2.19-6.98-5.14H1.01v3.14C3.02 21.14 7.19 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.02 14.01c-.25-.73-.39-1.51-.39-2.31s.14-1.58.39-2.31V6.25H1.01C.37 7.53 0 8.97 0 10.5s.37 2.97 1.01 4.25l4.01-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.19 0 3.02 2.86 1.01 7.05l4.01 3.14C6 6.94 8.75 4.75 12 4.75Z"
      />
    </svg>
  );
}

function resolveBannerFromCode(code?: string | null): string | null {
  if (code === 'oauth_failed') return APP_COPY.auth.errors.oauthFailed;
  if (code === 'inactive') return APP_COPY.auth.errors.inactiveAccount;
  return null;
}

/**
 * Form Autentikasi Terpadu (Design.md A1: Tab Masuk | Daftar, Google OAuth, dan Lupa Kata Sandi).
 */
export function AuthForm({ initialMode, safeNext, initialErrorCode }: AuthFormProps) {
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);

  const [signInState, signInAction, signInPending] = useActionState(
    signInWithPasswordAction,
    INITIAL_STATE,
  );
  const [signUpState, signUpAction, signUpPending] = useActionState(
    signUpWithPasswordAction,
    INITIAL_STATE,
  );
  const [resetState, resetAction, resetPending] = useActionState(
    requestPasswordResetAction,
    INITIAL_STATE,
  );

  const urlBannerError = resolveBannerFromCode(initialErrorCode);
  const activeTitle =
    mode === 'reset'
      ? APP_COPY.auth.resetTitle
      : mode === 'signup'
        ? APP_COPY.auth.titleSignUp
        : APP_COPY.auth.titleSignIn;
  const activeSubtitle =
    mode === 'reset'
      ? APP_COPY.auth.resetSubtitle
      : mode === 'signup'
        ? APP_COPY.auth.subtitleSignUp
        : APP_COPY.auth.subtitleSignIn;

  async function handleGoogleLogin() {
    setGoogleError(null);
    setGoogleLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const callbackUrl = new URL('/auth/callback', window.location.origin);
      if (safeNext) {
        callbackUrl.searchParams.set('next', safeNext);
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: callbackUrl.toString(),
        },
      });

      if (error) {
        setGoogleError(APP_COPY.auth.errors.oauthFailed);
        setGoogleLoading(false);
      }
    } catch {
      setGoogleError(APP_COPY.auth.errors.oauthFailed);
      setGoogleLoading(false);
    }
  }

  const nextQuerySuffix = safeNext ? `?next=${encodeURIComponent(safeNext)}` : '';

  return (
    <div className="w-full max-w-[440px] rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-6 sm:p-8">
      {mode !== 'reset' && (
        <div
          role="tablist"
          aria-label="Pilih cara masuk atau daftar"
          className="mb-6 grid grid-cols-2 gap-1.5 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signin'}
            onClick={() => setMode('signin')}
            className={[
              'min-h-[44px] rounded-[10px] px-3 text-base font-semibold transition-colors duration-120',
              mode === 'signin'
                ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]',
            ].join(' ')}
          >
            {APP_COPY.auth.tabSignIn}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            onClick={() => setMode('signup')}
            className={[
              'min-h-[44px] rounded-[10px] px-3 text-base font-semibold transition-colors duration-120',
              mode === 'signup'
                ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]',
            ].join(' ')}
          >
            {APP_COPY.auth.tabSignUp}
          </button>
        </div>
      )}

      <div className="space-y-1.5">
        <h1 className="font-display text-[26px] leading-[1.15] font-bold text-[var(--ink)]">
          {activeTitle}
        </h1>
        <p className="text-sm leading-[1.45] text-[var(--ink-muted)]">{activeSubtitle}</p>
      </div>

      {urlBannerError && (
        <div className="mt-4">
          <StatusBanner tone="bad">{urlBannerError}</StatusBanner>
        </div>
      )}

      {googleError && (
        <div className="mt-4">
          <StatusBanner tone="bad">{googleError}</StatusBanner>
        </div>
      )}

      {mode !== 'reset' && (
        <>
          <div className="mt-6">
            <Button
              type="button"
              variant="secondary"
              fullWidth
              loading={googleLoading}
              onClick={handleGoogleLogin}
              className="min-h-[48px]"
            >
              <GoogleMark />
              <span>{APP_COPY.auth.googleButton}</span>
            </Button>
          </div>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-[var(--line)]" />
            <span className="text-sm text-[var(--ink-muted)]">{APP_COPY.auth.orEmail}</span>
            <div className="h-px flex-1 bg-[var(--line)]" />
          </div>
        </>
      )}

      {mode === 'signin' && (
        <form action={signInAction} className="space-y-4" noValidate>
          <input type="hidden" name="next" value={safeNext ?? ''} />

          {signInState.message && (
            <StatusBanner tone={signInState.ok ? 'ok' : 'bad'}>{signInState.message}</StatusBanner>
          )}

          <TextField
            id="signin-email"
            name="email"
            type="email"
            label={APP_COPY.auth.emailLabel}
            autoComplete="email"
            required
            error={signInState.fieldErrors?.email}
            placeholder="nama@contoh.sch.id"
          />

          <TextField
            id="signin-password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            label={APP_COPY.auth.passwordLabel}
            autoComplete="current-password"
            required
            error={signInState.fieldErrors?.password}
            trailingAction={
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
            }
          />

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setMode('reset')}
              className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[var(--forest)] underline-offset-4 hover:underline"
            >
              {APP_COPY.auth.forgotPassword}
            </button>
            <Link
              href={`/daftar${nextQuerySuffix}`}
              className="inline-flex min-h-[44px] items-center text-sm text-[var(--ink-muted)] underline-offset-4 hover:underline"
            >
              Belum punya akun?
            </Link>
          </div>

          <Button type="submit" variant="primary" fullWidth loading={signInPending}>
            {APP_COPY.auth.submitSignIn}
          </Button>
        </form>
      )}

      {mode === 'signup' && (
        <form action={signUpAction} className="space-y-4" noValidate>
          <input type="hidden" name="next" value={safeNext ?? ''} />

          {signUpState.message && (
            <StatusBanner tone={signUpState.ok ? 'info' : 'bad'}>
              {signUpState.message}
            </StatusBanner>
          )}

          <TextField
            id="signup-fullname"
            name="fullName"
            type="text"
            label={APP_COPY.auth.fullNameLabel}
            helperText={APP_COPY.auth.fullNameHelp}
            autoComplete="name"
            required
            error={signUpState.fieldErrors?.fullName}
            placeholder="Rina Anjani"
          />

          <TextField
            id="signup-email"
            name="email"
            type="email"
            label={APP_COPY.auth.emailLabel}
            autoComplete="email"
            required
            error={signUpState.fieldErrors?.email}
            placeholder="nama@contoh.sch.id"
          />

          <TextField
            id="signup-password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            label={APP_COPY.auth.passwordLabel}
            helperText={APP_COPY.auth.passwordHelpSignUp}
            autoComplete="new-password"
            required
            error={signUpState.fieldErrors?.password}
            trailingAction={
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
            }
          />

          <Button type="submit" variant="primary" fullWidth loading={signUpPending}>
            {APP_COPY.auth.submitSignUp}
          </Button>
        </form>
      )}

      {mode === 'reset' && (
        <form action={resetAction} className="mt-6 space-y-4" noValidate>
          {resetState.message && (
            <StatusBanner tone={resetState.ok ? 'ok' : 'bad'}>{resetState.message}</StatusBanner>
          )}

          <TextField
            id="reset-email"
            name="email"
            type="email"
            label={APP_COPY.auth.emailLabel}
            autoComplete="email"
            required
            error={resetState.fieldErrors?.email}
            placeholder="nama@contoh.sch.id"
          />

          <Button type="submit" variant="primary" fullWidth loading={resetPending}>
            {APP_COPY.auth.resetSubmit}
          </Button>

          <Button type="button" variant="tertiary" fullWidth onClick={() => setMode('signin')}>
            {APP_COPY.auth.resetBack}
          </Button>
        </form>
      )}

      {mode !== 'reset' && (
        <aside
          aria-label={APP_COPY.auth.teacherRegistrationTitle}
          className="mt-6 space-y-1.5 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-3.5 text-sm leading-[1.5] text-[var(--ink-muted)]"
        >
          <p className="font-semibold text-[var(--ink)]">
            {APP_COPY.auth.teacherRegistrationTitle}
          </p>
          <p>{APP_COPY.auth.teacherRegistrationNotice}</p>
          <div className="pt-0.5">
            <Link
              href="/kebijakan-privasi"
              className="inline-flex min-h-[44px] items-center font-semibold text-[var(--forest)] underline-offset-4 hover:underline"
            >
              {APP_COPY.auth.privacyLinkLabel}
            </Link>
          </div>
        </aside>
      )}
    </div>
  );
}
