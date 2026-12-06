import { AppShell } from '@/components/layout/app-shell';
import { ContentUnitsView } from '@/components/teacher/content-units-view';
import { APP_COPY } from '@/lib/config/copy';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { requireRole } from '@/lib/server/auth';
import { canActorEditContent, listUnitsForTeacher } from '@/lib/server/content-service';
import { listRecentImportJobs } from '@/lib/server/import-service';

export default async function GuruKontenPage({
  searchParams,
}: {
  searchParams: Promise<{ impor?: string }>;
}) {
  const profile = await requireRole(['teacher', 'superadmin'], '/guru/konten');
  const resolved = await searchParams;
  const adminClient = createSupabaseAdminClient();

  const [units, canEdit, recentJobs] = await Promise.all([
    listUnitsForTeacher(adminClient, profile),
    canActorEditContent(adminClient, profile),
    listRecentImportJobs(adminClient, profile.id),
  ]);

  return (
    <AppShell
      role={profile.role}
      fullName={profile.fullName}
      currentPath="/guru/konten"
      surfaceMode="teacher"
    >
      <div className="space-y-6">
        <header className="space-y-1">
          <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[32px]">
            {APP_COPY.contentCms.pageTitle}
          </h1>
          <p className="text-sm text-[var(--ink-muted)] sm:text-base">
            {APP_COPY.contentCms.pageSubtitle}
          </p>
        </header>

        <ContentUnitsView
          units={units}
          canEdit={canEdit}
          actorId={profile.id}
          recentJobs={recentJobs}
          initialImportOpen={resolved.impor === '1'}
        />
      </div>
    </AppShell>
  );
}
