import 'server-only';

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { getMediaAssetBytes } from '@/lib/server/media-service';

export const runtime = 'nodejs';

const uuidSchema = z.string().uuid();

export async function GET(_request: Request, context: { params: Promise<{ assetId: string }> }) {
  const { assetId } = await context.params;
  const parsed = uuidSchema.safeParse(assetId);
  if (!parsed.success) {
    return NextResponse.json({ error: 'ID gambar tidak valid.' }, { status: 400 });
  }

  const adminClient = createSupabaseAdminClient();
  const res = await getMediaAssetBytes({
    adminClient,
    assetId: parsed.data,
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }

  return new Response(new Uint8Array(res.bytes), {
    status: 200,
    headers: {
      'Content-Type': res.mime,
      'Cache-Control': 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
