import { AppShell } from '@/components/layout/app-shell';
import { ContentUnitsView } from '@/components/teacher/content-units-view';
import { APP_COPY } from '@/lib/config/copy';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { requireRole } from '@/lib/server/auth';
import { canActorEditContent, listUnitsForTeacher } from '@/lib/server/content-service';

export default async function GuruKontenPage() {
  const profile = await requireRole(['teacher', 'superadmin'], '/guru/konten');
  const adminClient = createSupabaseAdminClient();

  const [units, canEdit] = await Promise.all([
    listUnitsForTeacher(adminClient),
    canActorEditContent(adminClient, profile),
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
          <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[34px]">
            {APP_COPY.contentCms.pageTitle}
          </h1>
          <p className="text-base text-[var(--ink-muted)]">{APP_COPY.contentCms.pageSubtitle}</p>
        </header>

        <ContentUnitsView units={units} canEdit={canEdit} />
      </div>
    </AppShell>
  );
}
