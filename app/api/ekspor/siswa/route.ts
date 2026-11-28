import 'server-only';

import { NextResponse } from 'next/server';
import { APP_COPY } from '@/lib/config/copy';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { getCurrentUserContext } from '@/lib/server/auth';
import { buildStudentGradesExport, type ExportFormat } from '@/lib/server/export-service';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const profile = await getCurrentUserContext();
  if (!profile) {
    return NextResponse.json({ error: APP_COPY.errors.unauthenticated }, { status: 401 });
  }
  if (!profile.isActive) {
    return NextResponse.json({ error: APP_COPY.errors.inactiveAccount }, { status: 403 });
  }
  if (profile.role !== 'teacher' && profile.role !== 'superadmin') {
    return NextResponse.json({ error: APP_COPY.errors.forbidden }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const format: ExportFormat = searchParams.get('format') === 'csv' ? 'csv' : 'xlsx';

  const adminClient = createSupabaseAdminClient();
  const res = await buildStudentGradesExport({
    adminClient,
    actor: profile,
    format,
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }

  return new Response(new Uint8Array(res.bytes), {
    status: 200,
    headers: {
      'Content-Type': res.mime,
      'Content-Disposition': `attachment; filename="${res.filename}"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
