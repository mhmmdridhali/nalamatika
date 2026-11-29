import { cookies } from 'next/headers';
import { PublicNavbarClient } from '@/components/public/public-navbar-client';
import { getDefaultRouteForRole } from '@/lib/auth/redirect';
import { APP_COPY } from '@/lib/config/copy';
import { getCurrentUserContext } from '@/lib/server/auth';
import { getSupabasePublicConfig } from '@/lib/supabase/env';
import { parseThemePreference, THEME_COOKIE_NAME } from '@/lib/theme/preference';

export async function PublicHeader() {
  const [cookieStore, user] = await Promise.all([
    cookies(),
    getSupabasePublicConfig() ? getCurrentUserContext().catch(() => null) : Promise.resolve(null),
  ]);

  const initialTheme = parseThemePreference(cookieStore.get(THEME_COOKIE_NAME)?.value);
  const workspaceHref = user && user.isActive ? getDefaultRouteForRole(user.role) : '/masuk';
  const workspaceLabel = user && user.isActive ? APP_COPY.nav.goToWorkspace : APP_COPY.nav.login;

  return (
    <PublicNavbarClient
      initialTheme={initialTheme}
      workspaceHref={workspaceHref}
      workspaceLabel={workspaceLabel}
    />
  );
}
