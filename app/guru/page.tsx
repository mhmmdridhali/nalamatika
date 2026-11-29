import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  FileText,
  KeyRound,
  Settings,
  Users,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { StatusBanner } from '@/components/ui/status-banner';
import { APP_COPY } from '@/lib/config/copy';
import { formatInviteCode } from '@/lib/invite/code';
import { formatDateInTimeZone, formatDateTimeInTimeZone } from '@/lib/mastery/streak';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { requireRole } from '@/lib/server/auth';
import { getTeacherDashboardData } from '@/lib/server/teacher-service';

export default async function GuruDashboardPage() {
  const profile = await requireRole(['teacher', 'superadmin'], '/guru');
  const adminClient = createSupabaseAdminClient();
  const dashboard = await getTeacherDashboardData({
    adminClient,
    teacherId: profile.id,
  });

  const copy = APP_COPY.teacher.dashboard;

  return (
    <AppShell
      role={profile.role}
      fullName={profile.fullName}
      currentPath="/guru"
      surfaceMode="teacher"
    >
      <div className="space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[34px]">
              {copy.title}
            </h1>
            <p className="text-base text-[var(--ink-muted)]">{copy.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/guru/siswa"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[14px] bg-[var(--forest)] px-4 py-2.5 text-sm font-semibold text-[var(--on-forest)] transition-colors hover:bg-[var(--forest-press)]"
            >
              <Users size={18} strokeWidth={1.75} aria-hidden="true" />
              <span>{copy.viewAllStudents}</span>
            </Link>
            <Link
              href="/guru/pengaturan"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[14px] border border-[var(--line-strong)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--paper)]"
            >
              <Settings size={18} strokeWidth={1.75} aria-hidden="true" />
              <span>{copy.openSettingsShort}</span>
            </Link>
          </div>
        </header>

        <section
          aria-label="Ringkasan kelas"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              {copy.statActiveStudents}
            </p>
            <p className="mt-2 font-display text-3xl font-bold text-[var(--ink)]">
              {dashboard.activeStudentsCount}
            </p>
          </div>

          <div className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              {copy.statActiveWeek}
            </p>
            <p className="mt-2 font-display text-3xl font-bold text-[var(--forest)]">
              {dashboard.activeThisWeekCount}
            </p>
          </div>

          <div className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              {copy.statPendingEssays}
            </p>
            <p className="mt-2 font-display text-3xl font-bold text-[var(--berry)]">
              {dashboard.pendingEssaysCount}
            </p>
          </div>

          <div className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              {copy.statInactiveSevenDays}
            </p>
            <p className="mt-2 font-display text-3xl font-bold text-[var(--ink)]">
              {dashboard.inactiveSevenDaysCount}
            </p>
          </div>
        </section>

        <section className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:flex sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[var(--forest-soft)] text-[var(--forest)]">
              <KeyRound size={20} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-bold text-[var(--ink)]">
                  {APP_COPY.teacher.codeCard.title}
                </h2>
                <span
                  className={[
                    'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                    dashboard.inviteEnabled
                      ? 'bg-[var(--ok-soft)] text-[var(--ok)]'
                      : 'bg-[var(--bad-soft)] text-[var(--bad)]',
                  ].join(' ')}
                >
                  {dashboard.inviteEnabled
                    ? APP_COPY.teacher.codeCard.statusActive
                    : APP_COPY.teacher.codeCard.statusClosed}
                </span>
              </div>
              <p className="font-mono text-lg font-bold tracking-[0.14em] text-[var(--ink)] tabular-nums">
                {dashboard.inviteCode ? formatInviteCode(dashboard.inviteCode) : 'Belum dibuat'}
              </p>
            </div>
          </div>

          <div className="mt-3 sm:mt-0">
            <Link
              href="/guru/pengaturan"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--paper)] px-4 py-2 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
            >
              <span>Kelola kode guru</span>
              <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        </section>

        {dashboard.activeStudentsCount === 0 ? (
          <StatusBanner tone="info" title={APP_COPY.teacher.emptyStudentsTitle}>
            {APP_COPY.teacher.emptyStudentsDescription}
          </StatusBanner>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section
              aria-labelledby="pending-essays-heading"
              className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <FileText
                    size={18}
                    strokeWidth={1.75}
                    className="text-[var(--berry)]"
                    aria-hidden="true"
                  />
                  <h2
                    id="pending-essays-heading"
                    className="font-display text-xl font-bold text-[var(--ink)]"
                  >
                    {copy.pendingEssaysHeading}
                  </h2>
                </div>
                {dashboard.pendingEssaysCount > 0 ? (
                  <span className="rounded-full bg-[var(--berry-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--berry)]">
                    {dashboard.pendingEssaysCount} menunggu
                  </span>
                ) : null}
              </div>

              {dashboard.pendingEssays.length === 0 ? (
                <div className="mt-4 flex items-center gap-2.5 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] px-4 py-3 text-sm text-[var(--ink-muted)]">
                  <CheckCircle2
                    size={18}
                    strokeWidth={1.75}
                    className="text-[var(--ok)]"
                    aria-hidden="true"
                  />
                  <span>{copy.pendingEssaysEmpty}</span>
                </div>
              ) : (
                <ul className="mt-4 space-y-3">
                  {dashboard.pendingEssays.map((essay) => (
                    <li
                      key={essay.answerId}
                      className="rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-0.5">
                          <p className="text-base font-semibold text-[var(--ink)]">
                            {essay.studentName}
                          </p>
                          <p className="text-xs font-medium text-[var(--ink-muted)]">
                            {essay.unitCode} · {essay.unitTitle} ({essay.level})
                          </p>
                        </div>
                        <span className="text-xs text-[var(--ink-muted)]">
                          {formatDateTimeInTimeZone(essay.submittedAt, dashboard.timezone)}
                        </span>
                      </div>

                      {essay.answerPreview ? (
                        <p className="mt-2 line-clamp-2 text-sm text-[var(--ink-muted)]">
                          “{essay.answerPreview}”
                        </p>
                      ) : null}

                      <div className="mt-3">
                        <Link
                          href={`/guru/siswa/${essay.studentId}?tab=uraian`}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2 text-sm font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)]"
                        >
                          <span>{copy.reviewNowAction}</span>
                          <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section
              aria-labelledby="inactive-students-heading"
              className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
            >
              <div className="flex items-center gap-2">
                <Clock3
                  size={18}
                  strokeWidth={1.75}
                  className="text-[var(--ink-muted)]"
                  aria-hidden="true"
                />
                <h2
                  id="inactive-students-heading"
                  className="font-display text-xl font-bold text-[var(--ink)]"
                >
                  {copy.inactiveHeading}
                </h2>
              </div>
              <p className="mt-1 text-sm text-[var(--ink-muted)]">{copy.inactiveHint}</p>

              {dashboard.inactiveSevenDaysStudents.length === 0 ? (
                <div className="mt-4 flex items-center gap-2.5 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] px-4 py-3 text-sm text-[var(--ink-muted)]">
                  <CheckCircle2
                    size={18}
                    strokeWidth={1.75}
                    className="text-[var(--ok)]"
                    aria-hidden="true"
                  />
                  <span>{copy.inactiveEmpty}</span>
                </div>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {dashboard.inactiveSevenDaysStudents.map((student) => (
                    <li
                      key={student.studentId}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] px-4 py-3"
                    >
                      <div className="space-y-0.5">
                        <p className="text-base font-semibold text-[var(--ink)]">
                          {student.fullName}
                        </p>
                        <p className="text-xs text-[var(--ink-muted)]">
                          {student.lastStudyDate
                            ? `Terakhir belajar: ${formatDateInTimeZone(`${student.lastStudyDate}T12:00:00Z`, dashboard.timezone)}`
                            : copy.inactiveBadge}
                        </p>
                      </div>
                      <Link
                        href={`/guru/siswa/${student.studentId}`}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2 text-sm font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)]"
                      >
                        <span>{copy.openStudentAction}</span>
                        <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </div>
    </AppShell>
  );
}
