import Link from 'next/link';
import { ArrowRight, Clock, Play } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { MasteryShapeIcon } from '@/components/ui/mastery-icons';
import { APP_COPY } from '@/lib/config/copy';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { requireRole } from '@/lib/server/auth';
import { getStudentTeacherName } from '@/lib/server/invite-service';
import { listPublishedUnitsForStudent } from '@/lib/server/student-learning-service';

export default async function BelajarPage() {
  const profile = await requireRole(['student'], '/belajar');
  const adminClient = createSupabaseAdminClient();
  const [teacherName, learningData] = await Promise.all([
    getStudentTeacherName({
      adminClient,
      studentId: profile.id,
    }),
    listPublishedUnitsForStudent(adminClient, profile.id),
  ]);

  const displayName = profile.fullName.trim() || 'Siswa';
  const { units, activeAttempt } = learningData;

  return (
    <AppShell role={profile.role} fullName={displayName} currentPath="/belajar" background="graph">
      <div className="space-y-6">
        <header className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6">
          <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[34px]">
            {APP_COPY.student.greetingPrefix} {displayName}
          </h1>
          <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
            {APP_COPY.student.teacherLabel}{' '}
            <strong className="text-[var(--ink)]">
              {teacherName ?? APP_COPY.student.noTeacherLabel}
            </strong>
          </p>
        </header>

        {activeAttempt && (
          <section
            aria-label={APP_COPY.student.resumeBannerTitle}
            className="flex flex-col gap-3 rounded-[16px] border border-[var(--forest)] bg-[var(--forest-soft)] p-5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[var(--forest)]">
                {APP_COPY.student.resumeBannerTitle}
              </p>
              <h2 className="font-display text-lg font-bold text-[var(--ink)]">
                {activeAttempt.unitCode} · {activeAttempt.activityTitle}
              </h2>
            </div>

            <Link
              href={`/belajar/${activeAttempt.unitCode}/${activeAttempt.activityId}`}
              className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-[12px] border border-transparent border-b-2 border-b-[var(--forest-press)] bg-[var(--forest)] px-5 py-2.5 text-base font-semibold text-[var(--on-forest)] hover:brightness-95 active:translate-y-[1px]"
            >
              <Play size={16} strokeWidth={2} aria-hidden="true" />
              <span>{APP_COPY.student.resumeBannerAction}</span>
            </Link>
          </section>
        )}

        {units.length === 0 ? (
          <section
            aria-labelledby="student-empty-map-heading"
            className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-6 text-center sm:p-10"
          >
            {/* Ilustrasi geometris sederhana: sumbu dengan satu titik (Design.md bagian 13) */}
            <svg
              width="120"
              height="64"
              viewBox="0 0 120 64"
              fill="none"
              aria-hidden="true"
              className="mx-auto mb-4"
            >
              <line x1="12" y1="48" x2="108" y2="48" stroke="var(--line-strong)" strokeWidth="2" />
              <line x1="24" y1="10" x2="24" y2="56" stroke="var(--line-strong)" strokeWidth="2" />
              <path
                d="M24 44C42 44 52 24 88 20"
                stroke="var(--forest)"
                strokeWidth="2.5"
                strokeDasharray="4 4"
              />
              <circle cx="88" cy="20" r="6" fill="var(--forest)" />
            </svg>

            <h2
              id="student-empty-map-heading"
              className="font-display text-xl font-bold text-[var(--ink)]"
            >
              {APP_COPY.student.emptyMapTitle}
            </h2>
            <p className="mx-auto mt-2 max-w-[46ch] text-base text-[var(--ink-muted)]">
              {APP_COPY.student.emptyMapDescription}
            </p>

            <div className="mt-6 flex justify-center">
              <Link
                href="/profil"
                className="inline-flex min-h-[44px] items-center justify-center rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-5 py-2 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
              >
                Lihat profil akun
              </Link>
            </div>
          </section>
        ) : (
          <section aria-labelledby="published-units-heading" className="space-y-3">
            <h2
              id="published-units-heading"
              className="font-display text-xl font-bold text-[var(--ink)]"
            >
              Daftar unit belajar ({units.length})
            </h2>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {units.map((unit) => (
                <Link
                  key={unit.id}
                  href={`/belajar/${unit.code}`}
                  className="group flex flex-col justify-between gap-4 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 transition-colors duration-120 hover:border-[var(--forest)]"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[var(--ink-muted)]">
                      <span className="tabular-nums text-[var(--forest)]">
                        {unit.code} · Kelas {unit.grade}
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock size={14} strokeWidth={1.75} aria-hidden="true" />
                        <span>{unit.estMinutes} menit</span>
                      </span>
                    </div>

                    <h3 className="font-display text-lg font-bold text-[var(--ink)] group-hover:text-[var(--forest)]">
                      {unit.title}
                    </h3>

                    {unit.summary && (
                      <p className="line-clamp-2 text-sm text-[var(--ink-muted)]">{unit.summary}</p>
                    )}

                    {unit.prerequisiteCodes.length > 0 && (
                      <p className="text-xs text-[var(--ink-muted)]">
                        Sebaiknya pelajari {unit.prerequisiteCodes.join(', ')} dulu
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t border-[var(--line)] pt-3">
                    <div className="flex items-center gap-2">
                      {unit.indicators.map((ind) => (
                        <MasteryShapeIcon
                          key={ind.level}
                          level={ind.level}
                          status={ind.status}
                          size={20}
                        />
                      ))}
                    </div>

                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--forest)]">
                      <span>Buka unit</span>
                      <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
