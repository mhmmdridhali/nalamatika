import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/auth/auth-form';
import { resolvePostAuthRedirect, sanitizeNextPath } from '@/lib/auth/redirect';
import { APP_COPY } from '@/lib/config/copy';
import { getCurrentUserContext } from '@/lib/server/auth';
import { getSupabasePublicConfig } from '@/lib/supabase/env';

interface DaftarPageProps {
  searchParams: Promise<{ next?: string; error?: string }>;
}

export default async function DaftarPage({ searchParams }: DaftarPageProps) {
  const params = await searchParams;
  const safeNext = sanitizeNextPath(params.next);

  if (getSupabasePublicConfig()) {
    const user = await getCurrentUserContext().catch(() => null);
    if (user && user.isActive) {
      redirect(resolvePostAuthRedirect(user.role, safeNext));
    }
  }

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
      </header>

      <main
        id="konten-utama"
        className="mx-auto flex w-full max-w-[1080px] flex-1 items-center justify-center px-4 pb-12 sm:px-6"
      >
        <AuthForm initialMode="signup" safeNext={safeNext} initialErrorCode={params.error} />
      </main>
    </div>
  );
}
