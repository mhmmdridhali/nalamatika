import { AppShell } from '@/components/layout/app-shell';
import { StudentsListView } from '@/components/teacher/students-list-view';
import { APP_COPY } from '@/lib/config/copy';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { requireRole } from '@/lib/server/auth';
import { listTeacherStudents } from '@/lib/server/teacher-service';

export default async function GuruSiswaListPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const profile = await requireRole(['teacher', 'superadmin'], '/guru/siswa');
  const resolvedParams = await searchParams;
  const initialQuery = resolvedParams.q?.trim() ?? '';

  const adminClient = createSupabaseAdminClient();
  const listData = await listTeacherStudents({
    adminClient,
    teacherId: profile.id,
  });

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
          <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[34px]">
            {copy.title}
          </h1>
          <p className="text-base text-[var(--ink-muted)]">{copy.subtitle}</p>
        </header>

        <StudentsListView initialData={listData} initialQuery={initialQuery} />
      </div>
    </AppShell>
  );
}
