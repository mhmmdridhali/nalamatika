import { AppShell } from '@/components/layout/app-shell';
import { TeacherDashboardView } from '@/components/teacher/teacher-dashboard-view';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { requireRole } from '@/lib/server/auth';
import { getTeacherDashboardData } from '@/lib/server/teacher-service';

export default async function GuruDashboardPage() {
  const profile = await requireRole(['teacher', 'superadmin'], '/guru');
  const adminClient = createSupabaseAdminClient();
  const dashboard = await getTeacherDashboardData({
    adminClient,
    teacherId: profile.id,
  });

  return (
    <AppShell
      role={profile.role}
      fullName={profile.fullName}
      currentPath="/guru"
      surfaceMode="teacher"
    >
      <TeacherDashboardView dashboard={dashboard} />
    </AppShell>
  );
}
