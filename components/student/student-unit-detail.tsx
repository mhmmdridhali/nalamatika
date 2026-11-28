import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  FileCheck2,
  ListChecks,
  Lock,
  PlayCircle,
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

      {unit.activeRecommendation && (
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

      {/* Ringkasan unit */}
      <section className="space-y-4 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[var(--forest)]">
          <span className="tabular-nums">{unit.code}</span>
          <span aria-hidden="true">·</span>
          <span>Kelas {unit.grade === 10 ? 'X' : unit.grade === 11 ? 'XI' : 'XII'}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 tabular-nums text-[var(--ink-muted)]">
            <Clock size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>{unit.estMinutes} menit</span>
          </span>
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
            <p className="font-semibold text-[var(--ink)]">Sebaiknya pelajari dulu</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {unit.prerequisites.map((req) => (
                <Link
                  key={req.id}
                  href={`/belajar/${req.code}`}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--forest)] hover:bg-[var(--forest-soft)]"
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
              ))}
            </div>
            <p className="mt-1.5 text-xs text-[var(--ink-muted)]">
              {APP_COPY.student.unitDetail.prerequisitesNote}
            </p>
          </div>
        )}

        {unit.learningObjectives.length > 0 && (
          <div className="space-y-2 border-t border-[var(--line)] pt-4">
            <h2 className="font-display text-lg font-bold text-[var(--ink)]">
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

      {/* Empat indikator penguasaan varian penuh (Design.md bagian 3) */}
      <section
        aria-labelledby="unit-indicators-heading"
        className="space-y-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5"
      >
        <h2
          id="unit-indicators-heading"
          className="font-display text-lg font-bold text-[var(--ink)]"
        >
          {APP_COPY.student.unitDetail.indicatorTitle}
        </h2>
        <MasteryIndicatorsRow indicators={unit.indicators} variant="full" />
      </section>

      {/* Jalur langkah vertikal aktivitas */}
      <section aria-labelledby="unit-steps-heading" className="space-y-3">
        <h2 id="unit-steps-heading" className="font-display text-xl font-bold text-[var(--ink)]">
          {APP_COPY.student.unitDetail.stepsHeading}
        </h2>

        {unit.activities.length === 0 ? (
          <div className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-6 text-sm text-[var(--ink-muted)]">
            Belum ada aktivitas yang diterbitkan pada unit ini.
          </div>
        ) : (
          <ol className="space-y-3">
            {unit.activities.map((step, index) => {
              const Icon = getActivityIcon(step.kind);
              const isNext = !step.locked && step.id === unit.nextActivityId;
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
                  className={[
                    'flex flex-col gap-3 rounded-[16px] border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5',
                    step.locked
                      ? 'border-dashed border-[var(--line-strong)] bg-[var(--paper)]'
                      : isNext
                        ? 'border-[var(--forest)] bg-[var(--surface)]'
                        : 'border-[var(--line)] bg-[var(--surface)]',
                  ].join(' ')}
                >
                  <div className="flex min-w-0 items-start gap-3.5">
                    <div
                      className={[
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-full border',
                        step.locked
                          ? 'border-dashed border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink-muted)]'
                          : step.completed
                            ? 'border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ok)]'
                            : isNext
                              ? 'border-[var(--forest)] bg-[var(--forest-soft)] text-[var(--forest)]'
                              : 'border-[var(--line)] bg-[var(--paper)] text-[var(--ink-muted)]',
                      ].join(' ')}
                    >
                      {step.kind === 'QUIZ' && step.level ? (
                        <MasteryShapeIcon
                          level={step.level}
                          status={
                            step.indicatorStatus ??
                            (step.locked
                              ? 'locked'
                              : step.completed
                                ? 'achieved'
                                : step.hasInProgressAttempt
                                  ? 'in_progress'
                                  : 'not_started')
                          }
                          reason={step.lockReason}
                          size={20}
                        />
                      ) : (
                        <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                      )}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--ink-muted)]">
                        <span className="tabular-nums">Langkah {index + 1}</span>
                        <span aria-hidden="true">·</span>
                        <span>{getKindLabel(step.kind, step.level)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{step.estMinutes} menit</span>
                      </div>

                      <h3 className="font-display text-lg font-bold text-[var(--ink)]">
                        {step.title}
                      </h3>

                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        {step.locked ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 py-0.5 font-semibold text-[var(--ink-muted)]">
                            <Lock size={12} strokeWidth={2} aria-hidden="true" />
                            <span>
                              {APP_COPY.student.unitDetail.lockedStatus}
                              {step.lockReason ? ` · ${step.lockReason}` : ''}
                            </span>
                          </span>
                        ) : step.hasInProgressAttempt ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--forest)] bg-[var(--forest-soft)] px-2.5 py-0.5 font-semibold text-[var(--forest)]">
                            {APP_COPY.student.unitDetail.inProgressStatus}
                          </span>
                        ) : step.indicatorStatus === 'achieved' ||
                          (step.kind !== 'QUIZ' && step.completed) ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--ok)] bg-[var(--ok-soft)] px-2.5 py-0.5 font-semibold text-[var(--ok)]">
                            <CheckCircle2 size={13} strokeWidth={2} aria-hidden="true" />
                            <span>
                              {step.kind === 'QUIZ'
                                ? APP_COPY.student.unitDetail.achievedStatus
                                : APP_COPY.student.unitDetail.completedStatus}
                              {step.bestScorePct !== null
                                ? ` · Skor terbaik ${Math.round(step.bestScorePct)}%`
                                : ''}
                            </span>
                          </span>
                        ) : step.completed && step.bestScorePct !== null ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--forest)] bg-[var(--forest-soft)] px-2.5 py-0.5 font-semibold text-[var(--forest)]">
                            <span>
                              {APP_COPY.student.unitDetail.inProgressStatus} · Skor terbaik{' '}
                              {Math.round(step.bestScorePct)}%
                            </span>
                          </span>
                        ) : (
                          <span className="text-[var(--ink-muted)]">
                            {APP_COPY.student.unitDetail.notStartedStatus}
                          </span>
                        )}

                        {!step.locked && step.unlockedByTeacher && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--forest)] bg-[var(--forest-soft)] px-2.5 py-0.5 font-semibold text-[var(--forest)]">
                            <Unlock size={12} strokeWidth={2} aria-hidden="true" />
                            <span>{APP_COPY.student.unitDetail.unlockedByTeacherBadge}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {step.locked ? (
                    <button
                      type="button"
                      disabled
                      aria-disabled="true"
                      className="inline-flex min-h-[48px] shrink-0 cursor-not-allowed items-center justify-center gap-2 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] px-5 py-2.5 text-sm font-semibold text-[var(--ink-muted)] opacity-75"
                    >
                      <Lock size={15} strokeWidth={1.75} aria-hidden="true" />
                      <span>{APP_COPY.student.unitDetail.lockedStatus}</span>
                    </button>
                  ) : (
                    <Link
                      href={href}
                      className={[
                        'inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-[12px] px-5 py-2.5 text-base font-semibold transition-[transform,filter,background-color] duration-120 active:translate-y-[1px]',
                        isNext || step.hasInProgressAttempt
                          ? 'border border-transparent border-b-2 border-b-[var(--forest-press)] bg-[var(--forest)] text-[var(--on-forest)] hover:brightness-95'
                          : 'border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--forest-soft)]',
                      ].join(' ')}
                    >
                      <span>{actionLabel}</span>
                      <ArrowRight size={17} strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
