import { AdminDashboardView } from '@/components/admin/admin-dashboard-view';
import { AppShell } from '@/components/layout/app-shell';
import { APP_COPY } from '@/lib/config/copy';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { getAdminOverviewDashboardData } from '@/lib/server/admin-overview-service';
import { requireRole } from '@/lib/server/auth';

export default async function AdminDashboardPage() {
  const profile = await requireRole(['superadmin'], '/admin');
  const adminClient = createSupabaseAdminClient();
  const overview = await getAdminOverviewDashboardData({ adminClient });

  return (
    <AppShell
      role={profile.role}
      fullName={profile.fullName}
      currentPath="/admin"
      surfaceMode="admin"
    >
      <div className="space-y-5">
        <header className="space-y-1">
          <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[32px]">
            {APP_COPY.admin.dashboardTitle}
          </h1>
          <p className="text-sm text-[var(--ink-muted)] sm:text-base">
            {APP_COPY.admin.dashboardSubtitle}
          </p>
        </header>

        <AdminDashboardView data={overview} />
      </div>
    </AppShell>
  );
}
