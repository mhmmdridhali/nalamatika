import Link from 'next/link';
import { ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import { ContentRenderer } from '@/components/content/content-renderer';
import { StudyDaysStrip, XpBadge } from '@/components/student/study-badges';
import { MasteryShapeIcon } from '@/components/ui/mastery-icons';
import { MasteryIndicatorsRow } from '@/components/ui/mastery-indicators';
import { StatusBanner } from '@/components/ui/status-banner';
import { APP_COPY } from '@/lib/config/copy';
import { MASTERY_LEVEL_META } from '@/lib/mastery/rules';
import type { StudentProgressOverview } from '@/lib/server/progress-service';

export function StudentProgressView({ overview }: { overview: StudentProgressOverview }) {
  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[34px]">
          {APP_COPY.progress.title}
        </h1>
        <p className="text-base text-[var(--ink-muted)]">{APP_COPY.progress.subtitle}</p>
      </header>

      {/* Ringkasan poin & strip hari belajar 7 hari */}
      <section
        aria-labelledby="study-days-heading"
        className="space-y-5 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="study-days-heading" className="font-display text-xl font-bold text-[var(--ink)]">
            {APP_COPY.progress.studyDaysHeading}
          </h2>
          <XpBadge totalXp={overview.totalXp} />
        </div>

        <StudyDaysStrip streak={overview.streak} variant="full" />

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

      {/* Rekomendasi guru */}
      <section
        aria-labelledby="recommendations-heading"
        className="space-y-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
      >
        <h2
          id="recommendations-heading"
          className="font-display text-xl font-bold text-[var(--ink)]"
        >
          {APP_COPY.progress.recommendationsHeading}
        </h2>

        {overview.activeRecommendations.length === 0 &&
        overview.completedRecommendations.length === 0 ? (
          <p className="text-sm text-[var(--ink-muted)]">
            {APP_COPY.progress.recommendationsEmpty}
          </p>
        ) : (
          <div className="space-y-2.5">
            {overview.activeRecommendations.map((rec) => (
              <div
                key={rec.id}
                className="flex flex-col gap-3 rounded-[14px] border border-[var(--berry)] bg-[var(--berry-soft)] p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--berry)]">
                    <Sparkles size={13} strokeWidth={2} aria-hidden="true" />
                    <span>{APP_COPY.student.recommendedBadge}</span>
                  </p>
                  <p className="font-display text-base font-bold text-[var(--ink)]">
                    {rec.unitCode} · {rec.unitTitle}
                    {rec.level ? ` (${MASTERY_LEVEL_META[rec.level].title})` : ''}
                  </p>
                  {rec.note && <p className="text-sm text-[var(--ink-muted)]">{rec.note}</p>}
                </div>

                <Link
                  href={`/belajar/${rec.unitCode}`}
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
                <div>
                  <p className="font-semibold text-[var(--ink)]">
                    {rec.unitCode} · {rec.unitTitle}
                    {rec.level ? ` (${MASTERY_LEVEL_META[rec.level].title})` : ''}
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

      {/* Daftar unit dengan 4 indikator penuh */}
      <section aria-labelledby="units-progress-heading" className="space-y-3">
        <h2
          id="units-progress-heading"
          className="font-display text-xl font-bold text-[var(--ink)]"
        >
          {APP_COPY.progress.unitsHeading}
        </h2>

        {overview.units.length === 0 ? (
          <div className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 text-sm text-[var(--ink-muted)]">
            {APP_COPY.progress.unitsEmpty}
          </div>
        ) : (
          <div className="space-y-4">
            {overview.units.map((unit) => (
              <article
                key={unit.id}
                className="space-y-4 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="tabular-nums text-xs font-semibold text-[var(--forest)]">
                      {unit.code} · Kelas{' '}
                      {unit.grade === 10 ? 'X' : unit.grade === 11 ? 'XI' : 'XII'}
                    </p>
                    <h3 className="font-display text-lg font-bold text-[var(--ink)]">
                      {unit.title}
                    </h3>
                  </div>

                  <Link
                    href={`/belajar/${unit.code}`}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
                  >
                    <span>Buka unit</span>
                    <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                </div>

                <MasteryIndicatorsRow indicators={unit.indicators} variant="full" />
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Uraian Mastery yang sudah dinilai guru */}
      <section
        aria-labelledby="essays-heading"
        className="space-y-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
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
          <ul className="space-y-3">
            {overview.reviewedEssays.map((essay) => (
              <li
                key={essay.answerId}
                className="space-y-3 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[var(--forest)]">
                    {essay.unitCode} · {MASTERY_LEVEL_META[essay.level].fullLabel}
                  </span>
                  <span className="tabular-nums rounded-full border border-[var(--ok)] bg-[var(--ok-soft)] px-2.5 py-0.5 font-semibold text-[var(--ok)]">
                    {APP_COPY.progress.rubricLabels[essay.reviewScore] ??
                      `Skor ${essay.reviewScore}`}
                  </span>
                </div>

                <div className="text-sm text-[var(--ink)]">
                  <ContentRenderer document={essay.stem} />
                </div>

                {essay.answerText && (
                  <div className="rounded-[10px] border border-[var(--line)] bg-[var(--surface)] p-3 text-sm">
                    <p className="text-xs font-semibold text-[var(--ink-muted)]">Jawabanmu</p>
                    <p className="mt-1 whitespace-pre-wrap text-[var(--ink)]">{essay.answerText}</p>
                  </div>
                )}

                {essay.reviewComment && (
                  <div className="rounded-[10px] border border-[var(--forest)] bg-[var(--forest-soft)] p-3 text-sm">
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
            ))}
          </ul>
        )}
      </section>

      {/* Riwayat sesi */}
      <section
        aria-labelledby="history-heading"
        className="space-y-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
      >
        <h2 id="history-heading" className="font-display text-xl font-bold text-[var(--ink)]">
          {APP_COPY.progress.historyHeading}
        </h2>

        {overview.recentAttempts.length === 0 ? (
          <p className="text-sm text-[var(--ink-muted)]">{APP_COPY.progress.historyEmpty}</p>
        ) : (
          <ul className="space-y-2.5">
            {overview.recentAttempts.map((item) => (
              <li
                key={item.attemptId}
                className="flex flex-col gap-3 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <MasteryShapeIcon
                    level={item.level}
                    status={item.scorePct >= 70 ? 'achieved' : 'in_progress'}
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
                    className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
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
