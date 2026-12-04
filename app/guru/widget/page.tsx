import { AppShell } from '@/components/layout/app-shell';
import { WidgetLibraryView } from '@/components/teacher/widget-library-view';
import { requireRole } from '@/lib/server/auth';

export default async function GuruWidgetPage() {
  const profile = await requireRole(['teacher', 'superadmin'], '/guru/widget');

  return (
    <AppShell
      role={profile.role}
      fullName={profile.fullName}
      currentPath="/guru/widget"
      surfaceMode="teacher"
    >
      <div className="space-y-6">
        <header className="space-y-1">
          <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[32px]">
            Pustaka widget interaktif
          </h1>
          <p className="text-sm text-[var(--ink-muted)] sm:text-base">
            Jelajahi fungsi, fitur kustomisasi, dan coba langsung seluruh widget matematika sebelum
            disematkan ke materi ajar.
          </p>
        </header>

        <WidgetLibraryView />
      </div>
    </AppShell>
  );
}
