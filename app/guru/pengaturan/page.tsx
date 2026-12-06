import { AppShell } from '@/components/layout/app-shell';
import { TeacherSettingsView } from '@/components/teacher/teacher-settings-view';
import { APP_COPY } from '@/lib/config/copy';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { requireRole } from '@/lib/server/auth';
import { getTeacherSettingsOverview } from '@/lib/server/invite-service';
import { getMasteryRuntimeSettings } from '@/lib/server/progress-service';

export default async function GuruPengaturanPage() {
  const profile = await requireRole(['teacher', 'superadmin'], '/guru/pengaturan');
  const adminClient = createSupabaseAdminClient();
  const [overview, runtimeSettings] = await Promise.all([
    getTeacherSettingsOverview({
      adminClient,
      teacherId: profile.id,
    }),
    getMasteryRuntimeSettings(adminClient),
  ]);

  return (
    <AppShell
      role={profile.role}
      fullName={profile.fullName}
      currentPath="/guru/pengaturan"
      surfaceMode="teacher"
    >
      <div className="space-y-6">
        <header className="space-y-1">
          <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[32px]">
            {APP_COPY.teacher.settingsTitle}
          </h1>
          <p className="text-base text-[var(--ink-muted)]">{APP_COPY.teacher.settingsSubtitle}</p>
        </header>

        <TeacherSettingsView
          teacherName={profile.fullName}
          overview={overview}
          timezone={runtimeSettings.timezone}
        />
      </div>
    </AppShell>
  );
}
