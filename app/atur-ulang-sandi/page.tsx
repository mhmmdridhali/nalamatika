import { cookies } from 'next/headers';
import { AuthHeader } from '@/components/auth/auth-header';
import { ResetPasswordForm } from '@/components/auth/reset-password-form';
import { getDefaultRouteForRole } from '@/lib/auth/redirect';
import { APP_COPY } from '@/lib/config/copy';
import { requireAuthenticatedProfile } from '@/lib/server/auth';
import { parseThemePreference, THEME_COOKIE_NAME } from '@/lib/theme/preference';

export default async function AturUlangSandiPage() {
  const [profile, cookieStore] = await Promise.all([
    requireAuthenticatedProfile('/atur-ulang-sandi'),
    cookies(),
  ]);

  const initialTheme = parseThemePreference(cookieStore.get(THEME_COOKIE_NAME)?.value);
  const redirectTarget = getDefaultRouteForRole(profile.role);

  return (
    <div className="bg-graph-paper flex min-h-dvh flex-col text-[var(--ink)]">
      <AuthHeader initialTheme={initialTheme} />

      <main
        id="konten-utama"
        className="mx-auto flex w-full max-w-[1152px] flex-1 items-center justify-center px-4 py-8 sm:px-6"
      >
        <div className="w-full max-w-[460px] rounded-[24px] border border-[var(--line)] bg-[var(--surface)] p-6 shadow-[var(--shadow-md)] sm:p-8">
          <h1 className="font-display text-[26px] leading-[1.15] font-bold text-[var(--ink)]">
            {APP_COPY.auth.newPasswordTitle}
          </h1>
          <p className="mt-1.5 mb-6 text-sm text-[var(--ink-muted)]">
            Atur kata sandi baru untuk akun{' '}
            <strong className="text-[var(--ink)]">{profile.email}</strong>.
          </p>
          <ResetPasswordForm redirectTarget={redirectTarget} />
        </div>
      </main>
    </div>
  );
}
