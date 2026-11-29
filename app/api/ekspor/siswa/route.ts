import 'server-only';

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { APP_COPY } from '@/lib/config/copy';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { getCurrentUserContext } from '@/lib/server/auth';
import {
  buildStudentGradesExport,
  type ExportFormat,
  type StudentExportScope,
  type StudentExportSection,
} from '@/lib/server/export-service';

export const runtime = 'nodejs';

const uuidSchema = z.string().uuid();
const scopeSchema = z.enum(['all', 'active7d', 'inactive7d', 'pendingEssays']);
const sectionSchema = z.enum(['summary', 'progress', 'essays']);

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

  const rawScope = searchParams.get('scope');
  let scope: StudentExportScope | undefined;
  if (rawScope) {
    const parsedScope = scopeSchema.safeParse(rawScope);
    if (!parsedScope.success) {
      return NextResponse.json({ error: 'Filter cakupan siswa tidak valid.' }, { status: 400 });
    }
    scope = parsedScope.data;
  }

  const rawSections = searchParams.get('sections');
  let sections: StudentExportSection[] | undefined;
  if (rawSections) {
    const list = rawSections
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const valid: StudentExportSection[] = [];
    for (const item of list) {
      const parsedSec = sectionSchema.safeParse(item);
      if (!parsedSec.success) {
        return NextResponse.json({ error: 'Pilihan sheet ekspor tidak valid.' }, { status: 400 });
      }
      if (!valid.includes(parsedSec.data)) valid.push(parsedSec.data);
    }
    if (valid.length > 0) sections = valid;
  }

  const rawStudentIds = searchParams.get('studentIds');
  let studentIds: string[] | undefined;
  if (rawStudentIds) {
    const list = rawStudentIds
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const valid: string[] = [];
    for (const id of list) {
      const parsedId = uuidSchema.safeParse(id);
      if (!parsedId.success) {
        return NextResponse.json({ error: 'Daftar ID siswa ekspor tidak valid.' }, { status: 400 });
      }
      if (!valid.includes(parsedId.data)) valid.push(parsedId.data);
    }
    if (valid.length > 0) studentIds = valid;
  }

  const adminClient = createSupabaseAdminClient();
  const res = await buildStudentGradesExport({
    adminClient,
    actor: profile,
    format,
    filters: scope || sections || studentIds ? { scope, sections, studentIds } : undefined,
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
