import Link from 'next/link';
import { ResetPasswordForm } from '@/components/auth/reset-password-form';
import { getDefaultRouteForRole } from '@/lib/auth/redirect';
import { APP_COPY } from '@/lib/config/copy';
import { requireAuthenticatedProfile } from '@/lib/server/auth';

export default async function AturUlangSandiPage() {
  const profile = await requireAuthenticatedProfile('/atur-ulang-sandi');
  const redirectTarget = getDefaultRouteForRole(profile.role);

  return (
    <div className="bg-graph-paper flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-[1080px] items-center justify-between px-4 py-4 sm:px-6">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2.5 rounded-[12px] px-1 text-[var(--ink)]"
        >
          <span className="font-display text-xl font-bold tracking-tight">
            {APP_COPY.brandName}
          </span>
        </Link>
      </header>

      <main
        id="konten-utama"
        className="mx-auto flex w-full max-w-[1080px] flex-1 items-center justify-center px-4 pb-12 sm:px-6"
      >
        <div className="w-full max-w-[440px] rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-6 sm:p-8">
          <h1 className="font-display text-[26px] leading-[1.15] font-bold text-[var(--ink)]">
            {APP_COPY.auth.newPasswordTitle}
          </h1>
          <p className="mt-1.5 mb-6 text-sm text-[var(--ink-muted)]">
            Atur kata sandi baru untuk akun {profile.email}.
          </p>
          <ResetPasswordForm redirectTarget={redirectTarget} />
        </div>
      </main>
    </div>
  );
}
