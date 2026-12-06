'use client';

import Link from 'next/link';
import { useState } from 'react';
import { m } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  FileCheck2,
  ListChecks,
  Lock,
  Play,
  PlayCircle,
  RotateCcw,
  Sparkles,
  Unlock,
} from 'lucide-react';
import { MasteryShapeIcon } from '@/components/ui/mastery-icons';
import { MasteryIndicatorsRow } from '@/components/ui/mastery-indicators';
import { APP_COPY } from '@/lib/config/copy';
import { MASTERY_LEVEL_META, type MasteryLevelCode } from '@/lib/mastery/rules';
import type { ActivityKind, StudentUnitDetail } from '@/lib/server/student-learning-service';

function getActivityIcon(kind: ActivityKind) {
  switch (kind) {
    case 'MAT':
      return BookOpen;
    case 'EX':
      return FileCheck2;
    case 'VID':
      return PlayCircle;
    case 'QUIZ':
      return ListChecks;
    case 'REF':
      return Sparkles;
  }
}

function getKindLabel(kind: ActivityKind, level: MasteryLevelCode | null): string {
  if (kind === 'QUIZ' && level) {
    return MASTERY_LEVEL_META[level].fullLabel;
  }
  switch (kind) {
    case 'MAT':
      return 'Materi inti';
    case 'EX':
      return 'Contoh terbimbing';
    case 'VID':
      return 'Video penjelasan';
    case 'REF':
      return 'Refleksi';
    case 'QUIZ':
      return 'Latihan soal';
  }
}

export interface StudentUnitDetailContentProps {
  unit: StudentUnitDetail;
  inDrawer?: boolean;
  activeActivityId?: string;
  onSelectActivity?: () => void;
  onSelectUnitCode?: (code: string) => void;
}

export function StudentUnitDetailContent({
  unit,
  inDrawer = false,
  activeActivityId,
  onSelectActivity,
  onSelectUnitCode,
}: StudentUnitDetailContentProps) {
  const [activeTab, setActiveTab] = useState<'steps' | 'info'>('steps');
  const completedSteps = unit.activities.filter((a) => a.completed).length;

  const stepsBlock = (
    <section aria-labelledby="unit-steps-heading" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2
          id="unit-steps-heading"
          className="font-display text-base font-bold text-[var(--ink)] sm:text-lg"
        >
          {APP_COPY.student.unitDetail.stepsHeading}
        </h2>
        {unit.activities.length > 0 && (
          <span className="tabular-nums text-xs font-semibold text-[var(--ink-muted)]">
            {completedSteps}/{unit.activities.length} selesai
          </span>
        )}
      </div>

      {unit.activities.length === 0 ? (
        <div className="rounded-[16px] border border-[var(--line)] bg-[var(--paper)] p-5 text-sm text-[var(--ink-muted)]">
          Belum ada aktivitas yang diterbitkan pada bab ini.
        </div>
      ) : (
        <div className="rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5">
          <ol className="space-y-0">
            {unit.activities.map((step, index) => {
              const Icon = getActivityIcon(step.kind);
              const isLast = index === unit.activities.length - 1;
              const isNext = !step.locked && step.id === unit.nextActivityId;
              const isPrimaryAction = isNext || step.hasInProgressAttempt;
              const href = `/belajar/${unit.code}/${step.id}`;
              const actionLabel = step.hasInProgressAttempt
                ? APP_COPY.student.unitDetail.continueAction
                : step.completed
                  ? APP_COPY.student.unitDetail.repeatAction
                  : isNext
                    ? APP_COPY.student.unitDetail.continueAction
                    : APP_COPY.student.unitDetail.startAction;

              return (
                <li
                  key={step.id}
                  data-activity-id={step.id}
                  data-level={step.level ?? undefined}
                  className="flex items-stretch gap-3"
                >
                  {/* Jalur simpul vertikal & garis titik-titik */}
                  <div className="flex w-10 shrink-0 flex-col items-center sm:w-11">
                    <div
                      className={[
                        'relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 transition-colors sm:h-11 sm:w-11',
                        step.locked
                          ? 'border-dashed border-[var(--line-strong)] bg-[var(--paper)] text-[var(--ink-muted)]'
                          : isNext
                            ? 'border-[var(--forest)] bg-[var(--forest)] text-[var(--on-forest)] ring-4 ring-[var(--forest-soft)]'
                            : step.completed
                              ? 'border-[var(--forest)] bg-[var(--forest)] text-[var(--on-forest)]'
                              : 'border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)]',
                      ].join(' ')}
                    >
                      {step.completed && !isNext ? (
                        <Check size={17} strokeWidth={2.5} aria-hidden="true" />
                      ) : isNext ? (
                        <Play
                          size={16}
                          fill="currentColor"
                          aria-hidden="true"
                          className="translate-x-[1px]"
                        />
                      ) : step.kind === 'QUIZ' && step.level ? (
                        <MasteryShapeIcon
                          level={step.level}
                          status={
                            step.indicatorStatus ??
                            (step.locked
                              ? 'locked'
                              : step.hasInProgressAttempt
                                ? 'in_progress'
                                : 'not_started')
                          }
                          reason={step.lockReason}
                          size={17}
                        />
                      ) : (
                        <Icon size={16} strokeWidth={1.85} aria-hidden="true" />
                      )}
                    </div>

                    {!isLast && (
                      <div
                        aria-hidden="true"
                        className={[
                          'my-1 w-0 flex-1 border-l-2',
                          step.completed
                            ? 'border-[var(--forest)]'
                            : 'border-dotted border-[var(--line-strong)]',
                        ].join(' ')}
                      />
                    )}
                  </div>

                  {/* Baris horizontal sejajar: teks di kiri, tombol compact kanan */}
                  <div
                    className={[
                      'flex min-w-0 flex-1 flex-row items-center justify-between gap-2.5 sm:gap-4',
                      !isLast ? 'pb-5' : '',
                    ].join(' ')}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-muted)] sm:text-xs">
                        <span className="tabular-nums text-[var(--forest)]">
                          Langkah {index + 1}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{getKindLabel(step.kind, step.level)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{step.estMinutes} mnt</span>
                      </div>

                      <h3 className="font-display text-sm leading-snug font-bold text-[var(--ink)] sm:text-base">
                        {step.title}
                      </h3>

                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] sm:text-xs">
                        {step.locked ? (
                          <span className="inline-flex items-center gap-1 font-medium text-[var(--ink-muted)]">
                            <Lock size={11} strokeWidth={2} aria-hidden="true" />
                            <span>
                              {APP_COPY.student.unitDetail.lockedStatus}
                              {step.lockReason ? ` · ${step.lockReason}` : ''}
                            </span>
                          </span>
                        ) : step.hasInProgressAttempt ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--forest-soft)] px-2 py-0.5 font-semibold text-[var(--forest)]">
                            {APP_COPY.student.unitDetail.inProgressStatus}
                          </span>
                        ) : step.indicatorStatus === 'achieved' ||
                          (step.kind !== 'QUIZ' && step.completed) ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ok-soft)] px-2 py-0.5 font-semibold text-[var(--ok)]">
                            <CheckCircle2 size={11} strokeWidth={2} aria-hidden="true" />
                            <span>
                              {step.kind === 'QUIZ'
                                ? APP_COPY.student.unitDetail.achievedStatus
                                : APP_COPY.student.unitDetail.completedStatus}
                              {step.bestScorePct !== null
                                ? ` · ${Math.round(step.bestScorePct)}%`
                                : ''}
                            </span>
                          </span>
                        ) : step.completed && step.bestScorePct !== null ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--forest-soft)] px-2 py-0.5 font-semibold text-[var(--forest)]">
                            <span>
                              {APP_COPY.student.unitDetail.inProgressStatus} ·{' '}
                              {Math.round(step.bestScorePct)}%
                            </span>
                          </span>
                        ) : (
                          <span className="text-[var(--ink-muted)]">
                            {APP_COPY.student.unitDetail.notStartedStatus}
                          </span>
                        )}

                        {activeActivityId === step.id && (
                          <span className="inline-flex items-center rounded-full border border-[var(--forest)]/40 bg-[var(--forest-soft)] px-2 py-0.5 font-bold text-[var(--forest)]">
                            Sedang dibuka
                          </span>
                        )}

                        {!step.locked && step.unlockedByTeacher && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--forest)] bg-[var(--forest-soft)] px-2 py-0.5 font-semibold text-[var(--forest)]">
                            <Unlock size={10} strokeWidth={2} aria-hidden="true" />
                            <span>{APP_COPY.student.unitDetail.unlockedByTeacherBadge}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Tombol aksi kanan: Ikon compact di mobile, Label + Ikon di desktop */}
                    <div className="shrink-0">
                      {step.locked ? (
                        <>
                          <button
                            type="button"
                            disabled
                            aria-disabled="true"
                            aria-label={`${step.title} terkunci`}
                            className="inline-flex h-11 w-11 cursor-not-allowed items-center justify-center rounded-[12px] border border-[var(--line)] bg-[var(--paper)] text-[var(--ink-muted)] opacity-70 sm:hidden"
                          >
                            <Lock size={16} strokeWidth={1.85} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled
                            aria-disabled="true"
                            className="hidden min-h-[44px] cursor-not-allowed items-center justify-center gap-1.5 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-muted)] opacity-75 sm:inline-flex"
                          >
                            <Lock size={14} strokeWidth={1.75} aria-hidden="true" />
                            <span>{APP_COPY.student.unitDetail.lockedStatus}</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <Link
                            href={href}
                            prefetch={false}
                            onClick={() => onSelectActivity?.()}
                            aria-label={`${actionLabel}: ${step.title}`}
                            title={actionLabel}
                            className={[
                              'inline-flex h-11 w-11 items-center justify-center rounded-[12px] transition-[transform,filter,background-color] duration-120 active:scale-95 sm:hidden',
                              isPrimaryAction
                                ? 'border border-transparent border-b-2 border-b-[var(--forest-press)] bg-[var(--forest)] text-[var(--on-forest)] hover:brightness-95'
                                : 'border border-[var(--line-strong)] bg-[var(--paper)] text-[var(--ink)] hover:bg-[var(--forest-soft)]',
                            ].join(' ')}
                          >
                            {step.completed && !isPrimaryAction ? (
                              <RotateCcw size={17} strokeWidth={1.9} aria-hidden="true" />
                            ) : (
                              <Play
                                size={17}
                                strokeWidth={1.9}
                                fill={isPrimaryAction ? 'currentColor' : 'none'}
                                aria-hidden="true"
                                className="translate-x-[1px]"
                              />
                            )}
                          </Link>

                          <Link
                            href={href}
                            prefetch={false}
                            onClick={() => onSelectActivity?.()}
                            className={[
                              'hidden min-h-[44px] items-center justify-center gap-1.5 rounded-[12px] px-4 py-2 text-sm font-semibold transition-[transform,filter,background-color] duration-120 active:translate-y-[1px] sm:inline-flex',
                              isPrimaryAction
                                ? 'border border-transparent border-b-2 border-b-[var(--forest-press)] bg-[var(--forest)] text-[var(--on-forest)] hover:brightness-95'
                                : 'border border-[var(--line-strong)] bg-[var(--paper)] text-[var(--ink)] hover:bg-[var(--forest-soft)]',
                            ].join(' ')}
                          >
                            <span>{actionLabel}</span>
                            <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
                          </Link>
                        </>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );

  const infoAndIndicatorsBlock = (
    <div className="space-y-6">
      {!inDrawer && unit.activeRecommendation && (
        <div
          role="note"
          className="flex items-start gap-3 rounded-[16px] border border-[var(--berry)] bg-[var(--berry-soft)] p-4 sm:px-5"
        >
          <Sparkles
            size={18}
            strokeWidth={2}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-[var(--berry)]"
          />
          <div className="space-y-0.5 text-sm">
            <p className="font-semibold text-[var(--ink)]">
              {APP_COPY.student.recommendedBannerTitle}
              {unit.activeRecommendation.level
                ? ` · ${MASTERY_LEVEL_META[unit.activeRecommendation.level].fullLabel}`
                : ''}
            </p>
            {unit.activeRecommendation.note && (
              <p className="text-[var(--ink-muted)]">{unit.activeRecommendation.note}</p>
            )}
          </div>
        </div>
      )}

      {/* Empat indikator penguasaan */}
      <section aria-labelledby="unit-indicators-heading" className="space-y-3">
        <h2
          id="unit-indicators-heading"
          className="font-display text-base font-bold text-[var(--ink)] sm:text-lg"
        >
          {APP_COPY.student.unitDetail.indicatorTitle}
        </h2>
        <MasteryIndicatorsRow
          indicators={unit.indicators}
          variant="full"
          columns={inDrawer ? 2 : 4}
        />
      </section>

      {/* Ringkasan & Tujuan Bab */}
      <section className="space-y-4 rounded-[16px] border border-[var(--line)] bg-[var(--paper)] p-4 sm:p-5">
        {!inDrawer && (
          <>
            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[var(--forest)]">
              <span className="tabular-nums">{unit.code}</span>
              <span aria-hidden="true">·</span>
              <span>Kelas {unit.grade === 10 ? 'X' : unit.grade === 11 ? 'XI' : 'XII'}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums inline-flex items-center gap-1 text-[var(--ink-muted)]">
                <Clock size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>{unit.estMinutes} menit</span>
              </span>
            </div>

            <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[34px]">
              {unit.title}
            </h1>
          </>
        )}

        {unit.summary && (
          <p className="max-w-[66ch] text-sm leading-[1.6] text-[var(--ink-muted)] sm:text-base">
            {unit.summary}
          </p>
        )}

        {unit.prerequisites.length > 0 && (
          <div className="rounded-[12px] border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm">
            <p className="font-semibold text-[var(--ink)]">Sebaiknya pelajari dulu</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {unit.prerequisites.map((req) =>
                onSelectUnitCode ? (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => onSelectUnitCode(req.code)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--paper)] px-3 text-xs font-semibold text-[var(--forest)] transition-colors hover:bg-[var(--forest-soft)]"
                  >
                    {req.achieved && (
                      <CheckCircle2
                        size={14}
                        strokeWidth={2}
                        aria-hidden="true"
                        className="text-[var(--ok)]"
                      />
                    )}
                    <span>
                      {req.code} · {req.title}
                    </span>
                  </button>
                ) : (
                  <Link
                    key={req.id}
                    href={`/belajar?bab=${encodeURIComponent(req.code)}`}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--paper)] px-3 text-xs font-semibold text-[var(--forest)] transition-colors hover:bg-[var(--forest-soft)]"
                  >
                    {req.achieved && (
                      <CheckCircle2
                        size={14}
                        strokeWidth={2}
                        aria-hidden="true"
                        className="text-[var(--ok)]"
                      />
                    )}
                    <span>
                      {req.code} · {req.title}
                    </span>
                  </Link>
                ),
              )}
            </div>
            <p className="mt-1.5 text-xs text-[var(--ink-muted)]">
              {APP_COPY.student.unitDetail.prerequisitesNote}
            </p>
          </div>
        )}

        {unit.learningObjectives.length > 0 && (
          <div className="space-y-2 border-t border-[var(--line)] pt-4">
            <h2 className="font-display text-base font-bold text-[var(--ink)] sm:text-lg">
              {APP_COPY.publicCatalog.objectivesTitle}
            </h2>
            <ul className="space-y-1.5 text-sm leading-[1.55] text-[var(--ink)]">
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
    </div>
  );

  if (inDrawer) {
    return (
      <div className="space-y-5">
        {/* Bar Kontrol Tab + Indikator Mini Ringkas */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Bagian detail bab"
            className="inline-flex rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-1"
          >
            {(
              [
                { key: 'steps', label: 'Alur Belajar' },
                { key: 'info', label: 'Info & Level' },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.key)}
                  className={[
                    'relative min-h-[44px] rounded-[9px] px-3.5 text-xs font-bold transition-colors sm:text-sm',
                    active
                      ? 'text-[var(--on-forest)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]',
                  ].join(' ')}
                >
                  {active && (
                    <m.span
                      layoutId="drawer-unit-tab-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-[9px] bg-[var(--forest)]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-[1]">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <MasteryIndicatorsRow indicators={unit.indicators} variant="mini" />
        </div>

        {/* Strip Disarankan Guru statis & simetris untuk semua tab Drawer */}
        {unit.activeRecommendation && (
          <div
            role="note"
            className="flex items-start gap-2.5 rounded-[12px] border border-[var(--berry)]/55 bg-[var(--berry-soft)] px-3.5 py-2.5 text-xs sm:text-sm"
          >
            <Sparkles
              size={15}
              strokeWidth={2}
              aria-hidden="true"
              className="mt-0.5 shrink-0 text-[var(--berry)]"
            />
            <div className="min-w-0 space-y-0.5">
              <p className="font-semibold text-[var(--ink)]">
                {APP_COPY.student.recommendedBannerTitle}
                {unit.activeRecommendation.level
                  ? ` · ${MASTERY_LEVEL_META[unit.activeRecommendation.level].fullLabel}`
                  : ''}
              </p>
              {unit.activeRecommendation.note && (
                <p className="text-xs text-[var(--ink-muted)]">{unit.activeRecommendation.note}</p>
              )}
            </div>
          </div>
        )}

        {activeTab === 'steps' ? stepsBlock : infoAndIndicatorsBlock}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {infoAndIndicatorsBlock}
      {stepsBlock}
    </div>
  );
}

export function StudentUnitDetailView({ unit }: { unit: StudentUnitDetail }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/belajar"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
        >
          <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>{APP_COPY.student.backToLearnMap}</span>
        </Link>
      </div>

      <StudentUnitDetailContent unit={unit} />
    </div>
  );
}
