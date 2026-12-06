import { LogOut } from 'lucide-react';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { NalamatikaLogo } from '@/components/brand/nalamatika-logo';
import { JoinCodeForm } from '@/components/invite/join-code-form';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { signOutAction } from '@/lib/actions/auth';
import { sanitizeNextPath } from '@/lib/auth/redirect';
import { APP_COPY } from '@/lib/config/copy';
import { requireRole } from '@/lib/server/auth';
import { parseThemePreference, THEME_COOKIE_NAME } from '@/lib/theme/preference';

interface GabungPageProps {
  searchParams: Promise<{ next?: string }>;
}

export default async function GabungPage({ searchParams }: GabungPageProps) {
  const [profile, params, cookieStore] = await Promise.all([
    requireRole(['pending'], '/gabung'),
    searchParams,
    cookies(),
  ]);

  const initialTheme = parseThemePreference(cookieStore.get(THEME_COOKIE_NAME)?.value);
  const safeNext = sanitizeNextPath(params.next);
  const continueTarget =
    safeNext && (safeNext.startsWith('/belajar') || safeNext.startsWith('/kemajuan'))
      ? safeNext
      : '/belajar';

  return (
    <div className="bg-graph-paper flex min-h-dvh flex-col text-[var(--ink)]">
      <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--surface-glass)] backdrop-blur-md">
        <div className="mx-auto flex min-h-[60px] w-full max-w-[1152px] items-center justify-between gap-2 px-4 py-2 sm:px-6">
          <Link
            href="/"
            className="group inline-flex min-h-[44px] shrink-0 items-center rounded-[12px] px-1"
            aria-label="Beranda Nalamatika"
          >
            <span className="sm:hidden">
              <NalamatikaLogo size="sm" dualTone />
            </span>
            <span className="hidden sm:inline-flex">
              <NalamatikaLogo size="md" dualTone />
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <span className="hidden max-w-[200px] truncate text-sm text-[var(--ink-muted)] sm:inline">
              {profile.email}
            </span>
            <ThemeToggle initialTheme={initialTheme} />
            <form action={signOutAction}>
              <button
                type="submit"
                aria-label={APP_COPY.nav.logout}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)]"
              >
                <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
                <span className="hidden min-[380px]:inline">{APP_COPY.nav.logout}</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      <main
        id="konten-utama"
        className="mx-auto flex w-full max-w-[1152px] flex-1 items-center justify-center px-4 py-10 sm:px-6"
      >
        <div className="w-full max-w-[500px] rounded-[24px] border border-[var(--line)] bg-[var(--surface)] p-6 shadow-[var(--shadow-md)] sm:p-8">
          <JoinCodeForm continueTarget={continueTarget} />
        </div>
      </main>
    </div>
  );
}
