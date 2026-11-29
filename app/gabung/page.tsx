import Link from 'next/link';
import { LogOut } from 'lucide-react';
import { JoinCodeForm } from '@/components/invite/join-code-form';
import { signOutAction } from '@/lib/actions/auth';
import { sanitizeNextPath } from '@/lib/auth/redirect';
import { APP_COPY } from '@/lib/config/copy';
import { requireRole } from '@/lib/server/auth';

interface GabungPageProps {
  searchParams: Promise<{ next?: string }>;
}

export default async function GabungPage({ searchParams }: GabungPageProps) {
  const profile = await requireRole(['pending'], '/gabung');
  const params = await searchParams;
  const safeNext = sanitizeNextPath(params.next);
  const continueTarget =
    safeNext && (safeNext.startsWith('/belajar') || safeNext.startsWith('/kemajuan'))
      ? safeNext
      : '/belajar';

  return (
    <div className="bg-graph-paper flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-[1080px] items-center justify-between px-4 py-4 sm:px-6">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2.5 rounded-[12px] px-1 text-[var(--ink)]"
        >
          <svg
            width="28"
            height="24"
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
          <span className="font-display text-xl font-bold tracking-tight">
            {APP_COPY.brandName}
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <span className="hidden text-sm text-[var(--ink-muted)] sm:inline">{profile.email}</span>
          <form action={signOutAction}>
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
            >
              <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>{APP_COPY.nav.logout}</span>
            </button>
          </form>
        </div>
      </header>

      <main
        id="konten-utama"
        className="mx-auto flex w-full max-w-[1080px] flex-1 items-center justify-center px-4 pb-12 sm:px-6"
      >
        <div className="w-full max-w-[440px] rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-6 sm:p-8">
          <JoinCodeForm continueTarget={continueTarget} />
        </div>
      </main>
    </div>
  );
}
