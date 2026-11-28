import Link from 'next/link';
import { getDefaultRouteForRole } from '@/lib/auth/redirect';
import { APP_COPY } from '@/lib/config/copy';
import { getCurrentUserContext } from '@/lib/server/auth';
import { getSupabasePublicConfig } from '@/lib/supabase/env';

export async function PublicHeader() {
  const user = getSupabasePublicConfig() ? await getCurrentUserContext().catch(() => null) : null;
  const workspaceHref = user && user.isActive ? getDefaultRouteForRole(user.role) : '/masuk';
  const workspaceLabel = user && user.isActive ? APP_COPY.nav.goToWorkspace : APP_COPY.nav.login;

  return (
    <header className="border-b border-[var(--line)] bg-[var(--surface)]/90 backdrop-blur-sm">
      <div className="mx-auto flex min-h-[68px] w-full max-w-[1080px] items-center justify-between gap-2 px-4 py-2 sm:px-6">
        <Link
          href="/"
          className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[12px] px-1 text-[var(--ink)]"
        >
          <svg
            width="26"
            height="22"
            viewBox="0 0 28 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <path
              d="M3 19C7 19 9 6 16 6C20 6 22 9 24 9"
              stroke="var(--forest)"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle cx="24" cy="9" r="3.5" fill="var(--berry)" />
          </svg>
          <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap sm:text-xl">
            {APP_COPY.brandName}
          </span>
        </Link>

        <nav aria-label="Navigasi publik" className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          <Link
            href="/unit"
            className="inline-flex min-h-[44px] items-center rounded-[12px] px-2.5 text-sm font-semibold whitespace-nowrap text-[var(--ink-muted)] transition-colors duration-120 hover:bg-[var(--paper)] hover:text-[var(--ink)] sm:px-3"
          >
            Katalog unit
          </Link>

          <Link
            href={workspaceHref}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2 text-sm font-semibold whitespace-nowrap text-[var(--ink)] transition-colors duration-120 hover:bg-[var(--forest-soft)] sm:px-4"
          >
            {workspaceLabel}
          </Link>
        </nav>
      </div>
    </header>
  );
}
