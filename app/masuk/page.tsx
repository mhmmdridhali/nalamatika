import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/auth/auth-form';
import { AuthHeader } from '@/components/auth/auth-header';
import { resolvePostAuthRedirect, sanitizeNextPath } from '@/lib/auth/redirect';
import { getCurrentUserContext } from '@/lib/server/auth';
import { getSupabasePublicConfig } from '@/lib/supabase/env';
import { parseThemePreference, THEME_COOKIE_NAME } from '@/lib/theme/preference';

interface AuthPageProps {
  searchParams: Promise<{ next?: string; error?: string; mode?: string }>;
}

export default async function MasukPage({ searchParams }: AuthPageProps) {
  const [params, cookieStore] = await Promise.all([searchParams, cookies()]);
  const safeNext = sanitizeNextPath(params.next);
  const initialTheme = parseThemePreference(cookieStore.get(THEME_COOKIE_NAME)?.value);

  if (getSupabasePublicConfig()) {
    const user = await getCurrentUserContext().catch(() => null);
    if (user && user.isActive) {
      redirect(resolvePostAuthRedirect(user.role, safeNext));
    }
  }

  const initialMode = params.mode === 'daftar' || params.mode === 'signup' ? 'signup' : 'signin';

  return (
    <div className="bg-graph-paper flex min-h-dvh flex-col text-[var(--ink)]">
      <AuthHeader initialTheme={initialTheme} />

      <main
        id="konten-utama"
        className="mx-auto flex w-full max-w-[1152px] flex-1 items-center justify-center px-4 py-5 sm:px-6 lg:py-6"
      >
        <AuthForm initialMode={initialMode} safeNext={safeNext} initialErrorCode={params.error} />
      </main>
    </div>
  );
}
