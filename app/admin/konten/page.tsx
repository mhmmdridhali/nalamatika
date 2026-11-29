import { AdminContentConsole } from '@/components/admin/admin-content-console';
import { AppShell } from '@/components/layout/app-shell';
import { APP_COPY } from '@/lib/config/copy';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { getAdminContentOverview } from '@/lib/server/admin-content-service';
import { requireRole } from '@/lib/server/auth';

export default async function AdminKontenPage() {
  const profile = await requireRole(['superadmin'], '/admin/konten');
  const adminClient = createSupabaseAdminClient();
  const units = await getAdminContentOverview({ adminClient });

  return (
    <AppShell
      role={profile.role}
      fullName={profile.fullName}
      currentPath="/admin/konten"
      surfaceMode="admin"
    >
      <div className="space-y-5">
        <header className="space-y-1">
          <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[32px]">
            {APP_COPY.admin.contentPageTitle}
          </h1>
          <p className="text-sm text-[var(--ink-muted)] sm:text-base">
            {APP_COPY.admin.contentPageSubtitle}
          </p>
        </header>

        <AdminContentConsole units={units} />
      </div>
    </AppShell>
  );
}
