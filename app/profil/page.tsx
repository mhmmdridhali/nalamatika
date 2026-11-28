import { cookies } from 'next/headers';
import { AppShell } from '@/components/layout/app-shell';
import { ProfileSettingsForm } from '@/components/profile/profile-settings-form';
import { APP_COPY } from '@/lib/config/copy';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { requireAuthenticatedProfile } from '@/lib/server/auth';
import { getStudentTeacherName } from '@/lib/server/invite-service';
import { parseThemePreference, THEME_COOKIE_NAME } from '@/lib/theme/preference';

export default async function ProfilPage() {
  const profile = await requireAuthenticatedProfile('/profil');
  const cookieStore = await cookies();
  const initialTheme = parseThemePreference(cookieStore.get(THEME_COOKIE_NAME)?.value);

  let teacherName: string | null = null;
  if (profile.role === 'student') {
    const adminClient = createSupabaseAdminClient();
    teacherName = await getStudentTeacherName({
      adminClient,
      studentId: profile.id,
    });
  }

  return (
    <AppShell
      role={profile.role}
      fullName={profile.fullName}
      currentPath="/profil"
      surfaceMode={
        profile.role === 'superadmin' ? 'admin' : profile.role === 'teacher' ? 'teacher' : 'student'
      }
    >
      <div className="space-y-6">
        <header className="space-y-1">
          <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[34px]">
            {APP_COPY.profile.title}
          </h1>
          <p className="text-base text-[var(--ink-muted)]">{APP_COPY.profile.subtitle}</p>
        </header>

        <ProfileSettingsForm
          initialName={profile.fullName}
          email={profile.email}
          roleLabel={APP_COPY.roles[profile.role]}
          teacherName={teacherName}
          initialTheme={initialTheme}
        />
      </div>
    </AppShell>
  );
}
