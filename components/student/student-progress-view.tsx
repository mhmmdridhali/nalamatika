'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { m } from 'framer-motion';
import { AlertCircle, ArrowRight, CheckCircle2, RotateCcw, Sparkles } from 'lucide-react';
import { ContentRenderer } from '@/components/content/content-renderer';
import { StudyDaysStrip, XpBadge } from '@/components/student/study-badges';
import { MasteryShapeIcon } from '@/components/ui/mastery-icons';
import { MasteryIndicatorsRow } from '@/components/ui/mastery-indicators';
import { StatusBanner } from '@/components/ui/status-banner';
import { APP_COPY } from '@/lib/config/copy';
import { MASTERY_LEVEL_META } from '@/lib/mastery/rules';
import type { StudentProgressOverview } from '@/lib/server/progress-service';
import type { StudentRemediationBadge } from '@/lib/server/remediation-service';

type GradeFilter = 'all' | 10 | 11 | 12;

const GRADE_OPTIONS: ReadonlyArray<{ value: GradeFilter; label: string }> = [
  { value: 'all', label: APP_COPY.student.gradeFilterAll },
  { value: 10, label: 'X' },
  { value: 11, label: 'XI' },
  { value: 12, label: 'XII' },
];

export function StudentProgressView({
  overview,
  remediationBadge = {
    unresolvedCount: 0,
    resolvedCount: 0,
    hasActiveSession: false,
    topUnitCode: null,
    topUnitTitle: null,
  },
}: {
  overview: StudentProgressOverview;
  remediationBadge?: StudentRemediationBadge;
}) {
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>('all');

  const filteredUnits = useMemo(
    () =>
      gradeFilter === 'all'
        ? overview.units
        : overview.units.filter((unit) => unit.grade === gradeFilter),
    [overview.units, gradeFilter],
  );

  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[34px]">
          {APP_COPY.progress.title}
        </h1>
        <p className="text-base text-[var(--ink-muted)]">{APP_COPY.progress.subtitle}</p>
      </header>

      {/* Baris atas 2 kolom simetris: Hari belajar & Rekomendasi guru */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        <section
          aria-labelledby="study-days-heading"
          className="flex flex-col justify-between gap-5 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6 lg:col-span-7"
        >
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2
                id="study-days-heading"
                className="font-display text-xl font-bold text-[var(--ink)]"
              >
                {APP_COPY.progress.studyDaysHeading}
              </h2>
              <XpBadge totalXp={overview.totalXp} />
            </div>

            <StudyDaysStrip streak={overview.streak} variant="full" />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-[12px] border border-[var(--line)] bg-[var(--paper)] px-4 py-3">
              <p className="text-xs font-medium text-[var(--ink-muted)]">
                {APP_COPY.progress.totalXpLabel}
              </p>
              <p className="tabular-nums mt-0.5 font-display text-xl font-bold text-[var(--ink)]">
                {overview.totalXp} poin
              </p>
            </div>
            <div className="rounded-[12px] border border-[var(--line)] bg-[var(--paper)] px-4 py-3">
              <p className="text-xs font-medium text-[var(--ink-muted)]">
                {APP_COPY.progress.finishedSessionsLabel}
              </p>
              <p className="tabular-nums mt-0.5 font-display text-xl font-bold text-[var(--ink)]">
                {overview.finishedSessionsCount} sesi
              </p>
            </div>
            <div className="rounded-[12px] border border-[var(--line)] bg-[var(--paper)] px-4 py-3">
              <p className="text-xs font-medium text-[var(--ink-muted)]">
                {APP_COPY.progress.totalDaysLabel}
              </p>
              <p className="tabular-nums mt-0.5 font-display text-xl font-bold text-[var(--ink)]">
                {overview.streak.totalStudyDays} hari
              </p>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="recommendations-heading"
          className="flex flex-col space-y-3 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6 lg:col-span-5"
        >
          <h2
            id="recommendations-heading"
            className="font-display text-xl font-bold text-[var(--ink)]"
          >
            {APP_COPY.progress.recommendationsHeading}
          </h2>

          {overview.activeRecommendations.length === 0 &&
          overview.completedRecommendations.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-[14px] border border-dashed border-[var(--line-strong)] bg-[var(--paper)] px-4 py-6 text-center">
              <Sparkles
                size={20}
                strokeWidth={1.85}
                aria-hidden="true"
                className="text-[var(--berry)]"
              />
              <p className="text-sm text-[var(--ink-muted)]">
                {APP_COPY.progress.recommendationsEmpty}
              </p>
              <Link
                href="/belajar"
                className="inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-[var(--forest)] underline-offset-4 hover:underline"
              >
                <span>Jelajahi peta belajar</span>
                <ArrowRight size={13} strokeWidth={2} aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <div className="space-y-2.5">
              {overview.activeRecommendations.map((rec) => (
                <div
                  key={rec.id}
                  className="flex flex-col gap-3 rounded-[14px] border border-[var(--berry)] bg-[var(--berry-soft)] p-4 sm:flex-row sm:items-center sm:justify-between lg:flex-col lg:items-start xl:flex-row xl:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--berry)]">
                      <Sparkles size={13} strokeWidth={2} aria-hidden="true" />
                      <span>{APP_COPY.student.recommendedBadge}</span>
                    </p>
                    <p className="font-display text-base font-bold text-[var(--ink)]">
                      {rec.unitCode} · {rec.unitTitle}
                      {rec.level ? ` (${MASTERY_LEVEL_META[rec.level].fullLabel})` : ''}
                    </p>
                    {rec.note && <p className="text-sm text-[var(--ink-muted)]">{rec.note}</p>}
                  </div>

                  <Link
                    href={`/belajar?bab=${encodeURIComponent(rec.unitCode)}`}
                    className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-[12px] border border-[var(--berry)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
                  >
                    <span>{APP_COPY.student.recommendedAction}</span>
                    <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                </div>
              ))}

              {overview.completedRecommendations.map((rec) => (
                <div
                  key={rec.id}
                  className="flex items-center justify-between gap-3 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] px-4 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[var(--ink)]">
                      {rec.unitCode} · {rec.unitTitle}
                      {rec.level ? ` (${MASTERY_LEVEL_META[rec.level].fullLabel})` : ''}
                    </p>
                    {rec.note && <p className="text-xs text-[var(--ink-muted)]">{rec.note}</p>}
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--ok)] bg-[var(--ok-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ok)]">
                    <CheckCircle2 size={13} strokeWidth={2} aria-hidden="true" />
                    <span>{APP_COPY.progress.recommendationDoneBadge}</span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Kartu Latihan Remedial */}
      <section
        aria-labelledby="remediation-progress-heading"
        className="flex flex-col justify-between gap-4 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] sm:flex-row sm:items-center sm:p-6"
      >
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <RotateCcw
              size={18}
              strokeWidth={1.9}
              aria-hidden="true"
              className="text-[var(--forest)]"
            />
            <h2
              id="remediation-progress-heading"
              className="font-display text-lg font-bold text-[var(--ink)] sm:text-xl"
            >
              {APP_COPY.remediation.progressCardHeading}
            </h2>
          </div>
          <p className="text-sm text-[var(--ink-muted)]">
            {remediationBadge.unresolvedCount > 0
              ? `${remediationBadge.unresolvedCount} soal masih perlu diulang · ${remediationBadge.resolvedCount} soal berhasil diperbaiki.`
              : remediationBadge.resolvedCount > 0
                ? `Semua ${remediationBadge.resolvedCount} soal yang sempat keliru sudah tuntas diperbaiki!`
                : 'Soal otomatis yang sempat keliru pada kuis akan muncul di sini untuk dilatih ulang.'}
          </p>
        </div>

        <Link
          href="/belajar/remedial"
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-[12px] border border-[var(--forest)] bg-[var(--forest-soft)] px-4 text-sm font-semibold text-[var(--forest)] transition-colors hover:bg-[var(--forest)] hover:text-[var(--on-forest)]"
        >
          <span>{APP_COPY.remediation.progressCardAction}</span>
          <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </section>

      {/* Daftar bab dengan 4 indikator penuh + filter kelas instan */}
      <section aria-labelledby="units-progress-heading" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2
            id="units-progress-heading"
            className="font-display text-xl font-bold text-[var(--ink)]"
          >
            {APP_COPY.progress.unitsHeading}
          </h2>

          {overview.units.length > 0 && (
            <div
              role="group"
              aria-label="Filter kelas kemajuan bab"
              className="inline-flex rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-1"
            >
              {GRADE_OPTIONS.map((opt) => {
                const active = gradeFilter === opt.value;
                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setGradeFilter(opt.value)}
                    className={[
                      'relative min-h-[44px] flex-1 rounded-[9px] px-3 text-xs font-semibold transition-colors sm:flex-none sm:text-sm',
                      active
                        ? 'text-[var(--on-forest)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)]',
                    ].join(' ')}
                  >
                    {active && (
                      <m.span
                        layoutId="progress-grade-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-[9px] bg-[var(--forest)]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-[1]">
                      {opt.value === 'all' ? opt.label : `Kelas ${opt.label}`}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {overview.units.length === 0 ? (
          <div className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 text-sm text-[var(--ink-muted)]">
            {APP_COPY.progress.unitsEmpty}
          </div>
        ) : filteredUnits.length === 0 ? (
          <div className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-6 text-center text-sm text-[var(--ink-muted)]">
            Belum ada bab pada kelas ini.
          </div>
        ) : (
          <div className="space-y-4">
            {filteredUnits.map((unit) => {
              const achievedCount = unit.indicators.filter(
                (i) => i.displayStatus === 'achieved',
              ).length;

              return (
                <article
                  key={unit.id}
                  className="space-y-4 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-0.5">
                      <p className="tabular-nums text-xs font-bold tracking-wide text-[var(--forest)] uppercase">
                        {unit.code} · Kelas{' '}
                        {unit.grade === 10 ? 'X' : unit.grade === 11 ? 'XI' : 'XII'}
                      </p>
                      <h3 className="font-display text-lg font-bold text-[var(--ink)] sm:text-xl">
                        {unit.title}
                      </h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0">
                      <span className="tabular-nums inline-flex min-h-[36px] items-center rounded-full border border-[var(--line)] bg-[var(--paper)] px-3 text-xs font-semibold text-[var(--ink-muted)]">
                        {achievedCount}/4 tercapai
                      </span>

                      <Link
                        href={`/belajar?bab=${encodeURIComponent(unit.code)}`}
                        className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)]"
                      >
                        <span>Buka bab</span>
                        <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
                      </Link>
                    </div>
                  </div>

                  <MasteryIndicatorsRow indicators={unit.indicators} variant="full" />
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Uraian Level 4 yang sudah dinilai guru (permukaan terpadu dipisah garis tipis) */}
      <section
        aria-labelledby="essays-heading"
        className="space-y-4 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6"
      >
        <h2 id="essays-heading" className="font-display text-xl font-bold text-[var(--ink)]">
          {APP_COPY.progress.essaysHeading}
        </h2>

        {overview.pendingEssaysCount > 0 && (
          <StatusBanner tone="info">{APP_COPY.progress.essaysPendingNotice}</StatusBanner>
        )}

        {overview.reviewedEssays.length === 0 ? (
          <p className="text-sm text-[var(--ink-muted)]">{APP_COPY.progress.essaysEmpty}</p>
        ) : (
          <ul className="divide-y divide-[var(--line)]">
            {overview.reviewedEssays.map((essay) => {
              const rubricBadgeStyle =
                essay.reviewScore >= 3
                  ? 'border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ok)]'
                  : essay.reviewScore === 2
                    ? 'border-[var(--forest)] bg-[var(--forest-soft)] text-[var(--forest)]'
                    : 'border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)]';

              return (
                <li key={essay.answerId} className="space-y-3 py-4 first:pt-1 last:pb-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[var(--forest)]">
                      {essay.unitCode} · {MASTERY_LEVEL_META[essay.level].fullLabel}
                    </span>
                    <span
                      className={`tabular-nums inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-semibold ${rubricBadgeStyle}`}
                    >
                      {essay.reviewScore <= 1 ? (
                        <AlertCircle size={13} strokeWidth={2} aria-hidden="true" />
                      ) : (
                        <CheckCircle2 size={13} strokeWidth={2} aria-hidden="true" />
                      )}
                      <span>
                        {APP_COPY.progress.rubricLabels[essay.reviewScore] ??
                          `Skor ${essay.reviewScore}`}
                      </span>
                    </span>
                  </div>

                  <div className="text-sm text-[var(--ink)]">
                    <ContentRenderer document={essay.stem} />
                  </div>

                  {essay.answerText && (
                    <div className="rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-3 text-sm">
                      <p className="text-xs font-semibold text-[var(--ink-muted)]">Jawabanmu</p>
                      <p className="mt-1 whitespace-pre-wrap text-[var(--ink)]">
                        {essay.answerText}
                      </p>
                    </div>
                  )}

                  {essay.reviewComment && (
                    <div className="rounded-[12px] border border-[var(--forest)] bg-[var(--forest-soft)] p-3 text-sm">
                      <p className="text-xs font-semibold text-[var(--forest)]">Komentar guru</p>
                      <p className="mt-1 whitespace-pre-wrap text-[var(--ink)]">
                        {essay.reviewComment}
                      </p>
                    </div>
                  )}

                  <p className="tabular-nums text-xs text-[var(--ink-muted)]">
                    Dinilai pada {essay.formattedDate}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Riwayat sesi (permukaan terpadu dipisah garis tipis) */}
      <section
        aria-labelledby="history-heading"
        className="space-y-4 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6"
      >
        <h2 id="history-heading" className="font-display text-xl font-bold text-[var(--ink)]">
          {APP_COPY.progress.historyHeading}
        </h2>

        {overview.recentAttempts.length === 0 ? (
          <p className="text-sm text-[var(--ink-muted)]">{APP_COPY.progress.historyEmpty}</p>
        ) : (
          <ul className="divide-y divide-[var(--line)]">
            {overview.recentAttempts.map((item) => (
              <li
                key={item.attemptId}
                className="flex flex-col gap-3 py-3.5 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <MasteryShapeIcon
                    level={item.level}
                    status={
                      item.scorePct >= (overview.masteryThreshold ?? 70)
                        ? 'achieved'
                        : 'in_progress'
                    }
                    size={22}
                    className="mt-0.5 shrink-0"
                  />
                  <div className="space-y-0.5">
                    <p className="font-display text-base font-bold text-[var(--ink)]">
                      {item.unitCode} · {item.activityTitle}
                    </p>
                    <p className="tabular-nums text-xs text-[var(--ink-muted)]">
                      {MASTERY_LEVEL_META[item.level].fullLabel} · {item.formattedDate}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <span className="tabular-nums font-display text-lg font-bold text-[var(--forest)]">
                    {Math.round(item.scorePct)}%
                  </span>
                  <Link
                    href={`/belajar/${item.unitCode}/${item.activityId}`}
                    className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[var(--line-strong)] bg-[var(--paper)] px-3.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
                  >
                    Buka sesi
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
