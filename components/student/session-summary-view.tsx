'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ListTree,
  RotateCcw,
  Unlock,
} from 'lucide-react';
import { NalaMascot, type NalaMood } from '@/components/brand/nala-mascot';
import { ContentRenderer, InlineNodesRenderer } from '@/components/content/content-renderer';
import { CelebrationSheet } from '@/components/student/celebration-sheet';
import { XpBadge } from '@/components/student/study-badges';
import { UnitOutlineDrawer } from '@/components/student/unit-outline-drawer';
import { Button } from '@/components/ui/button';
import { MasteryShapeIcon } from '@/components/ui/mastery-icons';
import { StatusBanner } from '@/components/ui/status-banner';
import { APP_COPY } from '@/lib/config/copy';
import { MASTERY_LEVEL_META, type UnitLevelProgressStatus } from '@/lib/mastery/rules';
import type { SessionSummaryPayload } from '@/lib/server/session-service';

export interface SessionSummaryViewProps {
  summary: SessionSummaryPayload;
  restarting: boolean;
  onRestart: () => void;
}

const PROGRESS_LABELS: Record<UnitLevelProgressStatus, string> = {
  not_started: 'Belum dimulai',
  in_progress: 'Sedang dikerjakan',
  achieved: 'Tercapai',
};

export function SessionSummaryView({ summary, restarting, onRestart }: SessionSummaryViewProps) {
  const [expandedQuestionId, setExpandedQuestionId] = useState<string | null>(
    summary.questionsToReview[0]?.questionId ?? null,
  );
  const [showCelebration, setShowCelebration] = useState<boolean>(
    summary.indicatorChange.newlyAchieved,
  );
  const [outlineOpen, setOutlineOpen] = useState(false);

  const nextHref = summary.nextActivity
    ? `/belajar/${summary.unitCode}/${summary.nextActivity.id}`
    : `/belajar?bab=${encodeURIComponent(summary.unitCode)}`;

  const levelMeta = MASTERY_LEVEL_META[summary.indicatorChange.level];
  const unlockedNextMeta = summary.indicatorChange.unlockedNextLevel
    ? MASTERY_LEVEL_META[summary.indicatorChange.unlockedNextLevel]
    : null;
  const nalaMood: NalaMood =
    summary.indicatorChange.newlyAchieved || summary.scorePct >= 80
      ? 'excited'
      : summary.scorePct >= 60
        ? 'happy'
        : 'thinking';

  return (
    <div className="bg-graph-paper min-h-dvh px-4 pt-8 pb-24 sm:px-6 sm:py-12">
      <CelebrationSheet
        open={showCelebration}
        achievedLevel={summary.indicatorChange.level}
        unlockedNextLevel={summary.indicatorChange.unlockedNextLevel}
        bonusXp={summary.xpBreakdown.levelAchievedXp}
        unitCode={summary.unitCode}
        onContinue={() => setShowCelebration(false)}
      />

      <main className="mx-auto w-full max-w-[720px] space-y-6">
        <section className="animate-nala-reveal space-y-5 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-6 text-center shadow-[var(--shadow-sm)] sm:p-8">
          <div className="flex items-center justify-center gap-3">
            <NalaMascot mood={nalaMood} size={74} animated />
            <MasteryShapeIcon
              level={summary.level}
              status={summary.indicatorChange.currentStatus}
              size={40}
            />
          </div>

          <div className="space-y-1.5">
            <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[34px]">
              {APP_COPY.session.summary.title}
            </h1>
            <p className="text-sm font-medium text-[var(--ink-muted)]">
              {summary.unitCode} · {summary.activityTitle}
            </p>
          </div>

          <div className="mx-auto max-w-[340px] rounded-[16px] border border-[var(--line)] bg-[var(--paper)] px-5 py-4">
            <p className="text-xs font-semibold text-[var(--ink-muted)]">
              {APP_COPY.session.summary.scoreLabel}
            </p>
            <p className="tabular-nums mt-1 font-display text-[44px] leading-[1.05] font-extrabold text-[var(--forest)]">
              {Math.round(summary.scorePct)}%
            </p>
            <p className="tabular-nums mt-1 text-sm font-semibold text-[var(--ink)]">
              {summary.correctCount} dari {summary.autoTotal} benar
              {summary.partialCount > 0 ? ` · ${summary.partialCount} sebagian benar` : ''}
            </p>
          </div>

          {/* Perolehan XP kumulatif sesi & status indikator */}
          <div className="grid grid-cols-1 gap-3 text-left sm:grid-cols-2">
            <div className="space-y-2 rounded-[14px] border border-[var(--berry)] bg-[var(--berry-soft)] p-4">
              <p className="text-xs font-semibold text-[var(--ink-muted)]">
                {APP_COPY.session.summary.xpEarnedLabel}
              </p>
              <XpBadge totalXp={summary.xpEarned} prefix="+" />
              <p className="tabular-nums text-xs text-[var(--ink-muted)]">
                {summary.xpBreakdown.correctAnswersCount > 0
                  ? `${summary.xpBreakdown.correctAnswersCount} jawaban benar (+${summary.xpBreakdown.correctAnswersXp})`
                  : '0 jawaban benar penuh'}
                {summary.xpBreakdown.sessionCompletedXp > 0
                  ? ` · Selesai sesi (+${summary.xpBreakdown.sessionCompletedXp})`
                  : ''}
                {summary.xpBreakdown.levelAchievedXp > 0
                  ? ` · Indikator (+${summary.xpBreakdown.levelAchievedXp})`
                  : ''}
              </p>
            </div>

            <div className="space-y-1.5 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-4">
              <p className="text-xs font-semibold text-[var(--ink-muted)]">
                {APP_COPY.session.summary.indicatorHeading} · {levelMeta.fullLabel}
              </p>
              <p className="font-display text-base font-bold text-[var(--ink)]">
                {summary.indicatorChange.previousStatus !== summary.indicatorChange.currentStatus
                  ? `${PROGRESS_LABELS[summary.indicatorChange.previousStatus]} → ${PROGRESS_LABELS[summary.indicatorChange.currentStatus]}`
                  : PROGRESS_LABELS[summary.indicatorChange.currentStatus]}
              </p>
              <p className="tabular-nums text-xs text-[var(--ink-muted)]">
                Skor terbaik {Math.round(summary.indicatorChange.bestScorePct)}% (ambang{' '}
                {summary.indicatorChange.threshold}%)
              </p>
              {unlockedNextMeta && (
                <p className="inline-flex items-center gap-1 pt-0.5 text-xs font-semibold text-[var(--forest)]">
                  <Unlock size={13} strokeWidth={2} aria-hidden="true" />
                  <span>
                    {APP_COPY.session.summary.nextLevelUnlockedPrefix} {unlockedNextMeta.fullLabel}
                  </span>
                </p>
              )}
            </div>
          </div>

          {summary.pendingEssayCount > 0 && (
            <StatusBanner tone="info" className="text-left">
              {APP_COPY.session.summary.essayNote}
            </StatusBanner>
          )}

          <div className="flex flex-col flex-wrap justify-center gap-3 pt-1 sm:flex-row">
            <Link
              href={nextHref}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[12px] border border-transparent border-b-2 border-b-[var(--forest-press)] bg-[var(--forest)] px-6 py-2.5 text-base font-semibold text-[var(--on-forest)] hover:brightness-95 active:translate-y-[1px]"
            >
              <span>
                {summary.nextActivity
                  ? APP_COPY.session.summary.nextStepAction
                  : APP_COPY.session.summary.backToUnitAction}
              </span>
              <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />
            </Link>

            <Button
              type="button"
              variant="secondary"
              loading={restarting}
              loadingText="Menyiapkan..."
              onClick={onRestart}
            >
              <RotateCcw size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>{APP_COPY.session.summary.repeatSessionAction}</span>
            </Button>

            <Button type="button" variant="secondary" onClick={() => setOutlineOpen(true)}>
              <ListTree size={16} strokeWidth={1.85} aria-hidden="true" />
              <span>Peta bab</span>
            </Button>
          </div>
        </section>

        {/* Daftar Soal untuk diulang */}
        <section
          aria-labelledby="review-questions-heading"
          className="space-y-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <h2
              id="review-questions-heading"
              className="font-display text-xl font-bold text-[var(--ink)]"
            >
              {APP_COPY.session.summary.reviewHeading}
            </h2>

            {summary.questionsToReview.length > 0 && (
              <Link
                href={`/belajar/remedial?bab=${encodeURIComponent(summary.unitCode)}&mulai=1`}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--forest)] bg-[var(--forest-soft)] px-3.5 text-sm font-semibold text-[var(--forest)] transition-colors hover:bg-[var(--forest)] hover:text-[var(--on-forest)]"
              >
                <RotateCcw size={15} strokeWidth={1.9} aria-hidden="true" />
                <span>{APP_COPY.session.summary.remediateWrongAction}</span>
              </Link>
            )}
          </div>

          {summary.questionsToReview.length === 0 ? (
            <div className="flex items-center gap-2.5 rounded-[12px] border border-[var(--ok)] bg-[var(--ok-soft)] px-4 py-3 text-sm font-medium text-[var(--ink)]">
              <CheckCircle2
                size={18}
                strokeWidth={1.75}
                aria-hidden="true"
                className="shrink-0 text-[var(--ok)]"
              />
              <span>{APP_COPY.session.summary.reviewEmpty}</span>
            </div>
          ) : (
            <ul className="space-y-3">
              {summary.questionsToReview.map((item) => {
                const expanded = expandedQuestionId === item.questionId;
                return (
                  <li
                    key={item.questionId}
                    className="rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-4"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="tabular-nums text-xs font-semibold text-[var(--ink-muted)]">
                          Soal {item.position} ·{' '}
                          {item.outcome === 'partial'
                            ? APP_COPY.session.feedbackTitles.partial
                            : APP_COPY.session.feedbackTitles.incorrect}
                        </span>

                        {item.explanation && (
                          <button
                            type="button"
                            onClick={() => setExpandedQuestionId(expanded ? null : item.questionId)}
                            aria-expanded={expanded}
                            className="inline-flex min-h-[44px] items-center gap-1 rounded-[10px] px-2.5 text-sm font-semibold text-[var(--forest)] hover:bg-[var(--forest-soft)]"
                          >
                            <span>
                              {expanded
                                ? APP_COPY.session.hideStepsAction
                                : APP_COPY.session.seeStepsAction}
                            </span>
                            {expanded ? (
                              <ChevronUp size={15} strokeWidth={1.75} aria-hidden="true" />
                            ) : (
                              <ChevronDown size={15} strokeWidth={1.75} aria-hidden="true" />
                            )}
                          </button>
                        )}
                      </div>

                      <div className="text-base text-[var(--ink)]">
                        <ContentRenderer document={item.stem} />
                      </div>

                      <div className="grid grid-cols-1 gap-2 rounded-[10px] border border-[var(--line)] bg-[var(--surface)] p-3 text-sm sm:grid-cols-2">
                        <div className="text-[var(--ink)]">
                          <span className="font-semibold text-[var(--bad)]">
                            {APP_COPY.session.yourAnswerLabel}{' '}
                          </span>
                          {item.yourAnswerNodes.length > 0 ? (
                            <InlineNodesRenderer
                              nodes={item.yourAnswerNodes}
                              keyPrefix={`sum-your-${item.questionId}`}
                            />
                          ) : (
                            <span>{item.yourAnswerText}</span>
                          )}
                        </div>
                        <div className="text-[var(--ink)]">
                          <span className="font-semibold text-[var(--ok)]">
                            {APP_COPY.session.correctAnswerLabel}{' '}
                          </span>
                          {item.correctAnswerNodes.length > 0 ? (
                            <InlineNodesRenderer
                              nodes={item.correctAnswerNodes}
                              keyPrefix={`sum-ok-${item.questionId}`}
                            />
                          ) : (
                            <span>{item.correctAnswerText}</span>
                          )}
                        </div>
                      </div>

                      {expanded && item.explanation && (
                        <div className="rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-4">
                          <ContentRenderer document={item.explanation} />
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>

      {/* Tombol melayang Peta Bab di halaman hasil (bebas bentrok keypad karena sesi sudah selesai) */}
      <button
        type="button"
        onClick={() => setOutlineOpen(true)}
        aria-label={`Buka peta bab ${summary.unitCode}`}
        className="fixed right-4 bottom-[calc(16px+env(safe-area-inset-bottom))] z-20 inline-flex min-h-[48px] items-center gap-2 rounded-full border border-transparent border-b-2 border-b-[var(--forest-press)] bg-[var(--forest)] px-4 text-sm font-bold text-[var(--on-forest)] shadow-[var(--shadow-md)] transition-transform hover:brightness-95 active:scale-95"
      >
        <ListTree size={17} strokeWidth={2} aria-hidden="true" />
        <span>Peta bab</span>
      </button>

      <UnitOutlineDrawer
        open={outlineOpen}
        unitCode={summary.unitCode}
        unitTitle={summary.unitTitle}
        refreshKey={1}
        onClose={() => setOutlineOpen(false)}
      />
    </div>
  );
}
