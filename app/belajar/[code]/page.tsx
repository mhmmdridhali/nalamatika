import { notFound } from 'next/navigation';
import { AppShell } from '@/components/layout/app-shell';
import { StudentUnitDetailView } from '@/components/student/student-unit-detail';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { requireRole } from '@/lib/server/auth';
import { getStudentUnitDetailByCode } from '@/lib/server/student-learning-service';

export default async function StudentUnitDetailPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const profile = await requireRole(['student'], `/belajar/${encodeURIComponent(code)}`);
  const adminClient = createSupabaseAdminClient();
  const unit = await getStudentUnitDetailByCode(adminClient, profile.id, code);

  if (!unit) {
    notFound();
  }

  return (
    <AppShell
      role={profile.role}
      fullName={profile.fullName.trim() || 'Siswa'}
      currentPath="/belajar"
      background="plain"
    >
      <StudentUnitDetailView unit={unit} />
    </AppShell>
  );
}
