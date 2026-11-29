import { z } from 'zod';
import { AppShell } from '@/components/layout/app-shell';
import type { DetailTabKey } from '@/components/teacher/student-detail-view';
import { StudentsListView } from '@/components/teacher/students-list-view';
import { APP_COPY } from '@/lib/config/copy';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { requireRole } from '@/lib/server/auth';
import { getTeacherStudentDetail, listTeacherStudents } from '@/lib/server/teacher-service';

const uuidSchema = z.string().uuid();

function resolveDetailTab(rawTab?: string): DetailTabKey {
  if (rawTab === 'unit' || rawTab === 'uraian' || rawTab === 'catatan') {
    return rawTab;
  }
  return 'ringkasan';
}

export default async function GuruSiswaListPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; detail?: string; tab?: string }>;
}) {
  const profile = await requireRole(['teacher', 'superadmin'], '/guru/siswa');
  const resolvedParams = await searchParams;
  const initialQuery = resolvedParams.q?.trim() ?? '';
  const detailId =
    resolvedParams.detail && uuidSchema.safeParse(resolvedParams.detail).success
      ? resolvedParams.detail
      : null;

  const adminClient = createSupabaseAdminClient();
  const [listData, detailRes] = await Promise.all([
    listTeacherStudents({
      adminClient,
      teacherId: profile.id,
    }),
    detailId
      ? getTeacherStudentDetail({
          adminClient,
          actor: profile,
          studentId: detailId,
        })
      : Promise.resolve(null),
  ]);

  const copy = APP_COPY.teacher.studentsList;

  return (
    <AppShell
      role={profile.role}
      fullName={profile.fullName}
      currentPath="/guru/siswa"
      surfaceMode="teacher"
    >
      <div className="space-y-6">
        <header className="space-y-1">
          <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[32px]">
            {copy.title}
          </h1>
          <p className="text-sm text-[var(--ink-muted)] sm:text-base">{copy.subtitle}</p>
        </header>

        <StudentsListView
          initialData={listData}
          initialQuery={initialQuery}
          initialDetail={detailRes && detailRes.ok ? detailRes.data : null}
          initialDetailTab={resolveDetailTab(resolvedParams.tab)}
        />
      </div>
    </AppShell>
  );
}
