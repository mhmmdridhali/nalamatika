import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { getDefaultRouteForRole, type UserRole } from '@/lib/auth/redirect';
import { APP_COPY } from '@/lib/config/copy';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export interface AuthenticatedProfile {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  isActive: boolean;
}

/**
 * Mengambil profil terautentikasi dari klaim JWT terverifikasi (`getClaims`) + tabel `public.profiles`
 * (tidak pernah memakai `user_metadata`). Di-memo per-request via `React.cache()`.
 */
export const getCurrentUserContext = cache(async (): Promise<AuthenticatedProfile | null> => {
  const supabase = await createSupabaseServerClient();
  const { data: authData, error: authError } = await supabase.auth.getClaims();
  const userId =
    !authError && typeof authData?.claims?.sub === 'string' ? authData.claims.sub : null;

  if (!userId) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, email, full_name, role, is_active')
    .eq('id', userId)
    .maybeSingle();

  if (profileError || !profile) {
    return null;
  }

  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.full_name,
    role: profile.role,
    isActive: profile.is_active,
  };
});

export async function requireAuthenticatedProfile(
  currentPath?: string,
): Promise<AuthenticatedProfile> {
  const profile = await getCurrentUserContext();
  if (!profile) {
    const loginPath = currentPath ? `/masuk?next=${encodeURIComponent(currentPath)}` : '/masuk';
    redirect(loginPath);
  }

  if (!profile.isActive) {
    redirect('/masuk?error=inactive');
  }

  return profile;
}

export async function requireRole(
  allowedRoles: UserRole[],
  currentPath?: string,
): Promise<AuthenticatedProfile> {
  const profile = await requireAuthenticatedProfile(currentPath);

  if (!allowedRoles.includes(profile.role)) {
    redirect(getDefaultRouteForRole(profile.role));
  }

  return profile;
}

export type ActorCheckResult =
  { ok: true; profile: AuthenticatedProfile } | { ok: false; error: string };

/**
 * Verifikasi sesi dan peran untuk Server Actions tanpa melempar redirect.
 */
export async function getAuthenticatedActorOrError(
  allowedRoles?: UserRole[],
): Promise<ActorCheckResult> {
  const profile = await getCurrentUserContext();

  if (!profile) {
    return { ok: false, error: APP_COPY.errors.unauthenticated };
  }

  if (!profile.isActive) {
    return { ok: false, error: APP_COPY.errors.inactiveAccount };
  }

  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    return { ok: false, error: APP_COPY.errors.forbidden };
  }

  return { ok: true, profile };
}
