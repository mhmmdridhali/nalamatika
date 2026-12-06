'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  XCircle,
} from 'lucide-react';
import { NalaMascot, type NalaMood } from '@/components/brand/nala-mascot';
import { ContentRenderer, InlineNodesRenderer } from '@/components/content/content-renderer';
import { MathFormula } from '@/components/math/math-formula';
import { Button } from '@/components/ui/button';
import { APP_COPY } from '@/lib/config/copy';
import { canonicalToLatex } from '@/lib/math/canonical';
import type { SafeQuestionOption } from '@/lib/server/session-service';
import type { GradeOutcome } from '@/lib/grading';
import type { ContentDocument } from '@/lib/content/types';
import type { FieldGradeResult } from '@/lib/grading';

export interface FeedbackSheetProps {
  questionIndex: number;
  outcome: GradeOutcome;
  optionFeedback: string | null;
  correctOptionIds: string[];
  options: SafeQuestionOption[];
  fieldResults?: FieldGradeResult[];
  explanation: ContentDocument | null;
  isLastQuestion: boolean;
  finishing: boolean;
  onNext: () => void;
}

const OUTCOME_STYLE: Record<
  GradeOutcome,
  {
    title: string;
    container: string;
    iconColor: string;
    Icon: typeof CheckCircle2;
    nalaMood: NalaMood;
  }
> = {
  correct: {
    title: APP_COPY.session.feedbackTitles.correct,
    container: 'border-[var(--ok)] bg-[var(--ok-soft)]',
    iconColor: 'text-[var(--ok)]',
    Icon: CheckCircle2,
    nalaMood: 'approve',
  },
  partial: {
    title: APP_COPY.session.feedbackTitles.partial,
    container: 'border-[var(--forest)] bg-[var(--forest-soft)]',
    iconColor: 'text-[var(--forest)]',
    Icon: AlertTriangle,
    nalaMood: 'idea',
  },
  incorrect: {
    title: APP_COPY.session.feedbackTitles.incorrect,
    container: 'border-[var(--bad)] bg-[var(--bad-soft)]',
    iconColor: 'text-[var(--bad)]',
    Icon: XCircle,
    nalaMood: 'confused',
  },
  pending_review: {
    title: APP_COPY.session.feedbackTitles.pending,
    container: 'border-[var(--forest)] bg-[var(--forest-soft)]',
    iconColor: 'text-[var(--forest)]',
    Icon: Clock,
    nalaMood: 'working',
  },
};

function isMathDisplayValue(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (/\s[a-zA-Z]{2,}\s/.test(trimmed)) return false;
  return /[0-9^/\\]|sqrt|log|pi/i.test(trimmed);
}

export function FeedbackSheet({
  questionIndex,
  outcome,
  optionFeedback,
  correctOptionIds,
  options,
  fieldResults,
  explanation,
  isLastQuestion,
  finishing,
  onNext,
}: FeedbackSheetProps) {
  const [showSteps, setShowSteps] = useState(false);
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, [questionIndex, outcome]);

  const style = OUTCOME_STYLE[outcome];
  const Icon = style.Icon;
  const rotatedCorrectSubtitle =
    APP_COPY.session.correctSubtitles[questionIndex % APP_COPY.session.correctSubtitles.length];

  const correctOptionNodes = options.filter((opt) => correctOptionIds.includes(opt.id));
  const hasSteps = Boolean(explanation && explanation.blocks.length > 0);

  return (
    <section
      role="status"
      aria-live="polite"
      className={[
        'animate-nala-slide-up fixed inset-x-0 bottom-0 z-30 max-h-[75dvh] overflow-y-auto rounded-t-[24px] border-t-2 px-4 pt-4 pb-[calc(16px+env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.12)] sm:px-6',
        style.container,
      ].join(' ')}
    >
      <div className="mx-auto w-full max-w-[720px] space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <NalaMascot
              mood={style.nalaMood}
              size={54}
              animated={false}
              className="hidden shrink-0 sm:block"
            />
            <Icon
              size={24}
              strokeWidth={2}
              aria-hidden="true"
              className={`mt-0.5 shrink-0 sm:hidden ${style.iconColor}`}
            />
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <Icon
                  size={20}
                  strokeWidth={2}
                  aria-hidden="true"
                  className={`hidden shrink-0 sm:inline-block ${style.iconColor}`}
                />
                <h2
                  ref={headingRef}
                  tabIndex={-1}
                  className="font-display text-xl font-bold text-[var(--ink)] outline-none"
                >
                  {style.title}
                </h2>
              </div>

              {outcome === 'correct' && (
                <p className="text-sm font-medium text-[var(--ink)]">{rotatedCorrectSubtitle}</p>
              )}

              {outcome === 'pending_review' && (
                <p className="text-sm text-[var(--ink)]">
                  {APP_COPY.session.essayPendingDescription}
                </p>
              )}

              {optionFeedback && <p className="text-sm text-[var(--ink)]">{optionFeedback}</p>}

              {outcome !== 'correct' && correctOptionNodes.length > 0 && (
                <div className="text-sm text-[var(--ink)]">
                  <span className="font-semibold">{APP_COPY.session.correctAnswerLabel} </span>
                  <span className="inline-flex flex-wrap gap-x-2 gap-y-1">
                    {correctOptionNodes.map((opt, idx) => (
                      <span key={opt.id} className="inline-flex items-center gap-1 font-medium">
                        {idx > 0 && <span aria-hidden="true">·</span>}
                        <InlineNodesRenderer nodes={opt.content} keyPrefix={`fb-opt-${opt.id}`} />
                      </span>
                    ))}
                  </span>
                </div>
              )}

              {outcome !== 'correct' && fieldResults && fieldResults.length > 0 && (
                <div className="text-sm text-[var(--ink)]">
                  <span className="font-semibold">{APP_COPY.session.correctAnswerLabel} </span>
                  <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
                    {fieldResults.map((f, idx) => (
                      <span
                        key={`${f.label}-${idx}`}
                        className="inline-flex items-center gap-1 font-medium"
                      >
                        {idx > 0 && <span aria-hidden="true">·</span>}
                        <span>{f.label}:</span>
                        {isMathDisplayValue(f.acceptedDisplay) ? (
                          <MathFormula
                            latex={canonicalToLatex(f.acceptedDisplay)}
                            displayMode={false}
                          />
                        ) : (
                          <span>{f.acceptedDisplay}</span>
                        )}
                      </span>
                    ))}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:shrink-0 sm:flex-row sm:items-center">
            {hasSteps && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowSteps((prev) => !prev)}
                aria-expanded={showSteps}
                className="w-full sm:w-auto"
              >
                <span>
                  {showSteps ? APP_COPY.session.hideStepsAction : APP_COPY.session.seeStepsAction}
                </span>
                {showSteps ? (
                  <ChevronUp size={16} strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <ChevronDown size={16} strokeWidth={1.75} aria-hidden="true" />
                )}
              </Button>
            )}

            <Button
              type="button"
              variant="primary"
              loading={finishing}
              loadingText="Menghitung..."
              onClick={onNext}
              className="w-full sm:w-auto"
            >
              <span>
                {isLastQuestion ? APP_COPY.session.viewSummaryAction : APP_COPY.session.nextAction}
              </span>
              <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />
            </Button>
          </div>
        </div>

        {showSteps && explanation && (
          <div className="space-y-2.5 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4 text-[var(--ink)]">
            {explanation.blocks.map((block, idx) => (
              <div
                key={`step-${questionIndex}-${idx}`}
                className="animate-nala-reveal"
                style={{ animationDelay: `${idx * 65}ms` }}
              >
                <ContentRenderer document={{ version: 1, blocks: [block] }} />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
