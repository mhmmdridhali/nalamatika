import { AdminTeachersConsole } from '@/components/admin/admin-teachers-console';
import { AppShell } from '@/components/layout/app-shell';
import { APP_COPY } from '@/lib/config/copy';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { getAdminTeachersDashboardData } from '@/lib/server/admin-users-service';
import { requireRole } from '@/lib/server/auth';

export default async function AdminGuruPage() {
  const profile = await requireRole(['superadmin'], '/admin/guru');
  const adminClient = createSupabaseAdminClient();
  const dashboardData = await getAdminTeachersDashboardData({ adminClient });

  return (
    <AppShell
      role={profile.role}
      fullName={profile.fullName}
      currentPath="/admin/guru"
      surfaceMode="admin"
    >
      <div className="space-y-5">
        <header className="space-y-1">
          <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[32px]">
            {APP_COPY.admin.title}
          </h1>
          <p className="text-sm text-[var(--ink-muted)] sm:text-base">{APP_COPY.admin.subtitle}</p>
        </header>

        <AdminTeachersConsole data={dashboardData} />
      </div>
    </AppShell>
  );
}
