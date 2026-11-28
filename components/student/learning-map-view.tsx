'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, Check, Clock, Compass, Play, Sparkles } from 'lucide-react';
import { EmptyAxisState } from '@/components/public/empty-axis-state';
import { StudyDaysStrip, XpBadge } from '@/components/student/study-badges';
import { MasteryIndicatorsRow } from '@/components/ui/mastery-indicators';
import { APP_COPY } from '@/lib/config/copy';
import { MASTERY_LEVEL_META, type StudyStreakSummary } from '@/lib/mastery';
import type { StudentRecommendationItem } from '@/lib/server/progress-service';
import type {
  StudentActiveAttemptBanner,
  StudentUnitListItem,
} from '@/lib/server/student-learning-service';

export interface LearningMapViewProps {
  displayName: string;
  teacherName: string | null;
  totalXp: number;
  streak: StudyStreakSummary;
  recommendations: StudentRecommendationItem[];
  activeAttempt: StudentActiveAttemptBanner | null;
  units: StudentUnitListItem[];
}

type GradeFilter = 'all' | 10 | 11 | 12;

const GRADE_OPTIONS: ReadonlyArray<{ value: GradeFilter; label: string }> = [
  { value: 'all', label: APP_COPY.student.gradeFilterAll },
  { value: 10, label: 'X' },
  { value: 11, label: 'XI' },
  { value: 12, label: 'XII' },
];

// Pola gelombang kurva belajar untuk posisi horizontal simpul (persen & offset responsif)
const WAVE_POSITIONS = [14, 48, 82, 48] as const;

function getWavePercent(index: number): number {
  return WAVE_POSITIONS[index % WAVE_POSITIONS.length] ?? 14;
}

function getUnitProgressSummary(
  unit: StudentUnitListItem,
): 'achieved' | 'in_progress' | 'not_started' {
  const achievedCount = unit.indicators.filter((i) => i.progressStatus === 'achieved').length;
  if (achievedCount === unit.indicators.length && achievedCount > 0) return 'achieved';
  if (unit.indicators.some((i) => i.progressStatus !== 'not_started')) return 'in_progress';
  return 'not_started';
}

export function LearningMapView({
  displayName,
  teacherName,
  totalXp,
  streak,
  recommendations,
  activeAttempt,
  units,
}: LearningMapViewProps) {
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>('all');
  const [hoveredUnitId, setHoveredUnitId] = useState<string | null>(null);

  const filteredUnits =
    gradeFilter === 'all' ? units : units.filter((unit) => unit.grade === gradeFilter);

  return (
    <div className="space-y-6">
      {/* Header S1: Halo, poin belajar, & strip hari belajar */}
      <header className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[34px]">
              {APP_COPY.student.greetingPrefix} {displayName}
            </h1>
            <p className="text-sm text-[var(--ink-muted)]">
              {APP_COPY.student.teacherLabel}{' '}
              <strong className="text-[var(--ink)]">
                {teacherName ?? APP_COPY.student.noTeacherLabel}
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <XpBadge totalXp={totalXp} />
            <StudyDaysStrip streak={streak} variant="compact" />
          </div>
        </div>
      </header>

      {/* Banner rekomendasi guru (--berry-soft) */}
      {recommendations.length > 0 && (
        <section aria-label={APP_COPY.student.recommendedBannerTitle} className="space-y-2.5">
          {recommendations.map((rec) => (
            <div
              key={rec.id}
              className="flex flex-col gap-3 rounded-[16px] border border-[var(--berry)] bg-[var(--berry-soft)] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
            >
              <div className="min-w-0 space-y-1">
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--berry)]">
                  <Sparkles size={14} strokeWidth={2} aria-hidden="true" />
                  <span>{APP_COPY.student.recommendedBannerTitle}</span>
                </p>
                <h2 className="font-display text-lg font-bold text-[var(--ink)]">
                  {rec.unitCode} · {rec.unitTitle}
                  {rec.level ? ` (${MASTERY_LEVEL_META[rec.level].title})` : ''}
                </h2>
                {rec.note && <p className="text-sm text-[var(--ink-muted)]">{rec.note}</p>}
              </div>

              <Link
                href={`/belajar/${rec.unitCode}`}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-[12px] border border-[var(--berry)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--ink)] transition-colors duration-120 hover:bg-[var(--paper)] active:translate-y-[1px]"
              >
                <span>{APP_COPY.student.recommendedAction}</span>
                <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>
          ))}
        </section>
      )}

      {/* Kartu lanjutkan sesi in_progress */}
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
        <EmptyAxisState
          title={APP_COPY.student.emptyMapTitle}
          description={APP_COPY.student.emptyMapDescription}
          actionHref="/profil"
          actionLabel="Lihat profil akun"
        />
      ) : (
        <section aria-labelledby="learning-map-heading" className="space-y-5">
          {/* Kontrol segmen filter kelas */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2
              id="learning-map-heading"
              className="font-display text-xl font-bold text-[var(--ink)]"
            >
              Peta belajar ({filteredUnits.length})
            </h2>

            <div
              role="group"
              aria-label="Filter kelas"
              className="inline-flex w-full rounded-[14px] border border-[var(--line)] bg-[var(--surface)] p-1 sm:w-auto"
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
                      'min-h-[44px] flex-1 rounded-[10px] px-3.5 text-sm font-semibold transition-colors duration-120 sm:flex-none',
                      active
                        ? 'bg-[var(--forest)] text-[var(--on-forest)]'
                        : 'text-[var(--ink-muted)] hover:bg-[var(--paper)] hover:text-[var(--ink)]',
                    ].join(' ')}
                  >
                    {opt.value === 'all' ? opt.label : `Kelas ${opt.label}`}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredUnits.length === 0 ? (
            <div className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-6 text-center sm:p-8">
              <p className="font-display text-lg font-bold text-[var(--ink)]">
                {APP_COPY.student.emptyFilterTitle}
              </p>
              <p className="mt-1 text-sm text-[var(--ink-muted)]">
                {APP_COPY.student.emptyFilterDescription}
              </p>
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => setGradeFilter('all')}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
                >
                  Tampilkan semua kelas
                </button>
              </div>
            </div>
          ) : (
            /* Peta belajar kurva interaktif */
            <ol className="relative space-y-0">
              {filteredUnits.map((unit, idx) => {
                const state = getUnitProgressSummary(unit);
                const isLast = idx === filteredUnits.length - 1;
                const xStart = getWavePercent(idx);
                const xEnd = getWavePercent(idx + 1);
                const isHovered = hoveredUnitId === unit.id;
                const prereqText =
                  unit.unmetPrerequisiteCodes.length > 0
                    ? `Sebaiknya pelajari ${unit.unmetPrerequisiteCodes.join(', ')} dulu`
                    : unit.prerequisiteCodes.length > 0
                      ? `Prasyarat terpenuhi (${unit.prerequisiteCodes.join(', ')})`
                      : null;

                return (
                  <li key={unit.id} className="relative">
                    <div className="flex items-stretch gap-3 sm:gap-5">
                      {/* Rel kurva SVG & simpul unit */}
                      <div className="flex w-[68px] shrink-0 flex-col items-center sm:w-[96px]">
                        <Link
                          href={`/belajar/${unit.code}`}
                          aria-label={`Buka unit ${unit.code}: ${unit.title}`}
                          onMouseEnter={() => setHoveredUnitId(unit.id)}
                          onMouseLeave={() => setHoveredUnitId(null)}
                          style={{
                            transform: `translateX(${((xStart - 48) / 34) * 10}px)`,
                          }}
                          className={[
                            'relative z-10 flex h-12 w-12 items-center justify-center rounded-full border-2 font-display text-xs font-extrabold transition-all duration-120 active:scale-95',
                            unit.isRecommended
                              ? 'border-[var(--berry)] bg-[var(--berry-soft)] text-[var(--ink)] ring-4 ring-[var(--berry-soft)]'
                              : state === 'achieved'
                                ? 'border-[var(--forest)] bg-[var(--forest)] text-[var(--on-forest)]'
                                : state === 'in_progress'
                                  ? 'border-[var(--forest)] bg-[var(--forest-soft)] text-[var(--forest)]'
                                  : 'border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)]',
                            isHovered ? 'scale-105' : '',
                          ].join(' ')}
                        >
                          {state === 'achieved' ? (
                            <Check size={20} strokeWidth={2.5} aria-hidden="true" />
                          ) : (
                            <span className="tabular-nums">
                              {unit.code.split('-')[1] ?? unit.code}
                            </span>
                          )}
                        </Link>

                        {!isLast && (
                          <svg
                            viewBox="0 0 100 44"
                            preserveAspectRatio="none"
                            aria-hidden="true"
                            className="h-11 w-full"
                            fill="none"
                          >
                            <path
                              d={`M ${xStart} 0 C ${xStart} 22, ${xEnd} 22, ${xEnd} 44`}
                              stroke={
                                state === 'achieved' || isHovered
                                  ? 'var(--forest)'
                                  : 'var(--line-strong)'
                              }
                              strokeWidth={state === 'achieved' || isHovered ? '3' : '2'}
                              strokeDasharray={state === 'achieved' ? undefined : '5 4'}
                              strokeLinecap="round"
                            />
                          </svg>
                        )}
                      </div>

                      {/* Kartu unit pada simpul kurva */}
                      <div className={!isLast ? 'min-w-0 flex-1 pb-4' : 'min-w-0 flex-1'}>
                        <Link
                          href={`/belajar/${unit.code}`}
                          onMouseEnter={() => setHoveredUnitId(unit.id)}
                          onMouseLeave={() => setHoveredUnitId(null)}
                          className={[
                            'group flex flex-col justify-between gap-3 rounded-[16px] border bg-[var(--surface)] p-4 transition-all duration-120 hover:-translate-y-0.5 sm:p-5',
                            unit.isRecommended
                              ? 'border-[var(--berry)]'
                              : isHovered
                                ? 'border-[var(--forest)]'
                                : 'border-[var(--line)] hover:border-[var(--forest)]',
                          ].join(' ')}
                        >
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="tabular-nums text-[var(--forest)]">
                                  {unit.code} · Kelas{' '}
                                  {unit.grade === 10 ? 'X' : unit.grade === 11 ? 'XI' : 'XII'}
                                </span>
                                {unit.isRecommended && (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-[var(--berry)] bg-[var(--berry-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--ink)]">
                                    <Sparkles
                                      size={11}
                                      strokeWidth={2}
                                      aria-hidden="true"
                                      className="text-[var(--berry)]"
                                    />
                                    <span>{APP_COPY.student.recommendedBadge}</span>
                                  </span>
                                )}
                              </div>

                              <span className="inline-flex items-center gap-1 tabular-nums text-[var(--ink-muted)]">
                                <Clock size={14} strokeWidth={1.75} aria-hidden="true" />
                                <span>{unit.estMinutes} menit</span>
                              </span>
                            </div>

                            <h3 className="font-display text-lg leading-[1.25] font-bold text-[var(--ink)] group-hover:text-[var(--forest)]">
                              {unit.title}
                            </h3>

                            {unit.summary && (
                              <p className="line-clamp-2 text-sm text-[var(--ink-muted)]">
                                {unit.summary}
                              </p>
                            )}

                            {prereqText && (
                              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-muted)]">
                                <Compass size={13} strokeWidth={1.75} aria-hidden="true" />
                                <span>{prereqText}</span>
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-3">
                            <MasteryIndicatorsRow indicators={unit.indicators} variant="mini" />

                            <span className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--forest)]">
                              <span>Buka unit</span>
                              <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
                            </span>
                          </div>
                        </Link>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      )}
    </div>
  );
}
