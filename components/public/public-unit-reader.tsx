'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Lock,
} from 'lucide-react';
import { NalaMascot } from '@/components/brand/nala-mascot';
import { ActivityContentView } from '@/components/content/activity-content-view';
import { MasteryShapeIcon } from '@/components/ui/mastery-icons';
import { APP_COPY } from '@/lib/config/copy';
import { MASTERY_LEVEL_META } from '@/lib/mastery/rules';
import type { PublicActivityItem, PublicUnitDetail } from '@/lib/server/public-content-service';

function getActivityKindLabel(kind: PublicActivityItem['kind']): string {
  switch (kind) {
    case 'MAT':
      return 'Materi';
    case 'EX':
      return 'Contoh';
    case 'VID':
      return 'Video';
    case 'REF':
      return 'Ringkasan';
    case 'QUIZ':
      return 'Latihan';
  }
}

export function PublicUnitReader({ unit }: { unit: PublicUnitDetail }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [mobileTimelineOpen, setMobileTimelineOpen] = useState(false);

  const activities = unit.activities;
  const activeActivity = activities[activeIndex] ?? null;

  const loginUrl = `/masuk?next=${encodeURIComponent(`/unit/${unit.code}`)}`;
  const registerUrl = `/masuk?mode=daftar&next=${encodeURIComponent(`/unit/${unit.code}`)}`;

  const progressPct =
    activities.length > 1 ? Math.round((activeIndex / (activities.length - 1)) * 100) : 0;

  function selectStep(idx: number) {
    setActiveIndex(idx);
    setMobileTimelineOpen(false);
    const readerTop = document.getElementById('reader-content-top');
    if (readerTop) {
      readerTop.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function renderTimelineList() {
    return (
      <div className="relative pl-1">
        {/* Rel garis vertikal latar & progres aktif */}
        {activities.length > 1 && (
          <div
            aria-hidden="true"
            className="absolute top-6 bottom-6 left-[19px] w-[2px] rounded-full bg-[var(--line)]"
          >
            <div
              style={{ height: `${progressPct}%` }}
              className="w-full rounded-full bg-[var(--forest)] transition-[height] duration-300 ease-[var(--ease-out)]"
            />
          </div>
        )}

        <ol className="relative space-y-1.5">
          {activities.map((act, idx) => {
            const isCurrent = idx === activeIndex;
            const isPassed = idx < activeIndex && act.kind !== 'QUIZ';
            const isQuiz = act.kind === 'QUIZ';
            const levelShort =
              isQuiz && act.level ? MASTERY_LEVEL_META[act.level].shortLabel : null;

            return (
              <li key={act.id}>
                <button
                  type="button"
                  onClick={() => selectStep(idx)}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={[
                    'group flex min-h-[52px] w-full items-start gap-3 rounded-[14px] px-2 py-2.5 text-left transition-all duration-150 ease-[var(--ease-out)]',
                    isCurrent
                      ? 'bg-[var(--forest-soft)]/80 text-[var(--ink)]'
                      : 'hover:bg-[var(--surface-soft)]',
                  ].join(' ')}
                >
                  {/* Simpul timeline */}
                  <span
                    className={[
                      'relative z-10 mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition-all duration-200',
                      isCurrent
                        ? 'border-[var(--forest)] bg-[var(--forest)] text-[var(--on-forest)] ring-4 ring-[var(--forest-soft)]'
                        : isQuiz
                          ? 'border-dashed border-[var(--line-strong)] bg-[var(--paper)] text-[var(--ink-muted)]'
                          : isPassed
                            ? 'border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ok)]'
                            : 'border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink-muted)] group-hover:border-[var(--forest)]',
                    ].join(' ')}
                  >
                    {isQuiz ? (
                      <Lock size={13} strokeWidth={2.1} aria-hidden="true" />
                    ) : isPassed ? (
                      <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                    ) : (
                      <span className="tabular-nums">{idx + 1}</span>
                    )}
                  </span>

                  {/* Label langkah */}
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={[
                          'text-[11px] font-bold tracking-wide uppercase',
                          isCurrent
                            ? 'text-[var(--forest)]'
                            : isQuiz
                              ? 'text-[var(--berry)]'
                              : 'text-[var(--ink-muted)]',
                        ].join(' ')}
                      >
                        {getActivityKindLabel(act.kind)}
                        {levelShort ? ` · ${levelShort}` : ''}
                      </span>

                      <span className="tabular-nums text-[11px] text-[var(--ink-muted)]">
                        · {act.estMinutes} mnt
                      </span>
                    </div>

                    <p
                      className={[
                        'text-sm leading-snug',
                        isCurrent
                          ? 'font-bold text-[var(--ink)]'
                          : 'font-semibold text-[var(--ink)]',
                      ].join(' ')}
                    >
                      {act.title}
                    </p>

                    {isQuiz && (
                      <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                        Terkunci · Masuk akun siswa
                      </p>
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header bab & tujuan pembelajaran (full-width agar judul & ringkasan mengalir rapi) */}
      <section className="space-y-5 rounded-[24px] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] sm:p-7">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[var(--forest)]">
            <span className="rounded-full bg-[var(--forest-soft)] px-2.5 py-0.5 tabular-nums">
              {unit.code}
            </span>
            <span>Kelas {unit.grade === 10 ? 'X' : unit.grade === 11 ? 'XI' : 'XII'}</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock size={13} strokeWidth={2} aria-hidden="true" />
              {unit.estMinutes} menit
            </span>
            {unit.createdByName && (
              <>
                <span>·</span>
                <span className="text-[var(--ink-muted)]">
                  {APP_COPY.contentCms.visibility.createdByPrefix} {unit.createdByName}
                </span>
              </>
            )}
          </div>

          <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[36px]">
            {unit.title}
          </h1>

          {unit.summary && (
            <p className="max-w-[82ch] text-base leading-[1.65] text-[var(--ink-muted)]">
              {unit.summary}
            </p>
          )}
        </div>

        {(unit.prerequisites.length > 0 || unit.learningObjectives.length > 0) && (
          <div className="grid grid-cols-1 gap-4 border-t border-[var(--line)] pt-5 lg:grid-cols-12">
            {unit.prerequisites.length > 0 && (
              <div
                className={[
                  'rounded-[16px] border border-[var(--line)] bg-[var(--paper)] p-4 text-sm',
                  unit.learningObjectives.length > 0 ? 'lg:col-span-5' : 'lg:col-span-12',
                ].join(' ')}
              >
                <p className="font-display text-xs font-bold tracking-wide text-[var(--ink)] uppercase">
                  {APP_COPY.publicCatalog.prerequisitesTitle}
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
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
                <p className="mt-2 text-xs text-[var(--ink-muted)]">
                  {APP_COPY.publicCatalog.prerequisitesNote}
                </p>
              </div>
            )}

            {unit.learningObjectives.length > 0 && (
              <div
                className={[
                  'rounded-[16px] border border-[var(--line)] bg-[var(--paper)] p-4 sm:p-5',
                  unit.prerequisites.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12',
                ].join(' ')}
              >
                <h2 className="font-display text-xs font-bold tracking-wide text-[var(--ink)] uppercase">
                  {APP_COPY.publicCatalog.objectivesTitle}
                </h2>
                <ul
                  className={[
                    'mt-3 grid grid-cols-1 gap-x-6 gap-y-2 text-sm leading-[1.5] text-[var(--ink)]',
                    unit.prerequisites.length === 0 ? 'md:grid-cols-2' : '',
                  ].join(' ')}
                >
                  {unit.learningObjectives.map((obj, idx) => (
                    <li key={`obj-${idx}`} className="flex items-start gap-2">
                      <CheckCircle2
                        size={16}
                        strokeWidth={1.85}
                        aria-hidden="true"
                        className="mt-0.5 shrink-0 text-[var(--forest)]"
                      />
                      <span>{obj}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Layout 2-Kolom: Timeline Vertikal Sticky di Kiri + Area Baca di Kanan */}
      <div
        id="reader-content-top"
        className="grid scroll-mt-20 grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8"
      >
        {/* Kolom Kiri: Timeline Vertikal Sticky */}
        {activities.length > 0 && (
          <aside
            aria-label={APP_COPY.publicCatalog.stepsTitle}
            className="lg:col-span-4 lg:sticky lg:top-[88px]"
          >
            {/* Trigger ringkas di mobile (< 1024px) */}
            <div className="lg:hidden">
              <button
                type="button"
                aria-expanded={mobileTimelineOpen}
                aria-controls="mobile-unit-timeline"
                onClick={() => setMobileTimelineOpen((prev) => !prev)}
                className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-left shadow-[var(--shadow-sm)]"
              >
                <div className="min-w-0">
                  <p className="tabular-nums text-xs font-bold text-[var(--forest)] uppercase">
                    Langkah {activeIndex + 1} dari {activities.length}
                  </p>
                  <p className="truncate text-sm font-bold text-[var(--ink)]">
                    {activeActivity?.title}
                  </p>
                </div>
                <ChevronDown
                  size={18}
                  strokeWidth={2}
                  aria-hidden="true"
                  className={[
                    'shrink-0 text-[var(--ink-muted)] transition-transform duration-200',
                    mobileTimelineOpen ? 'rotate-180' : '',
                  ].join(' ')}
                />
              </button>

              {mobileTimelineOpen && (
                <div
                  id="mobile-unit-timeline"
                  className="animate-nala-pop-in mt-2 rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-3 shadow-[var(--shadow-md)]"
                >
                  {renderTimelineList()}
                </div>
              )}
            </div>

            {/* Panel Timeline Sticky Desktop (>= 1024px) */}
            <div className="hidden rounded-[22px] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--shadow-sm)] lg:block">
              <div className="mb-3 flex items-center justify-between border-b border-[var(--line)] pb-3">
                <h2 className="font-display text-sm font-bold tracking-wide text-[var(--ink)] uppercase">
                  {APP_COPY.publicCatalog.stepsTitle}
                </h2>
                <span className="tabular-nums rounded-full bg-[var(--surface-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--ink-muted)]">
                  {activeIndex + 1}/{activities.length}
                </span>
              </div>

              {renderTimelineList()}
            </div>
          </aside>
        )}

        {/* Kolom Kanan: Konten Baca Aktif + Navigasi Langkah */}
        <div className={activities.length > 0 ? 'space-y-5 lg:col-span-8' : 'lg:col-span-12'}>
          {activeActivity ? (
            <div key={activeActivity.id} className="space-y-5">
              {activeActivity.kind === 'QUIZ' ? (
                <section
                  aria-label={activeActivity.title}
                  className="space-y-5 rounded-[24px] border border-[var(--line)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3.5">
                      {activeActivity.level && (
                        <MasteryShapeIcon level={activeActivity.level} status="locked" size={32} />
                      )}
                      <div>
                        {activeActivity.level && (
                          <p className="text-xs font-bold text-[var(--forest)]">
                            {MASTERY_LEVEL_META[activeActivity.level].fullLabel}
                          </p>
                        )}
                        <h2 className="font-display text-xl font-bold text-[var(--ink)] sm:text-2xl">
                          {activeActivity.title}
                        </h2>
                      </div>
                    </div>

                    <NalaMascot mood="idea" size={96} className="self-start sm:self-center" />
                  </div>

                  <div className="flex items-start gap-3 rounded-[16px] border border-[var(--line)] bg-[var(--paper)] p-4">
                    <Lock
                      size={18}
                      strokeWidth={1.85}
                      aria-hidden="true"
                      className="mt-0.5 shrink-0 text-[var(--forest)]"
                    />
                    <div className="space-y-1">
                      <p className="font-semibold text-[var(--ink)]">
                        {APP_COPY.publicCatalog.quizGateTitle}
                      </p>
                      <p className="text-sm leading-[1.55] text-[var(--ink-muted)]">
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
                <section className="rounded-[24px] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] sm:p-8">
                  <ActivityContentView
                    kind={activeActivity.kind}
                    title={activeActivity.title}
                    estMinutes={activeActivity.estMinutes}
                    contentJson={activeActivity.contentJson}
                    videoUrl={activeActivity.videoUrl}
                  />
                </section>
              )}

              {/* Navigasi langkah di dalam kolom baca */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] px-4 py-3.5 shadow-[var(--shadow-sm)] sm:px-5">
                <div className="flex items-center gap-3">
                  {activeIndex > 0 ? (
                    <button
                      type="button"
                      onClick={() => selectStep(activeIndex - 1)}
                      className="inline-flex min-h-[48px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--surface-soft)]"
                    >
                      <ArrowLeft size={16} strokeWidth={1.85} aria-hidden="true" />
                      <span>Sebelumnya</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-2 tabular-nums text-sm font-medium text-[var(--ink-muted)]">
                      <BookOpen size={16} strokeWidth={1.75} aria-hidden="true" />
                      <span>
                        Langkah {activeIndex + 1} dari {activities.length}
                      </span>
                    </span>
                  )}
                </div>

                {activeIndex < activities.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => selectStep(activeIndex + 1)}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[12px] border border-transparent border-b-2 border-b-[var(--forest-press)] bg-[var(--forest)] px-5 py-2.5 text-sm font-semibold text-[var(--on-forest)] hover:brightness-95 active:translate-y-[1px]"
                  >
                    <span>{APP_COPY.publicCatalog.nextButton}</span>
                    <ArrowRight size={17} strokeWidth={2} aria-hidden="true" />
                  </button>
                ) : (
                  <Link
                    href={loginUrl}
                    className="inline-flex min-h-[48px] items-center justify-center rounded-[12px] border border-transparent border-b-2 border-b-[var(--forest-press)] bg-[var(--forest)] px-5 py-2.5 text-sm font-semibold text-[var(--on-forest)] hover:brightness-95"
                  >
                    Masuk untuk latihan
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-[24px] border border-[var(--line)] bg-[var(--surface)] p-6 text-sm text-[var(--ink-muted)]">
              Aktivitas materi untuk bab ini sedang disusun oleh guru.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
