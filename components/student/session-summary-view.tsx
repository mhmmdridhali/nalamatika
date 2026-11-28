'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, CheckCircle2, ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import { ContentRenderer } from '@/components/content/content-renderer';
import { Button } from '@/components/ui/button';
import { MasteryShapeIcon } from '@/components/ui/mastery-icons';
import { StatusBanner } from '@/components/ui/status-banner';
import { APP_COPY } from '@/lib/config/copy';
import type { SessionSummaryPayload } from '@/lib/server/session-service';

export interface SessionSummaryViewProps {
  summary: SessionSummaryPayload;
  restarting: boolean;
  onRestart: () => void;
}

export function SessionSummaryView({ summary, restarting, onRestart }: SessionSummaryViewProps) {
  const [expandedQuestionId, setExpandedQuestionId] = useState<string | null>(
    summary.questionsToReview[0]?.questionId ?? null,
  );

  const nextHref = summary.nextActivity
    ? `/belajar/${summary.unitCode}/${summary.nextActivity.id}`
    : `/belajar/${summary.unitCode}`;

  return (
    <div className="bg-graph-paper min-h-dvh px-4 py-8 sm:px-6 sm:py-12">
      <main className="mx-auto w-full max-w-[720px] space-y-6">
        <section className="space-y-5 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-6 text-center sm:p-8">
          <div className="flex justify-center">
            <MasteryShapeIcon
              level={summary.level}
              status={summary.scorePct >= 70 ? 'achieved' : 'in_progress'}
              size={44}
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

          <div className="mx-auto max-w-[320px] rounded-[16px] border border-[var(--line)] bg-[var(--paper)] px-5 py-4">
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

          {summary.pendingEssayCount > 0 && (
            <StatusBanner tone="info" className="text-left">
              {APP_COPY.session.summary.essayNote}
            </StatusBanner>
          )}

          <div className="flex flex-col justify-center gap-3 pt-1 sm:flex-row">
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
          </div>
        </section>

        {/* Daftar Soal untuk diulang */}
        <section
          aria-labelledby="review-questions-heading"
          className="space-y-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
        >
          <h2
            id="review-questions-heading"
            className="font-display text-xl font-bold text-[var(--ink)]"
          >
            {APP_COPY.session.summary.reviewHeading}
          </h2>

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
                        <p className="text-[var(--ink)]">
                          <span className="font-semibold text-[var(--bad)]">
                            {APP_COPY.session.yourAnswerLabel}{' '}
                          </span>
                          <span>{item.yourAnswerText}</span>
                        </p>
                        <p className="text-[var(--ink)]">
                          <span className="font-semibold text-[var(--ok)]">
                            {APP_COPY.session.correctAnswerLabel}{' '}
                          </span>
                          <span>{item.correctAnswerText}</span>
                        </p>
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
    </div>
  );
}
