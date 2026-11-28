import Link from 'next/link';
import { AppShell } from '@/components/layout/app-shell';
import { APP_COPY } from '@/lib/config/copy';
import { getCurrentUserContext } from '@/lib/server/auth';

export default async function StudentUnitNotFoundPage() {
  const profile = await getCurrentUserContext();

  const content = (
    <section className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-6 text-center sm:p-10">
      <h1 className="font-display text-2xl font-bold text-[var(--ink)]">
        {APP_COPY.student.unitNotFoundTitle}
      </h1>
      <p className="mx-auto mt-2 max-w-[46ch] text-base text-[var(--ink-muted)]">
        {APP_COPY.student.unitNotFoundDescription}
      </p>
      <div className="mt-6 flex justify-center">
        <Link
          href="/belajar"
          className="inline-flex min-h-[48px] items-center justify-center rounded-[12px] border border-transparent border-b-2 border-b-[var(--forest-press)] bg-[var(--forest)] px-5 py-2.5 text-base font-semibold text-[var(--on-forest)] hover:brightness-95"
        >
          {APP_COPY.student.backToLearnMap}
        </Link>
      </div>
    </section>
  );

  if (profile) {
    return (
      <AppShell
        role={profile.role}
        fullName={profile.fullName.trim() || 'Siswa'}
        currentPath="/belajar"
        background="plain"
      >
        {content}
      </AppShell>
    );
  }

  return <main className="mx-auto max-w-[720px] px-4 py-12">{content}</main>;
}
