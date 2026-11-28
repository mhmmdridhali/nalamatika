'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { ActivityContentView } from '@/components/content/activity-content-view';
import { Button } from '@/components/ui/button';
import { StatusBanner } from '@/components/ui/status-banner';
import { completeContentActivityAction } from '@/lib/actions/session';
import { APP_COPY } from '@/lib/config/copy';
import type { StudentContentActivityDetail } from '@/lib/server/student-learning-service';

export function ContentActivityRunner({ activity }: { activity: StudentContentActivityDetail }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const progressPct = Math.round((activity.stepNumber / Math.max(1, activity.totalSteps)) * 100);

  function handleContinue() {
    setErrorMsg(null);
    startTransition(async () => {
      const res = await completeContentActivityAction(activity.activityId);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }

      if (res.nextActivityId) {
        router.push(`/belajar/${res.unitCode}/${res.nextActivityId}`);
      } else {
        router.push(`/belajar/${res.unitCode}`);
      }
    });
  }

  return (
    <div className="min-h-dvh bg-[var(--paper)] pb-28">
      {/* Header sesi (tanpa navigasi bawah) */}
      <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--surface)]">
        <div className="mx-auto flex w-full max-w-[720px] items-center gap-3 px-4 py-2.5 sm:px-6">
          <Link
            href={`/belajar/${activity.unitCode}`}
            aria-label="Kembali ke detail unit"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[12px] text-[var(--ink-muted)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
          >
            <X size={20} strokeWidth={1.75} aria-hidden="true" />
          </Link>

          <div
            role="progressbar"
            aria-label="Kemajuan unit"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--line)]"
          >
            <div
              className="h-full rounded-full bg-[var(--forest)] transition-[width] duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <span className="tabular-nums shrink-0 text-sm font-semibold text-[var(--ink-muted)]">
            {activity.stepNumber} dari {activity.totalSteps}
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[720px] space-y-5 px-4 pt-6 sm:px-6">
        {errorMsg && <StatusBanner tone="bad">{errorMsg}</StatusBanner>}

        <section className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-8">
          <ActivityContentView
            kind={activity.kind}
            title={activity.title}
            estMinutes={activity.estMinutes}
            contentJson={activity.contentJson}
            videoUrl={activity.videoUrl}
          />
        </section>
      </main>

      {/* Bilah aksi bawah melekat */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--line)] bg-[var(--surface)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-[720px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <span className="truncate text-sm font-medium text-[var(--ink-muted)]">
            {activity.unitCode} · {activity.unitTitle}
          </span>

          <Button
            type="button"
            variant="primary"
            loading={isPending}
            loadingText="Menyimpan..."
            onClick={handleContinue}
          >
            <span>{APP_COPY.session.nextAction}</span>
            <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  );
}
