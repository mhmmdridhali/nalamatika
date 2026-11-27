import { NextResponse } from 'next/server';
import { getSupabasePublicConfig } from '@/lib/supabase/env';

export const dynamic = 'force-dynamic';

/**
 * Endpoint pemeriksaan kesehatan & keep-alive Supabase (PRD.md bagian 14).
 * Mulai M1 akan melakukan SELECT ringan ke tabel `heartbeat`.
 */
export async function GET() {
  const config = getSupabasePublicConfig();

  return NextResponse.json(
    {
      ok: true,
      service: 'nalamatika',
      status: 'ok',
      database: config ? 'configured' : 'unconfigured',
      timestamp: new Date().toISOString(),
    },
    { status: 200 },
  );
}
