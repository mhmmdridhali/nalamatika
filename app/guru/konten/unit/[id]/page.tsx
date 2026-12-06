import { notFound } from 'next/navigation';
import { AppShell } from '@/components/layout/app-shell';
import { UnitEditorView } from '@/components/teacher/unit-editor-view';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { requireRole } from '@/lib/server/auth';
import { canActorEditContent, getUnitDetailForTeacher } from '@/lib/server/content-service';
import { listQuestionsForUnit } from '@/lib/server/question-service';

export default async function GuruKontenUnitDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await requireRole(['teacher', 'superadmin'], `/guru/konten/unit/${id}`);
  const adminClient = createSupabaseAdminClient();

  const [unit, canEdit, questionsByActivity] = await Promise.all([
    getUnitDetailForTeacher(adminClient, id, profile),
    canActorEditContent(adminClient, profile),
    listQuestionsForUnit(adminClient, id, profile),
  ]);

  if (!unit) {
    notFound();
  }

  const isSuperadmin = profile.role === 'superadmin';

  return (
    <AppShell
      role={profile.role}
      fullName={profile.fullName}
      currentPath={isSuperadmin ? '/admin/konten' : '/guru/konten'}
      surfaceMode={isSuperadmin ? 'admin' : 'teacher'}
    >
      <div className="space-y-6">
        <header className="space-y-1">
          <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[34px]">
            {unit.code} · {unit.title}
          </h1>
          <p className="text-sm text-[var(--ink-muted)] sm:text-base">
            Kelola detail bab, prasyarat lunak, aktivitas materi, bank soal, dan status penerbitan.
          </p>
        </header>

        <UnitEditorView
          unit={unit}
          canEdit={canEdit}
          questionsByActivity={questionsByActivity}
          backHref={isSuperadmin ? '/admin/konten' : '/guru/konten'}
          backLabel={isSuperadmin ? 'Konten kurikulum' : 'Daftar bab'}
        />
      </div>
    </AppShell>
  );
}
