import Link from 'next/link';
import { BookOpen, Settings, Users } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { InviteCodeCard } from '@/components/teacher/invite-code-card';
import { StatusBanner } from '@/components/ui/status-banner';
import { rotateMyInviteCodeAction, toggleMyInviteEnabledAction } from '@/lib/actions/invite';
import { APP_COPY } from '@/lib/config/copy';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { requireRole } from '@/lib/server/auth';
import { getTeacherSettingsOverview } from '@/lib/server/invite-service';

export default async function GuruBerandaPage() {
  const profile = await requireRole(['teacher', 'superadmin'], '/guru');
  const adminClient = createSupabaseAdminClient();
  const overview = await getTeacherSettingsOverview({
    adminClient,
    teacherId: profile.id,
  });

  return (
    <AppShell
      role={profile.role}
      fullName={profile.fullName}
      currentPath="/guru"
      surfaceMode="teacher"
    >
      <div className="space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[34px]">
              {APP_COPY.teacher.homeTitle}
            </h1>
            <p className="text-base text-[var(--ink-muted)]">{APP_COPY.teacher.homeSubtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/guru/konten"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border-b-2 border-[var(--forest-press)] bg-[var(--forest)] px-4 py-2 text-sm font-semibold text-[var(--on-forest)] hover:brightness-95"
            >
              <BookOpen size={18} strokeWidth={1.75} aria-hidden="true" />
              <span>Kelola konten</span>
            </Link>
            <Link
              href="/guru/pengaturan"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
            >
              <Settings size={18} strokeWidth={1.75} aria-hidden="true" />
              <span>{APP_COPY.teacher.openSettings}</span>
            </Link>
          </div>
        </header>

        {overview.settings ? (
          <InviteCodeCard
            inviteCode={overview.settings.inviteCode}
            inviteEnabled={overview.settings.inviteEnabled}
            codeRotatedAt={overview.settings.codeRotatedAt}
            onToggleEnabled={toggleMyInviteEnabledAction}
            onRotateCode={rotateMyInviteCodeAction}
          />
        ) : (
          <StatusBanner tone="info" title="Kode guru belum tersedia">
            Buka panel <strong>Kelola guru dan siswa</strong> untuk mengaktifkan kode undangan Anda.
          </StatusBanner>
        )}

        <section
          aria-labelledby="teacher-summary-heading"
          className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="teacher-summary-heading"
              className="flex items-center gap-2 font-display text-xl font-bold text-[var(--ink)]"
            >
              <Users size={20} strokeWidth={1.75} aria-hidden="true" />
              <span>{APP_COPY.teacher.activeStudentsCount}</span>
            </h2>
            <span className="tabular-nums rounded-full border border-[var(--line)] bg-[var(--paper)] px-3.5 py-1 text-base font-bold text-[var(--ink)]">
              {overview.activeStudents.length}
            </span>
          </div>

          {overview.activeStudents.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--ink-muted)]">
              {APP_COPY.teacher.emptyStudentsDescription}
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[var(--line)] rounded-[12px] border border-[var(--line)] bg-[var(--paper)]">
              {overview.activeStudents.slice(0, 5).map((student) => (
                <li
                  key={student.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <span className="font-semibold text-[var(--ink)]">{student.fullName}</span>
                  <span className="text-[var(--ink-muted)]">{student.email}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AppShell>
  );
}
