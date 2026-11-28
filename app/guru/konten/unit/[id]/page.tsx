import { notFound } from 'next/navigation';
import { AppShell } from '@/components/layout/app-shell';
import { UnitEditorView } from '@/components/teacher/unit-editor-view';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { requireRole } from '@/lib/server/auth';
import { canActorEditContent, getUnitDetailForTeacher } from '@/lib/server/content-service';

export default async function GuruKontenUnitDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await requireRole(['teacher', 'superadmin'], `/guru/konten/unit/${id}`);
  const adminClient = createSupabaseAdminClient();

  const [unit, canEdit] = await Promise.all([
    getUnitDetailForTeacher(adminClient, id),
    canActorEditContent(adminClient, profile),
  ]);

  if (!unit) {
    notFound();
  }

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
            {unit.code} · {unit.title}
          </h1>
          <p className="text-base text-[var(--ink-muted)]">
            Kelola detail unit, prasyarat lunak, aktivitas materi, dan status penerbitan.
          </p>
        </header>

        <UnitEditorView unit={unit} canEdit={canEdit} />
      </div>
    </AppShell>
  );
}
