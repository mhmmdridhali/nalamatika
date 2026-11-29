import { AdminSystemConsole } from '@/components/admin/admin-system-console';
import { AppShell } from '@/components/layout/app-shell';
import { APP_COPY } from '@/lib/config/copy';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { getAdminSystemDashboardData } from '@/lib/server/admin-system-service';
import { requireRole } from '@/lib/server/auth';

export default async function AdminSistemPage() {
  const profile = await requireRole(['superadmin'], '/admin/sistem');
  const adminClient = createSupabaseAdminClient();
  const dashboardData = await getAdminSystemDashboardData({ adminClient });

  return (
    <AppShell
      role={profile.role}
      fullName={profile.fullName}
      currentPath="/admin/sistem"
      surfaceMode="admin"
    >
      <div className="space-y-5">
        <header className="space-y-1">
          <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[32px]">
            {APP_COPY.adminSystem.title}
          </h1>
          <p className="text-sm text-[var(--ink-muted)] sm:text-base">
            {APP_COPY.adminSystem.subtitle}
          </p>
        </header>

        <AdminSystemConsole
          data={dashboardData}
          adminName={profile.fullName}
          adminEmail={profile.email}
        />
      </div>
    </AppShell>
  );
}
