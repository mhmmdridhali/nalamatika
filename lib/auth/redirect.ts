import type { Database } from '@/lib/supabase/database.types';

export type UserRole = Database['public']['Enums']['user_role'];

const DEFAULT_ROUTE_BY_ROLE: Record<UserRole, string> = {
  pending: '/gabung',
  student: '/belajar',
  teacher: '/guru',
  superadmin: '/admin/guru',
};

const PUBLIC_PATHS = ['/', '/unit', '/kebijakan-privasi'];

function matchesPrefix(pathname: string, prefix: string): boolean {
  if (prefix === '/') {
    return pathname === '/';
  }
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/**
 * Memvalidasi parameter `next` agar hanya menerima path internal aplikasi (FR-AUTH-3).
 * Menolak URL eksternal, protocol-relative (`//`), backslash, karakter kontrol, dan loop callback/auth.
 */
export function sanitizeNextPath(rawNext: string | null | undefined): string | null {
  if (!rawNext) return null;
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith('/')) return null;
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return null;
  if (trimmed.includes('\\') || /[\x00-\x1f\x7f]/.test(trimmed)) return null;

  try {
    const parsed = new URL(trimmed, 'https://nalamatika.local');
    if (parsed.origin !== 'https://nalamatika.local') return null;
    if (!parsed.pathname.startsWith('/') || parsed.pathname.startsWith('//')) return null;

    if (
      matchesPrefix(parsed.pathname, '/auth/callback') ||
      matchesPrefix(parsed.pathname, '/masuk') ||
      matchesPrefix(parsed.pathname, '/daftar')
    ) {
      return null;
    }

    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

export function getDefaultRouteForRole(role: UserRole): string {
  return DEFAULT_ROUTE_BY_ROLE[role];
}

export function canRoleAccessPath(role: UserRole, pathWithQuery: string): boolean {
  const pathname = pathWithQuery.split(/[?#]/, 1)[0] ?? '/';

  if (PUBLIC_PATHS.some((prefix) => matchesPrefix(pathname, prefix))) {
    return true;
  }

  if (matchesPrefix(pathname, '/profil')) {
    return true;
  }

  switch (role) {
    case 'pending':
      return matchesPrefix(pathname, '/gabung');
    case 'student':
      return matchesPrefix(pathname, '/belajar') || matchesPrefix(pathname, '/kemajuan');
    case 'teacher':
      return matchesPrefix(pathname, '/guru');
    case 'superadmin':
      return matchesPrefix(pathname, '/admin') || matchesPrefix(pathname, '/guru');
  }
}

export function resolvePostAuthRedirect(
  role: UserRole,
  rawNext: string | null | undefined,
): string {
  const safeNext = sanitizeNextPath(rawNext);

  if (role === 'pending') {
    if (
      safeNext &&
      (matchesPrefix(safeNext.split(/[?#]/, 1)[0] ?? '', '/belajar') ||
        matchesPrefix(safeNext.split(/[?#]/, 1)[0] ?? '', '/kemajuan'))
    ) {
      return `/gabung?next=${encodeURIComponent(safeNext)}`;
    }
    return '/gabung';
  }

  if (safeNext && canRoleAccessPath(role, safeNext)) {
    return safeNext;
  }

  return getDefaultRouteForRole(role);
}
