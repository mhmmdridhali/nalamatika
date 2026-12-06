'use client';

import { m } from 'framer-motion';
import { Eye, EyeOff, Info } from 'lucide-react';
import Link from 'next/link';
import { useActionState, useEffect, useState } from 'react';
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

const JOIN_STEPS = [
  {
    num: '01',
    title: 'Masuk atau buat akun',
    body: 'Pakai nama asli agar mudah dikenali gurumu.',
  },
  {
    num: '02',
    title: 'Masukkan kode guru (8 huruf)',
    body: 'Seluruh bab belajar dan kuis kelasmu langsung terbuka.',
  },
  {
    num: '03',
    title: 'Latihan Level 1 sampai 4',
    body: 'Cek pembahasan soal dan pantau hasilmu bersama guru.',
  },
] as const;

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
 * Form Autentikasi Terpadu:
 * - Mode Masuk/Daftar: Split 2-kolom desktop muat 1 layar penuh; mobile menampilkan info akun siswa di atas form.
 * - Mode Lupa Kata Sandi: Terpusat 1-kolom fokus seperti halaman /gabung dan /atur-ulang-sandi.
 */
export function AuthForm({ initialMode, safeNext, initialErrorCode }: AuthFormProps) {
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>(initialMode);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);

  useEffect(() => {
    function handlePageShow() {
      setGoogleLoading(false);
    }
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);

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

  function switchMode(nextMode: 'signin' | 'signup' | 'reset') {
    setMode(nextMode);
    setGoogleError(null);
    if (typeof window !== 'undefined' && nextMode !== 'reset') {
      const url = new URL(window.location.href);
      if (nextMode === 'signup') {
        url.searchParams.set('mode', 'daftar');
      } else {
        url.searchParams.delete('mode');
      }
      window.history.replaceState(null, '', url.pathname + url.search);
    }
  }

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

  const isReset = mode === 'reset';

  const formCard = (
    <div
      className={[
        'w-full rounded-[24px] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-md)] sm:p-6',
        isReset ? 'max-w-[460px]' : 'max-w-[480px] lg:max-w-none',
      ].join(' ')}
    >
      {/* Sliding-pill tab Masuk | Daftar */}
      {!isReset && (
        <div
          role="tablist"
          aria-label="Pilih cara masuk atau daftar"
          className="mb-4 grid grid-cols-2 gap-1 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-1"
        >
          {(
            [
              { id: 'signin', label: APP_COPY.auth.tabSignIn },
              { id: 'signup', label: APP_COPY.auth.tabSignUp },
            ] as const
          ).map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => switchMode(tab.id)}
                className={[
                  'relative min-h-[44px] rounded-[10px] px-3 text-sm font-bold transition-colors sm:text-base',
                  active ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]',
                ].join(' ')}
              >
                {active && (
                  <m.span
                    layoutId="auth-mode-pill"
                    transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                    className="absolute inset-0 rounded-[10px] border border-[var(--line)] bg-[var(--surface)] shadow-[var(--shadow-sm)]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="space-y-1">
        <h1 className="font-display text-[24px] leading-[1.15] font-bold text-[var(--ink)]">
          {activeTitle}
        </h1>
        <p className="text-sm leading-[1.45] text-[var(--ink-muted)]">{activeSubtitle}</p>
      </div>

      {urlBannerError && (
        <div className="mt-3">
          <StatusBanner tone="bad">{urlBannerError}</StatusBanner>
        </div>
      )}

      {googleError && (
        <div className="mt-3">
          <StatusBanner tone="bad">{googleError}</StatusBanner>
        </div>
      )}

      {!isReset && (
        <>
          <div className="mt-4">
            <Button
              type="button"
              variant="secondary"
              fullWidth
              loading={googleLoading}
              onClick={handleGoogleLogin}
              className="min-h-[44px]"
            >
              <GoogleMark />
              <span>{APP_COPY.auth.googleButton}</span>
            </Button>
          </div>

          <div className="my-3.5 flex items-center gap-3">
            <div className="h-px flex-1 bg-[var(--line)]" />
            <span className="text-xs font-medium text-[var(--ink-muted)]">
              {APP_COPY.auth.orEmail}
            </span>
            <div className="h-px flex-1 bg-[var(--line)]" />
          </div>
        </>
      )}

      <div className="min-h-[340px]">
        {mode === 'signin' && (
          <form
            key="signin-form"
            action={signInAction}
            className="animate-nala-reveal space-y-3"
            noValidate
          >
            <input type="hidden" name="next" value={safeNext ?? ''} />

            {signInState.message && (
              <StatusBanner tone={signInState.ok ? 'ok' : 'bad'}>
                {signInState.message}
              </StatusBanner>
            )}

            <TextField
              id="signin-email"
              name="email"
              type="email"
              label={APP_COPY.auth.emailLabel}
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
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
                  aria-label={
                    showPassword ? APP_COPY.auth.hidePassword : APP_COPY.auth.showPassword
                  }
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
                onClick={() => switchMode('reset')}
                className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[var(--forest)] underline-offset-4 hover:underline"
              >
                {APP_COPY.auth.forgotPassword}
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className="inline-flex min-h-[44px] items-center text-sm font-medium text-[var(--ink-muted)] underline-offset-4 hover:text-[var(--ink)] hover:underline"
              >
                Belum punya akun?
              </button>
            </div>

            <Button type="submit" variant="primary" fullWidth loading={signInPending}>
              {APP_COPY.auth.submitSignIn}
            </Button>
          </form>
        )}

        {mode === 'signup' && (
          <form
            key="signup-form"
            action={signUpAction}
            className="animate-nala-reveal space-y-3"
            noValidate
          >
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
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              error={signUpState.fieldErrors?.fullName}
              placeholder="Nama lengkap (sesuai absen guru)"
            />

            <TextField
              id="signup-email"
              name="email"
              type="email"
              label={APP_COPY.auth.emailLabel}
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              error={signUpState.fieldErrors?.email}
              placeholder="nama@contoh.sch.id"
            />

            <TextField
              id="signup-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              label={APP_COPY.auth.passwordLabel}
              autoComplete="new-password"
              required
              error={signUpState.fieldErrors?.password}
              placeholder="Minimal 8 karakter"
              trailingAction={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? APP_COPY.auth.hidePassword : APP_COPY.auth.showPassword
                  }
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
          <form
            key="reset-form"
            action={resetAction}
            className="animate-nala-reveal mt-5 space-y-4"
            noValidate
          >
            {resetState.message && (
              <StatusBanner tone={resetState.ok ? 'ok' : 'bad'}>{resetState.message}</StatusBanner>
            )}

            <TextField
              id="reset-email"
              name="email"
              type="email"
              label={APP_COPY.auth.emailLabel}
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              error={resetState.fieldErrors?.email}
              placeholder="nama@contoh.sch.id"
            />

            <Button type="submit" variant="primary" fullWidth loading={resetPending}>
              {APP_COPY.auth.resetSubmit}
            </Button>

            <Button type="button" variant="tertiary" fullWidth onClick={() => switchMode('signin')}>
              {APP_COPY.auth.resetBack}
            </Button>
          </form>
        )}
      </div>
    </div>
  );

  // Mode Lupa Kata Sandi tampil terpusat 1-kolom persis seperti /gabung & /atur-ulang-sandi
  if (isReset) {
    return <div className="flex w-full justify-center">{formCard}</div>;
  }

  return (
    <div className="w-full space-y-4">
      {/* Mobile (< 1024px): Peringatan khusus akun siswa diletakkan di ATAS form agar langsung terbaca */}
      <aside
        aria-label={APP_COPY.auth.teacherRegistrationTitle}
        className="flex items-start gap-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-xs leading-relaxed text-[var(--ink-muted)] shadow-[var(--shadow-sm)] lg:hidden"
      >
        <Info
          size={17}
          strokeWidth={2}
          aria-hidden="true"
          className="mt-0.5 shrink-0 text-[var(--forest)]"
        />
        <div className="space-y-1">
          <p className="font-bold text-[var(--ink)]">{APP_COPY.auth.teacherRegistrationTitle}</p>
          <p>{APP_COPY.auth.teacherRegistrationNotice}</p>
          <Link
            href="/kebijakan-privasi"
            className="inline-flex min-h-[44px] items-center font-semibold text-[var(--forest)] underline-offset-4 hover:underline"
          >
            {APP_COPY.auth.privacyLinkLabel}
          </Link>
        </div>
      </aside>

      <div className="grid w-full grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
        {/* Panel Kiri Desktop: 50/50 simetris, sejajar navbar, tanpa ruang kosong di tengah */}
        <aside className="hidden flex-col gap-5 rounded-[24px] border border-[var(--line)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)] sm:p-7 lg:flex">
          <div className="space-y-1.5">
            <span className="inline-flex items-center rounded-full border border-[var(--forest-soft)] bg-[var(--forest-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--forest)] uppercase">
              Ruang Belajar SMA
            </span>
            <h2 className="font-display text-[28px] leading-[1.1] font-extrabold tracking-tight">
              <span className="text-[var(--ink)]">Nala</span>
              <span className="text-[var(--forest)]">Matika</span>
            </h2>
            <p className="text-sm font-semibold text-[var(--ink)]">{APP_COPY.tagline}</p>
            <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
              Satu akun untuk belajar matematika per bab, mengerjakan latihan bertahap, dan memantau
              kemajuan bersama guru.
            </p>
          </div>

          <ol className="my-auto divide-y divide-[var(--line)] border-t border-b border-[var(--line)]">
            {JOIN_STEPS.map((step) => (
              <li key={step.num} className="flex items-start gap-3 py-3.5">
                <span className="tabular-nums font-display mt-0.5 text-xs font-extrabold text-[var(--forest)]">
                  {step.num}
                </span>
                <div>
                  <p className="text-sm font-bold leading-snug text-[var(--ink)]">{step.title}</p>
                  <p className="text-xs leading-snug text-[var(--ink-muted)]">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="space-y-1 rounded-[16px] border border-[var(--line)] bg-[var(--paper)] px-4 py-3.5 text-xs leading-relaxed text-[var(--ink-muted)]">
            <p className="text-sm font-bold text-[var(--ink)]">
              {APP_COPY.auth.teacherRegistrationTitle}
            </p>
            <p>{APP_COPY.auth.teacherRegistrationNotice}</p>
            <Link
              href="/kebijakan-privasi"
              className="inline-flex min-h-[44px] items-center font-semibold text-[var(--forest)] underline-offset-4 hover:underline"
            >
              {APP_COPY.auth.privacyLinkLabel}
            </Link>
          </div>
        </aside>

        {/* Panel Kanan: Form Masuk / Daftar */}
        <div className="flex items-stretch justify-center">{formCard}</div>
      </div>
    </div>
  );
}
