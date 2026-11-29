import 'server-only';

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { APP_COPY } from '@/lib/config/copy';
import { containsRawHtmlOrScript } from '@/lib/math/latex';
import { parseIsoDateKey, type ReportPreset } from '@/lib/report/helpers';
import { renderStudentReportPdf } from '@/lib/report/pdf-document';
import { buildStudentReportData } from '@/lib/report/report-data';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { writeAuditLog } from '@/lib/server/audit';
import { getCurrentUserContext } from '@/lib/server/auth';
import { verifyTeacherStudentAccess } from '@/lib/server/teacher-service';

export const runtime = 'nodejs';

const MAX_EXPORTS_PER_TEN_MINUTES = 20;

const reportBodySchema = z.object({
  preset: z.enum(['30d', 'semester', 'all', 'custom']).default('30d'),
  periodStart: z.string().trim().optional().nullable(),
  periodEnd: z.string().trim().optional().nullable(),
  preview: z.boolean().default(false),
  comment: z
    .string()
    .trim()
    .max(600, 'Catatan orang tua maksimal 600 karakter.')
    .refine((value) => !containsRawHtmlOrScript(value), {
      message: 'Catatan orang tua tidak boleh mengandung tag HTML atau skrip.',
    })
    .optional()
    .nullable(),
});

const uuidSchema = z.string().uuid('ID siswa tidak valid.');

async function handleReportRequest(
  request: Request,
  studentIdParam: string,
  options: {
    preset: ReportPreset;
    periodStart?: string | null;
    periodEnd?: string | null;
    comment?: string | null;
    persistParentComment: boolean;
    previewOnly: boolean;
  },
) {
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

  const parsedStudentId = uuidSchema.safeParse(studentIdParam);
  if (!parsedStudentId.success) {
    return NextResponse.json({ error: 'ID siswa tidak valid.' }, { status: 400 });
  }

  const studentId = parsedStudentId.data;
  const adminClient = createSupabaseAdminClient();
  const access = await verifyTeacherStudentAccess({
    adminClient,
    actor: profile,
    studentId,
  });

  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  // Batasi laju ekspor laporan per guru/aktor dalam 10 menit terakhir.
  const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { count: recentExportsCount } = await adminClient
    .from('report_exports')
    .select('id', { count: 'exact', head: true })
    .eq('teacher_id', profile.id)
    .gte('generated_at', tenMinutesAgo);

  if ((recentExportsCount ?? 0) >= MAX_EXPORTS_PER_TEN_MINUTES) {
    return NextResponse.json(
      { error: 'Terlalu banyak permintaan laporan dalam waktu singkat. Coba beberapa menit lagi.' },
      { status: 429 },
    );
  }

  const reportResult = await buildStudentReportData({
    adminClient,
    actor: profile,
    studentId,
    preset: options.preset,
    customStart: options.periodStart ? parseIsoDateKey(options.periodStart) : null,
    customEnd: options.periodEnd ? parseIsoDateKey(options.periodEnd) : null,
    parentComment: options.comment ?? undefined,
    persistParentComment: options.persistParentComment,
  });

  if (!reportResult.ok) {
    return NextResponse.json({ error: reportResult.error }, { status: reportResult.status });
  }

  const reportData = reportResult.data;
  const pdfBuffer = await renderStudentReportPdf(reportData);

  const exportTeacherId = access.isOwnerTeacher ? profile.id : (access.teacher?.id ?? profile.id);

  if (!options.previewOnly) {
    await adminClient.from('report_exports').insert({
      student_id: studentId,
      teacher_id: exportTeacherId,
      period_start: reportData.periodStart,
      period_end: reportData.periodEnd,
      generated_at: reportData.generatedAtIso,
    });

    if (profile.role === 'superadmin') {
      await writeAuditLog(adminClient, {
        actorId: profile.id,
        action: 'report.export',
        entity: 'report_exports',
        entityId: studentId,
        meta: {
          periodStart: reportData.periodStart,
          periodEnd: reportData.periodEnd,
          filename: reportData.filename,
        },
      });
    }
  }

  void request;
  const disposition = options.previewOnly ? 'inline' : 'attachment';
  return new Response(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${disposition}; filename="${reportData.filename}"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export async function GET(request: Request, context: { params: Promise<{ studentId: string }> }) {
  const { studentId } = await context.params;
  const { searchParams } = new URL(request.url);
  const rawPreset = searchParams.get('preset') ?? '30d';
  const preset: ReportPreset =
    rawPreset === 'semester' || rawPreset === 'all' || rawPreset === 'custom' ? rawPreset : '30d';

  return handleReportRequest(request, studentId, {
    preset,
    periodStart: searchParams.get('start'),
    periodEnd: searchParams.get('end'),
    persistParentComment: false,
    previewOnly: searchParams.get('preview') === 'true',
  });
}

export async function POST(request: Request, context: { params: Promise<{ studentId: string }> }) {
  const { studentId } = await context.params;
  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const parsed = reportBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Parameter laporan tidak valid.' },
      { status: 400 },
    );
  }

  const isPreview = parsed.data.preview;
  return handleReportRequest(request, studentId, {
    preset: parsed.data.preset,
    periodStart: parsed.data.periodStart ?? null,
    periodEnd: parsed.data.periodEnd ?? null,
    comment: parsed.data.comment ?? null,
    persistParentComment:
      !isPreview && Boolean(parsed.data.comment && parsed.data.comment.trim().length > 0),
    previewOnly: isPreview,
  });
}
