import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { getSupabasePublicConfig } from '@/lib/supabase/env';

/**
 * Next.js 16 Proxy (berjalan pada runtime Node.js default, tanpa Edge runtime).
 * Menyegarkan sesi cookie Supabase SSR pada permintaan halaman bila konfigurasi tersedia.
 */
export async function proxy(request: NextRequest) {
  const supabaseConfig = getSupabasePublicConfig();
  if (!supabaseConfig) {
    return NextResponse.next({ request });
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

  // Panggil getClaims/getUser agar token sesi yang kedaluwarsa disegarkan secara aman di server.
  await supabase.auth.getUser();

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
