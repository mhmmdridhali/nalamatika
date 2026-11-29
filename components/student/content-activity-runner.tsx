'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Compass,
  FileCheck2,
  PlayCircle,
  Sparkles,
  X,
} from 'lucide-react';
import { NalaMascot } from '@/components/brand/nala-mascot';
import { ActivityContentView } from '@/components/content/activity-content-view';
import { Button } from '@/components/ui/button';
import { StatusBanner } from '@/components/ui/status-banner';
import { completeContentActivityAction } from '@/lib/actions/session';
import { APP_COPY } from '@/lib/config/copy';
import type { StudentContentActivityDetail } from '@/lib/server/student-learning-service';

const KIND_META: Record<
  StudentContentActivityDetail['kind'],
  { label: string; Icon: typeof BookOpen }
> = {
  MAT: { label: 'Materi inti', Icon: BookOpen },
  EX: { label: 'Contoh terbimbing', Icon: FileCheck2 },
  VID: { label: 'Video penjelasan', Icon: PlayCircle },
  REF: { label: 'Refleksi', Icon: Sparkles },
};

export function ContentActivityRunner({ activity }: { activity: StudentContentActivityDetail }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const totalSteps = Math.max(1, activity.totalSteps);
  const progressPct = Math.round((activity.stepNumber / totalSteps) * 100);
  const kindMeta = KIND_META[activity.kind];
  const KindIcon = kindMeta.Icon;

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
        router.push(`/belajar?bab=${encodeURIComponent(res.unitCode)}`);
      }
    });
  }

  return (
    <div className="min-h-dvh bg-[var(--paper)] pb-28">
      {/* Header fokus dengan bilah progres bersegmen per langkah */}
      <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--surface)]/95 backdrop-blur-md">
        <div className="mx-auto w-full max-w-[720px] space-y-2 px-4 py-2.5 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <Link
                href={`/belajar?bab=${encodeURIComponent(activity.unitCode)}`}
                aria-label="Kembali ke detail bab"
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[12px] border border-[var(--line)] bg-[var(--paper)] text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-soft)] hover:text-[var(--ink)]"
              >
                <X size={20} strokeWidth={1.75} aria-hidden="true" />
              </Link>
              <span className="truncate font-display text-sm font-bold text-[var(--ink)] sm:text-base">
                {activity.title}
              </span>
            </div>

            <span className="tabular-nums shrink-0 text-xs font-semibold text-[var(--ink-muted)] sm:text-sm">
              {activity.stepNumber} / {totalSteps}
            </span>
          </div>

          <div
            role="progressbar"
            aria-label="Kemajuan bab"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="flex items-center gap-1"
          >
            {Array.from({ length: totalSteps }).map((_, idx) => {
              const filled = idx < activity.stepNumber;
              return (
                <span
                  key={`seg-${idx}`}
                  className={[
                    'h-1.5 flex-1 rounded-full transition-colors duration-300',
                    filled ? 'bg-[var(--forest)]' : 'bg-[var(--line)]',
                  ].join(' ')}
                />
              );
            })}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[720px] space-y-4 px-4 pt-5 sm:px-6">
        {errorMsg && <StatusBanner tone="bad">{errorMsg}</StatusBanner>}

        {/* Strip konteks langkah & pengantar ringkas */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[var(--line)] bg-[var(--surface)] px-4 py-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--forest-soft)] px-3 py-1 text-xs font-bold text-[var(--forest)]">
            <KindIcon size={14} strokeWidth={2} aria-hidden="true" />
            <span>{kindMeta.label}</span>
          </span>
          <span className="tabular-nums text-xs font-semibold text-[var(--ink-muted)]">
            Langkah {activity.stepNumber} dari {totalSteps}
          </span>
        </div>

        <div className="flex items-center gap-3 rounded-[16px] border border-[var(--line)] bg-[var(--gold-soft)]/50 px-4 py-3">
          <NalaMascot
            mood="happy"
            size={44}
            animated={false}
            className="hidden shrink-0 sm:block"
          />
          <div className="min-w-0 space-y-0.5 text-xs sm:text-sm">
            <p className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink)]">
              <Compass
                size={14}
                strokeWidth={2}
                aria-hidden="true"
                className="text-[var(--forest)]"
              />
              <span>
                Bab {activity.unitCode} · {activity.unitTitle}
              </span>
            </p>
            <p className="text-[var(--ink-muted)]">
              Pahami bagian ini dulu sebelum lanjut ke langkah berikutnya.
            </p>
          </div>
        </div>

        <section className="animate-nala-reveal rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] sm:p-8">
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
        <div className="mx-auto flex w-full max-w-[720px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            href={`/belajar?bab=${encodeURIComponent(activity.unitCode)}`}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--paper)] px-4 text-sm font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)] active:translate-y-[1px]"
          >
            <ArrowLeft size={16} strokeWidth={1.85} aria-hidden="true" />
            <span>Peta bab</span>
          </Link>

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
