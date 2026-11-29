import { AdminStudentsConsole } from '@/components/admin/admin-students-console';
import { AppShell } from '@/components/layout/app-shell';
import { APP_COPY } from '@/lib/config/copy';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { getAdminStudentsPageData } from '@/lib/server/admin-students-service';
import { requireRole } from '@/lib/server/auth';

export default async function AdminSiswaPage({
  searchParams,
}: {
  searchParams: Promise<{ guru?: string; status?: string }>;
}) {
  const profile = await requireRole(['superadmin'], '/admin/siswa');
  const resolved = await searchParams;
  const adminClient = createSupabaseAdminClient();
  const pageData = await getAdminStudentsPageData({ adminClient });

  const initialTeacherFilter =
    resolved.guru === 'unassigned' ||
    pageData.teachers.some((teacher) => teacher.id === resolved.guru)
      ? (resolved.guru ?? 'all')
      : 'all';

  const initialStatusFilter =
    resolved.status === 'connected' || resolved.status === 'pending' ? resolved.status : 'all';

  return (
    <AppShell
      role={profile.role}
      fullName={profile.fullName}
      currentPath="/admin/siswa"
      surfaceMode="admin"
    >
      <div className="space-y-5">
        <header className="space-y-1">
          <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[32px]">
            {APP_COPY.admin.studentsPageTitle}
          </h1>
          <p className="text-sm text-[var(--ink-muted)] sm:text-base">
            {APP_COPY.admin.studentsPageSubtitle}
          </p>
        </header>

        <AdminStudentsConsole
          data={pageData}
          initialTeacherFilter={initialTeacherFilter}
          initialStatusFilter={initialStatusFilter}
        />
      </div>
    </AppShell>
  );
}
