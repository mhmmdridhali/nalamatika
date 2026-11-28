'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Lock } from 'lucide-react';
import { ActivityContentView } from '@/components/content/activity-content-view';
import { MasteryShapeIcon, type MasteryLevelCode } from '@/components/ui/mastery-icons';
import { APP_COPY } from '@/lib/config/copy';
import type { PublicUnitDetail } from '@/lib/server/public-content-service';

const LEVEL_LABELS: Record<MasteryLevelCode, string> = {
  FND: 'Foundation · Dasar',
  APP: 'Application · Penerapan',
  ADV: 'Advanced · Lanjutan',
  MST: 'Mastery · Penguasaan',
};

export function PublicUnitReader({ unit }: { unit: PublicUnitDetail }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const activities = unit.activities;
  const activeActivity = activities[activeIndex] ?? null;

  const loginUrl = `/masuk?next=${encodeURIComponent(`/unit/${unit.code}`)}`;
  const registerUrl = `/daftar?next=${encodeURIComponent(`/unit/${unit.code}`)}`;

  function handleNextStep() {
    if (activeIndex < activities.length - 1) {
      setActiveIndex((prev) => prev + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  return (
    <div className="space-y-6 pb-28">
      {/* Header unit & tujuan pembelajaran */}
      <section className="space-y-4 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--forest)]">
          <span className="tabular-nums">{unit.code}</span>
          <span>·</span>
          <span>Kelas {unit.grade}</span>
          <span>·</span>
          <span className="tabular-nums">{unit.estMinutes} menit</span>
        </div>

        <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[34px]">
          {unit.title}
        </h1>

        {unit.summary && (
          <p className="max-w-[64ch] text-base leading-[1.6] text-[var(--ink-muted)]">
            {unit.summary}
          </p>
        )}

        {unit.prerequisites.length > 0 && (
          <div className="rounded-[12px] border border-[var(--line)] bg-[var(--paper)] px-4 py-3 text-sm">
            <p className="font-semibold text-[var(--ink)]">
              {APP_COPY.publicCatalog.prerequisitesTitle}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {unit.prerequisites.map((req) =>
                req.isReadablePublicly ? (
                  <Link
                    key={req.id}
                    href={`/unit/${req.code}`}
                    className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--forest)] hover:bg-[var(--forest-soft)]"
                  >
                    {req.code} · {req.title}
                  </Link>
                ) : (
                  <span
                    key={req.id}
                    className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-xs text-[var(--ink-muted)]"
                  >
                    {req.code} · {req.title}
                  </span>
                ),
              )}
            </div>
            <p className="mt-1.5 text-xs text-[var(--ink-muted)]">
              {APP_COPY.publicCatalog.prerequisitesNote}
            </p>
          </div>
        )}

        {unit.learningObjectives.length > 0 && (
          <div className="space-y-2 border-t border-[var(--line)] pt-4">
            <h2 className="font-display text-base font-bold text-[var(--ink)]">
              {APP_COPY.publicCatalog.objectivesTitle}
            </h2>
            <ul className="space-y-1.5 text-sm leading-[1.5] text-[var(--ink)]">
              {unit.learningObjectives.map((obj, idx) => (
                <li key={`obj-${idx}`} className="flex items-start gap-2">
                  <CheckCircle2
                    size={16}
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-[var(--forest)]"
                  />
                  <span>{obj}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Pilihan langkah aktivitas */}
      {activities.length > 0 && (
        <nav aria-label={APP_COPY.publicCatalog.stepsTitle} className="space-y-2">
          <p className="text-sm font-semibold text-[var(--ink-muted)]">
            {APP_COPY.publicCatalog.stepsTitle}
          </p>
          <div className="flex flex-wrap gap-2">
            {activities.map((act, idx) => {
              const isCurrent = idx === activeIndex;
              return (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={[
                    'inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border px-3.5 py-2 text-left text-sm font-semibold transition-colors duration-120',
                    isCurrent
                      ? 'border-[var(--forest)] bg-[var(--forest-soft)] text-[var(--forest)]'
                      : 'border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper)]',
                  ].join(' ')}
                >
                  <span className="tabular-nums text-xs opacity-80">{idx + 1}.</span>
                  <span>{act.title}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Konten aktivitas aktif */}
      {activeActivity ? (
        activeActivity.kind === 'QUIZ' ? (
          <section
            aria-label={activeActivity.title}
            className="space-y-4 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-6 sm:p-8"
          >
            <div className="flex items-center gap-3">
              {activeActivity.level && (
                <MasteryShapeIcon level={activeActivity.level} status="locked" size={28} />
              )}
              <div>
                {activeActivity.level && (
                  <p className="text-xs font-semibold text-[var(--forest)]">
                    {LEVEL_LABELS[activeActivity.level]}
                  </p>
                )}
                <h2 className="font-display text-xl font-bold text-[var(--ink)]">
                  {activeActivity.title}
                </h2>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-4">
              <Lock
                size={18}
                strokeWidth={1.75}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-[var(--forest)]"
              />
              <div className="space-y-1">
                <p className="font-semibold text-[var(--ink)]">
                  {APP_COPY.publicCatalog.quizGateTitle}
                </p>
                <p className="text-sm leading-[1.5] text-[var(--ink-muted)]">
                  {APP_COPY.publicCatalog.quizGateDescription}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href={loginUrl}
                className="inline-flex min-h-[48px] items-center justify-center rounded-[12px] border border-transparent border-b-2 border-b-[var(--forest-press)] bg-[var(--forest)] px-5 py-2.5 text-base font-semibold text-[var(--on-forest)] hover:brightness-95"
              >
                {APP_COPY.publicCatalog.quizGateLogin}
              </Link>
              <Link
                href={registerUrl}
                className="inline-flex min-h-[48px] items-center justify-center rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-5 py-2.5 text-base font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
              >
                {APP_COPY.publicCatalog.quizGateRegister}
              </Link>
            </div>
          </section>
        ) : (
          <section className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-8">
            <ActivityContentView
              kind={activeActivity.kind}
              title={activeActivity.title}
              estMinutes={activeActivity.estMinutes}
              contentJson={activeActivity.contentJson}
              videoUrl={activeActivity.videoUrl}
            />
          </section>
        )
      ) : (
        <div className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-6 text-sm text-[var(--ink-muted)]">
          Aktivitas materi untuk unit ini sedang disusun oleh guru.
        </div>
      )}

      {/* Bilah bawah melekat L3: Lanjut (Design.md L3) */}
      {activities.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--line)] bg-[var(--surface)]/95 backdrop-blur-sm pb-[env(safe-area-inset-bottom)]">
          <div className="mx-auto flex w-full max-w-[720px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <span className="inline-flex items-center gap-2 tabular-nums text-sm font-medium text-[var(--ink-muted)]">
              <BookOpen size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>
                Langkah {activeIndex + 1} dari {activities.length}
              </span>
            </span>

            {activeIndex < activities.length - 1 ? (
              <button
                type="button"
                onClick={handleNextStep}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[12px] border border-transparent border-b-2 border-b-[var(--forest-press)] bg-[var(--forest)] px-6 py-2.5 text-base font-semibold text-[var(--on-forest)] hover:brightness-95 active:translate-y-[1px]"
              >
                <span>{APP_COPY.publicCatalog.nextButton}</span>
                <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />
              </button>
            ) : (
              <Link
                href={loginUrl}
                className="inline-flex min-h-[48px] items-center justify-center rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-5 py-2.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
              >
                {APP_COPY.publicCatalog.quizGateLogin}
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
