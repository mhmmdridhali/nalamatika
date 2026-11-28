import { NextResponse, type NextRequest } from 'next/server';
import { resolvePostAuthRedirect } from '@/lib/auth/redirect';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const VALID_HOST_REGEX = /^[a-zA-Z0-9.-]+(:\d+)?$/;

function resolveSafeOrigin(request: NextRequest): string {
  const isDev = process.env.NODE_ENV === 'development';
  const forwardedHost = request.headers.get('x-forwarded-host')?.trim();

  if (!isDev && forwardedHost && VALID_HOST_REGEX.test(forwardedHost)) {
    return `https://${forwardedHost}`;
  }

  return request.nextUrl.origin;
}

/**
 * Route Handler pertukaran kode PKCE Supabase Auth (FR-AUTH-1, FR-AUTH-3).
 * Memvalidasi parameter `next` agar hanya menerima path internal.
 */
export async function GET(request: NextRequest) {
  const origin = resolveSafeOrigin(request);
  const { searchParams } = request.nextUrl;
  const code = searchParams.get('code');
  const rawNext = searchParams.get('next');

  if (!code) {
    return NextResponse.redirect(`${origin}/masuk?error=oauth_failed`);
  }

  const supabase = await createSupabaseServerClient();
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError) {
    return NextResponse.redirect(`${origin}/masuk?error=oauth_failed`);
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.redirect(`${origin}/masuk?error=oauth_failed`);
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role, is_active')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError || !profile) {
    return NextResponse.redirect(`${origin}/masuk?error=oauth_failed`);
  }

  if (!profile.is_active) {
    await supabase.auth.signOut();
    return NextResponse.redirect(`${origin}/masuk?error=inactive`);
  }

  const targetPath = resolvePostAuthRedirect(profile.role, rawNext);
  return NextResponse.redirect(`${origin}${targetPath}`);
}
