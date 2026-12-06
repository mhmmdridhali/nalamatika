import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ContentActivityRunner } from '@/components/student/content-activity-runner';
import { QuizSessionRunner } from '@/components/student/quiz-session-runner';
import { StatusBanner } from '@/components/ui/status-banner';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { requireRole } from '@/lib/server/auth';
import { startOrResumeQuizSession } from '@/lib/server/session-service';
import { getStudentContentActivityDetail } from '@/lib/server/student-learning-service';

export default async function StudentActivitySessionPage({
  params,
}: {
  params: Promise<{ code: string; activityId: string }>;
}) {
  const { code, activityId } = await params;
  const profile = await requireRole(
    ['student'],
    `/belajar/${encodeURIComponent(code)}/${encodeURIComponent(activityId)}`,
  );

  const adminClient = createSupabaseAdminClient();
  const entry = await getStudentContentActivityDetail(adminClient, profile.id, code, activityId);

  if (entry.kind === 'not_found') {
    notFound();
  }

  if (entry.kind === 'content') {
    return <ContentActivityRunner activity={entry.data} />;
  }

  const sessionResult = await startOrResumeQuizSession(adminClient, profile.id, {
    activityId,
    prefetched: entry.level
      ? {
          unit: { id: entry.unitId, code: entry.unitCode, title: entry.unitTitle },
          activity: {
            id: activityId,
            unit_id: entry.unitId,
            kind: 'QUIZ',
            level: entry.level,
            title: entry.activityTitle,
          },
        }
      : undefined,
  });

  if (!sessionResult.ok) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-[720px] flex-col justify-center gap-5 bg-[var(--paper)] px-4 py-10">
        <StatusBanner tone="bad" title="Sesi belum dapat dimulai">
          {sessionResult.error}
        </StatusBanner>
        <div>
          <Link
            href={`/belajar?bab=${encodeURIComponent(entry.unitCode)}`}
            className="inline-flex min-h-[48px] items-center justify-center rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-5 py-2.5 text-base font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
          >
            Kembali ke detail bab
          </Link>
        </div>
      </main>
    );
  }

  return <QuizSessionRunner initialSession={sessionResult.data} />;
}
