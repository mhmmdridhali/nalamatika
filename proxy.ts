import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { getSupabasePublicConfig } from '@/lib/supabase/env';

const PROTECTED_PREFIXES = ['/gabung', '/belajar', '/kemajuan', '/profil', '/guru', '/admin'];

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function buildLoginRedirect(request: NextRequest): NextResponse {
  const loginUrl = new URL('/masuk', request.url);
  const nextPath = `${request.nextUrl.pathname}${request.nextUrl.search}`;
  loginUrl.searchParams.set('next', nextPath);
  return NextResponse.redirect(loginUrl);
}

/**
 * Next.js 16 Proxy (berjalan pada runtime Node.js default, tanpa Edge runtime).
 * Memverifikasi klaim JWT secara lokal (getClaims) tanpa round-trip jaringan tambahan
 * ketika token masih berlaku, dan mengarahkan tamu dari rute terproteksi ke /masuk.
 */
export async function proxy(request: NextRequest) {
  const isProtected = isProtectedPath(request.nextUrl.pathname);
  const supabaseConfig = getSupabasePublicConfig();
  if (!supabaseConfig) {
    return NextResponse.next({ request });
  }

  const hasAuthCookie = request.cookies.getAll().some((cookie) => cookie.name.startsWith('sb-'));
  if (!hasAuthCookie) {
    return isProtected ? buildLoginRedirect(request) : NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseConfig.url, supabaseConfig.key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  let userId: string | null = null;
  try {
    const { data, error } = await supabase.auth.getClaims();
    if (!error && typeof data?.claims?.sub === 'string') {
      userId = data.claims.sub;
    }
  } catch {
    userId = null;
  }

  if (!userId && isProtected) {
    const redirectResponse = buildLoginRedirect(request);
    response.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie);
    });
    return redirectResponse;
  }

  return response;
}

export const config = {
  matcher: [
    {
      source:
        '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff2)$).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
