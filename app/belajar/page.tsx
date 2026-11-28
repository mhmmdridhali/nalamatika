import Link from 'next/link';
import { AppShell } from '@/components/layout/app-shell';
import { APP_COPY } from '@/lib/config/copy';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { requireRole } from '@/lib/server/auth';
import { getStudentTeacherName } from '@/lib/server/invite-service';

export default async function BelajarPage() {
  const profile = await requireRole(['student'], '/belajar');
  const adminClient = createSupabaseAdminClient();
  const teacherName = await getStudentTeacherName({
    adminClient,
    studentId: profile.id,
  });

  const displayName = profile.fullName.trim() || 'Siswa';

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
      </div>
    </AppShell>
  );
}
