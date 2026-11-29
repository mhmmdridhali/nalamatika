import { NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { getSupabasePublicConfig } from '@/lib/supabase/env';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

/**
 * Endpoint pemeriksaan kesehatan & keep-alive Supabase (PRD.md bagian 14).
 * Mulai M1 melakukan SELECT ringan ke tabel `heartbeat` bila env server tersedia.
 */
export async function GET() {
  const config = getSupabasePublicConfig();
  const hasServiceRoleKey = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
  const timestamp = new Date().toISOString();

  if (!config || !hasServiceRoleKey) {
    return NextResponse.json(
      {
        ok: true,
        service: 'nalamatika',
        status: 'ok',
        database: config ? 'configured' : 'unconfigured',
        heartbeatAt: null,
        timestamp,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const adminClient = createSupabaseAdminClient();
    const { data, error } = await adminClient
      .from('heartbeat')
      .select('id, beat_at')
      .eq('id', 1)
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json(
        {
          ok: false,
          service: 'nalamatika',
          status: 'degraded',
          database: 'error',
          heartbeatAt: null,
          timestamp,
        },
        { status: 503, headers: NO_STORE_HEADERS },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        service: 'nalamatika',
        status: 'ok',
        database: 'connected',
        heartbeatAt: data.beat_at,
        timestamp,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch {
    return NextResponse.json(
      {
        ok: false,
        service: 'nalamatika',
        status: 'degraded',
        database: 'error',
        heartbeatAt: null,
        timestamp,
      },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }
}
