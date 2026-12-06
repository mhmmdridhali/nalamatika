'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import { m, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Keyboard,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import { NalaMascot, type NalaMood } from '@/components/brand/nala-mascot';
import { ContentRenderer, InlineNodesRenderer } from '@/components/content/content-renderer';
import { MathFormula } from '@/components/math/math-formula';
import { MathKeypad } from '@/components/math/math-keypad';
import { FeedbackSheet } from '@/components/student/feedback-sheet';
import { XpBadge } from '@/components/student/study-badges';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { StatusBanner } from '@/components/ui/status-banner';
import {
  finishRemediationSessionAction,
  startOrResumeRemediationAction,
  submitRemediationAnswerAction,
} from '@/lib/actions/remediation';
import { APP_COPY } from '@/lib/config/copy';
import type { StudentResponse } from '@/lib/grading';
import { MASTERY_LEVEL_META } from '@/lib/mastery/rules';
import { canonicalToLatex } from '@/lib/math/canonical';
import {
  applyKeypadAction,
  shouldShowMathPreview,
  type KeypadAction,
} from '@/lib/math/keypad-logic';
import type {
  RemediationSummaryPayload,
  SafeRemediationQuestion,
  SafeRemediationSessionState,
} from '@/lib/server/remediation-service';
import type { AnsweredQuestionRecord } from '@/lib/server/session-service';

const OPTION_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export interface RemediationSessionRunnerProps {
  initialSession: SafeRemediationSessionState;
  onExitHref?: string;
}

export function RemediationSessionRunner({
  initialSession,
  onExitHref = '/belajar/remedial',
}: RemediationSessionRunnerProps) {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();

  const [session, setSession] = useState<SafeRemediationSessionState>(initialSession);
  const [initialQuestionId] = useState<string | null>(
    () => initialSession.questions[initialSession.currentIndex]?.id ?? null,
  );
  const [currentIndex, setCurrentIndex] = useState<number>(initialSession.currentIndex);
  const [summary, setSummary] = useState<RemediationSummaryPayload | null>(initialSession.summary);

  const [selectedMcq, setSelectedMcq] = useState<string>('');
  const [selectedComplex, setSelectedComplex] = useState<string[]>([]);
  const [shortValues, setShortValues] = useState<string[]>([]);

  const [activeFieldIdx, setActiveFieldIdx] = useState<number | null>(null);
  const [useSystemKeyboard, setUseSystemKeyboard] = useState<boolean>(false);
  const shortInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const cursorPosRef = useRef<number>(0);

  const [expandedReviewId, setExpandedReviewId] = useState<string | null>(null);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showRestartConfirm, setShowRestartConfirm] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [isChecking, startCheckTransition] = useTransition();
  const [isFinishing, startFinishTransition] = useTransition();
  const [isRestarting, startRestartTransition] = useTransition();

  const currentQuestion: SafeRemediationQuestion | undefined = session.questions[currentIndex];
  const answeredRecord: AnsweredQuestionRecord | null = currentQuestion?.answered ?? null;
  const isLocked = Boolean(answeredRecord);

  const displayedMcq =
    answeredRecord?.response.type === 'mcq'
      ? answeredRecord.response.selectedOptionId
      : selectedMcq;
  const displayedComplex =
    answeredRecord?.response.type === 'mcq_complex'
      ? answeredRecord.response.selectedOptionIds
      : selectedComplex;
  const displayedShortValues =
    answeredRecord?.response.type === 'short_answer' ? answeredRecord.response.values : shortValues;

  const resetDraftInputs = useCallback(() => {
    setErrorMsg(null);
    setActiveFieldIdx(null);
    setSelectedMcq('');
    setSelectedComplex([]);
    setShortValues([]);
  }, []);

  let canSubmit = false;
  if (currentQuestion && !isLocked) {
    if (currentQuestion.type === 'mcq') {
      canSubmit = displayedMcq.length > 0;
    } else if (currentQuestion.type === 'mcq_complex') {
      canSubmit = displayedComplex.length > 0;
    } else if (currentQuestion.type === 'short_answer') {
      canSubmit =
        currentQuestion.fields.length > 0 &&
        currentQuestion.fields.every(
          (_, idx) => (displayedShortValues[idx] ?? '').trim().length > 0,
        );
    }
  }

  const activeFieldSpec =
    currentQuestion?.type === 'short_answer' && activeFieldIdx !== null
      ? currentQuestion.fields[activeFieldIdx]
      : undefined;

  const isMathKeypadOpen =
    !isLocked &&
    !useSystemKeyboard &&
    currentQuestion?.type === 'short_answer' &&
    activeFieldSpec !== undefined &&
    activeFieldSpec.answerType !== 'text';

  const handleCheck = useCallback(() => {
    if (!currentQuestion || isLocked || !canSubmit || isChecking) return;
    setErrorMsg(null);

    let response: StudentResponse;
    if (currentQuestion.type === 'mcq') {
      response = { type: 'mcq', selectedOptionId: selectedMcq };
    } else if (currentQuestion.type === 'mcq_complex') {
      response = { type: 'mcq_complex', selectedOptionIds: selectedComplex };
    } else {
      response = {
        type: 'short_answer',
        values: currentQuestion.fields.map((_, idx) => shortValues[idx] ?? ''),
      };
    }

    startCheckTransition(async () => {
      const res = await submitRemediationAnswerAction({
        sessionId: session.sessionId,
        questionId: currentQuestion.id,
        response,
      });

      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }

      setActiveFieldIdx(null);
      const feedback = res.data;
      setSession((prev) => ({
        ...prev,
        answeredCount: prev.questions.filter((q) => q.answered !== null).length + 1,
        questions: prev.questions.map((q) =>
          q.id === currentQuestion.id
            ? {
                ...q,
                answered: {
                  questionId: feedback.questionId,
                  response,
                  outcome: feedback.outcome,
                  isCorrect: feedback.isCorrect,
                  pointsAwarded: feedback.pointsAwarded,
                  maxPoints: feedback.maxPoints,
                  reviewStatus: feedback.reviewStatus,
                  errorType: feedback.errorType,
                  optionFeedback: feedback.optionFeedback,
                  correctOptionIds: feedback.correctOptionIds,
                  fieldResults: feedback.fieldResults,
                  explanation: feedback.explanation,
                },
              }
            : q,
        ),
      }));
    });
  }, [
    currentQuestion,
    isLocked,
    canSubmit,
    isChecking,
    selectedMcq,
    selectedComplex,
    shortValues,
    session.sessionId,
  ]);

  const handleNext = useCallback(() => {
    if (!currentQuestion || !answeredRecord || isFinishing) return;

    const nextUnanswered = session.questions.findIndex(
      (q, idx) => idx > currentIndex && q.answered === null,
    );

    if (nextUnanswered !== -1) {
      resetDraftInputs();
      setCurrentIndex(nextUnanswered);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (currentIndex < session.questions.length - 1) {
      resetDraftInputs();
      setCurrentIndex(currentIndex + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    startFinishTransition(async () => {
      const res = await finishRemediationSessionAction(session.sessionId);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setSummary(res.data);
      setExpandedReviewId(res.data.questionsToReview[0]?.questionId ?? null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }, [
    currentQuestion,
    answeredRecord,
    isFinishing,
    session.questions,
    currentIndex,
    session.sessionId,
    resetDraftInputs,
  ]);

  function handleStartFreshBatch(preferredUnitCode: string | null) {
    setErrorMsg(null);
    startRestartTransition(async () => {
      let res = await startOrResumeRemediationAction({
        unitCode: preferredUnitCode,
        forceNew: true,
      });
      if (!res.ok && preferredUnitCode) {
        res = await startOrResumeRemediationAction({
          unitCode: null,
          forceNew: true,
        });
      }
      setShowRestartConfirm(false);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      resetDraftInputs();
      setSummary(null);
      setSession(res.data);
      setCurrentIndex(res.data.currentIndex);
    });
  }

  // Pintasan keyboard global Enter = Cek / Lanjut
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Enter' || showExitConfirm || showRestartConfirm || summary) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName ?? '';
      if (tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'A') return;

      if (answeredRecord) {
        event.preventDefault();
        handleNext();
      } else if (canSubmit && currentQuestion?.type !== 'short_answer') {
        event.preventDefault();
        handleCheck();
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    showExitConfirm,
    showRestartConfirm,
    summary,
    answeredRecord,
    canSubmit,
    currentQuestion?.type,
    handleNext,
    handleCheck,
  ]);

  function updateShortValueAt(index: number, nextValue: string) {
    setShortValues((prev) => {
      const nextArr = [...prev];
      while (nextArr.length <= index) nextArr.push('');
      nextArr[index] = nextValue;
      return nextArr;
    });
  }

  function handleKeypadAction(action: KeypadAction) {
    if (activeFieldIdx === null) return;
    const inputEl = shortInputRefs.current[activeFieldIdx];
    const currentVal = shortValues[activeFieldIdx] ?? '';
    const cursor = inputEl?.selectionStart ?? cursorPosRef.current ?? currentVal.length;
    const next = applyKeypadAction(currentVal, cursor, action);

    updateShortValueAt(activeFieldIdx, next.value);
    cursorPosRef.current = next.cursor;

    requestAnimationFrame(() => {
      const el = shortInputRefs.current[activeFieldIdx];
      if (el) {
        el.focus();
        el.setSelectionRange(next.cursor, next.cursor);
      }
    });
  }

  function handleFocusShortField(idx: number) {
    setActiveFieldIdx(idx);
    const el = shortInputRefs.current[idx];
    if (el) {
      cursorPosRef.current = el.selectionStart ?? shortValues[idx]?.length ?? 0;
      requestAnimationFrame(() => {
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      });
    }
  }

  function handleNextField() {
    if (!currentQuestion || currentQuestion.type !== 'short_answer') return;
    const total = currentQuestion.fields.length;
    if (total <= 1) return;
    const startIdx = activeFieldIdx ?? 0;
    let nextIdx = (startIdx + 1) % total;
    for (let offset = 1; offset < total; offset++) {
      const candidate = (startIdx + offset) % total;
      if ((shortValues[candidate] ?? '').trim().length === 0) {
        nextIdx = candidate;
        break;
      }
    }
    handleFocusShortField(nextIdx);
    requestAnimationFrame(() => {
      shortInputRefs.current[nextIdx]?.focus();
    });
  }

  function toggleComplexOption(optionId: string) {
    if (isLocked) return;
    setSelectedComplex((prev) =>
      prev.includes(optionId) ? prev.filter((id) => id !== optionId) : [...prev, optionId],
    );
  }

  // Tampilan Ringkasan Sesi Remedial
  if (summary) {
    const nalaMood: NalaMood =
      summary.stillWrongCount === 0 ? 'excited' : summary.resolvedCount > 0 ? 'happy' : 'thinking';

    return (
      <div className="bg-graph-paper min-h-dvh px-4 py-8 sm:px-6 sm:py-12">
        <main className="mx-auto w-full max-w-[720px] space-y-6">
          <section className="animate-nala-reveal space-y-5 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-6 text-center shadow-[var(--shadow-sm)] sm:p-8">
            <div className="flex items-center justify-center gap-3">
              <NalaMascot mood={nalaMood} size={74} animated />
            </div>

            <div className="space-y-1.5">
              <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[34px]">
                {APP_COPY.remediation.summaryTitle}
              </h1>
              <p className="text-sm font-medium text-[var(--ink-muted)]">
                {summary.unitCode
                  ? `${summary.unitCode} · ${summary.unitTitle ?? ''}`
                  : APP_COPY.remediation.summarySubtitle}
              </p>
            </div>

            <div className="mx-auto max-w-[360px] rounded-[16px] border border-[var(--line)] bg-[var(--paper)] px-5 py-4">
              <p className="text-xs font-semibold text-[var(--ink-muted)]">Ketuntasan latihan</p>
              <p className="tabular-nums mt-1 font-display text-[36px] leading-[1.1] font-extrabold text-[var(--forest)] sm:text-[42px]">
                {summary.resolvedCount} / {summary.totalQuestions}
              </p>
              <p className="mt-1 text-sm font-semibold text-[var(--ink)]">
                {summary.resolvedCount} dari {summary.totalQuestions} soal berhasil diperbaiki
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 text-left sm:grid-cols-2">
              <div className="space-y-2 rounded-[14px] border border-[var(--berry)] bg-[var(--berry-soft)] p-4">
                <p className="text-xs font-semibold text-[var(--ink-muted)]">
                  Bonus poin belajar sesi ini
                </p>
                <XpBadge totalXp={summary.xpEarned} prefix="+" />
                <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                  {APP_COPY.remediation.xpAntiFarmingNote}
                </p>
              </div>

              <div className="space-y-1.5 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-4">
                <p className="text-xs font-semibold text-[var(--ink-muted)]">Sisa antrean soal</p>
                <p className="tabular-nums font-display text-2xl font-bold text-[var(--ink)]">
                  {summary.remainingUnresolvedCount} soal
                </p>
                <p className="text-xs text-[var(--ink-muted)]">
                  {summary.remainingUnresolvedCount === 0
                    ? 'Seluruh soal keliru sudah tuntas diperbaiki.'
                    : 'Masih ada soal lain yang bisa kamu latih ulang.'}
                </p>
              </div>
            </div>

            {errorMsg && <StatusBanner tone="bad">{errorMsg}</StatusBanner>}

            <div className="flex flex-col justify-center gap-3 pt-1 sm:flex-row">
              {summary.remainingUnresolvedCount > 0 ? (
                <Button
                  type="button"
                  variant="primary"
                  loading={isRestarting}
                  loadingText="Menyiapkan..."
                  onClick={() => handleStartFreshBatch(summary.unitCode)}
                >
                  <RotateCcw size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>
                    {APP_COPY.remediation.summaryContinueRemaining} (
                    {summary.remainingUnresolvedCount})
                  </span>
                </Button>
              ) : (
                <Link
                  href="/belajar"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[12px] border border-transparent border-b-2 border-b-[var(--forest-press)] bg-[var(--forest)] px-6 py-2.5 text-base font-semibold text-[var(--on-forest)] hover:brightness-95"
                >
                  <span>{APP_COPY.remediation.emptyBackAction}</span>
                  <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />
                </Link>
              )}

              <Link
                href={onExitHref}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-5 py-2.5 text-base font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
              >
                <span>{APP_COPY.remediation.summaryBackToLobby}</span>
              </Link>
            </div>
          </section>

          {/* Daftar soal yang masih salah di sesi ini */}
          <section
            aria-labelledby="rem-review-heading"
            className="space-y-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
          >
            <h2
              id="rem-review-heading"
              className="font-display text-xl font-bold text-[var(--ink)]"
            >
              {APP_COPY.remediation.reviewRemainingHeading}
            </h2>

            {summary.questionsToReview.length === 0 ? (
              <div className="flex items-center gap-2.5 rounded-[12px] border border-[var(--ok)] bg-[var(--ok-soft)] px-4 py-3 text-sm font-medium text-[var(--ink)]">
                <CheckCircle2
                  size={18}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className="shrink-0 text-[var(--ok)]"
                />
                <span>{APP_COPY.remediation.reviewAllResolved}</span>
              </div>
            ) : (
              <ul className="space-y-3">
                {summary.questionsToReview.map((item) => {
                  const expanded = expandedReviewId === item.questionId;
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
                              onClick={() => setExpandedReviewId(expanded ? null : item.questionId)}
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
                                keyPrefix={`rem-your-${item.questionId}`}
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
                                keyPrefix={`rem-ok-${item.questionId}`}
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
      </div>
    );
  }

  if (!currentQuestion) {
    return (
      <main id="konten-utama" className="mx-auto max-w-[720px] p-6">
        <StatusBanner tone="bad">Soal latihan remedial tidak dapat dimuat.</StatusBanner>
      </main>
    );
  }

  const progressCount = session.questions.filter((q) => q.answered !== null).length;
  const progressPct = Math.round((progressCount / Math.max(1, session.totalQuestions)) * 100);
  const isLastQuestion = currentIndex >= session.totalQuestions - 1;
  const isInitialQuestion = currentQuestion.id === initialQuestionId;
  const levelMeta = MASTERY_LEVEL_META[currentQuestion.level];

  return (
    <div
      className={[
        'min-h-dvh bg-[var(--paper)]',
        isMathKeypadOpen ? 'pb-[440px]' : answeredRecord ? 'pb-[260px]' : 'pb-28',
      ].join(' ')}
    >
      <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--surface)]">
        <div className="mx-auto flex w-full max-w-[720px] items-center gap-3 px-4 py-2.5 sm:px-6">
          <button
            type="button"
            onClick={() => setShowExitConfirm(true)}
            aria-label="Keluar dari latihan remedial"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[12px] text-[var(--ink-muted)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
          >
            <X size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>

          <div
            role="progressbar"
            aria-label="Kemajuan sesi latihan remedial"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-3 flex-1 overflow-hidden rounded-full bg-[var(--line)]"
          >
            <div
              className="h-full rounded-full bg-[var(--forest)] transition-[width] duration-300 ease-out"
              style={{ width: `${Math.max(4, progressPct)}%` }}
            />
          </div>

          <span className="tabular-nums shrink-0 text-sm font-semibold text-[var(--ink)]">
            {currentIndex + 1} dari {session.totalQuestions}
          </span>
        </div>
      </header>

      <main id="konten-utama" className="mx-auto w-full max-w-[720px] space-y-5 px-4 pt-5 sm:px-6">
        {session.resumed && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] px-4 py-2.5 text-sm">
            <span className="text-[var(--ink-muted)]">{APP_COPY.session.resumedNotice}</span>
            <button
              type="button"
              onClick={() => setShowRestartConfirm(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] px-2.5 text-sm font-semibold text-[var(--forest)] hover:bg-[var(--forest-soft)]"
            >
              <RotateCcw size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{APP_COPY.remediation.restartNewAction}</span>
            </button>
          </div>
        )}

        {errorMsg && <StatusBanner tone="bad">{errorMsg}</StatusBanner>}

        {/* Lencana sumber bab & level soal */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--forest)] bg-[var(--forest-soft)] px-3 py-1 font-bold text-[var(--forest)]">
            <RotateCcw size={12} strokeWidth={2} aria-hidden="true" />
            <span>
              {currentQuestion.unitCode} · {currentQuestion.unitTitle}
            </span>
          </span>
          <span className="rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1 font-semibold text-[var(--ink-muted)]">
            {levelMeta.fullLabel}
          </span>
        </div>

        <m.section
          key={currentQuestion.id}
          aria-label={`Soal ${currentIndex + 1}`}
          initial={shouldReduceMotion || isInitialQuestion ? false : { opacity: 0, x: 14 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ type: 'tween', duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-5 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] sm:p-7"
        >
          <div className="text-[var(--ink)]">
            <ContentRenderer document={currentQuestion.stem} />
          </div>

          {currentQuestion.type === 'mcq' && (
            <div role="radiogroup" aria-label="Pilihan jawaban" className="space-y-2.5">
              {currentQuestion.options.map((opt, idx) => {
                const isSelected = displayedMcq === opt.id;
                const isRightKey = answeredRecord?.correctOptionIds.includes(opt.id) ?? false;
                const letter = OPTION_LETTERS[idx] ?? String(idx + 1);

                let borderStyle =
                  'border-[var(--line-strong)] bg-[var(--surface)] hover:bg-[var(--paper)]';
                if (answeredRecord) {
                  if (isRightKey) {
                    borderStyle = 'border-2 border-[var(--ok)] bg-[var(--ok-soft)]';
                  } else if (isSelected && !isRightKey) {
                    borderStyle = 'border-2 border-[var(--bad)] bg-[var(--bad-soft)]';
                  } else {
                    borderStyle = 'border-[var(--line)] bg-[var(--paper)] opacity-75';
                  }
                } else if (isSelected) {
                  borderStyle = 'border-2 border-[var(--forest)] bg-[var(--forest-soft)]';
                }

                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={isLocked}
                    onClick={() => setSelectedMcq(opt.id)}
                    className={[
                      'flex min-h-[56px] w-full items-center justify-between gap-3 rounded-[12px] border px-4 py-3 text-left transition-[transform,colors] duration-120 active:scale-[0.99]',
                      borderStyle,
                    ].join(' ')}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span
                        className={[
                          'tabular-nums inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border text-sm font-bold',
                          isSelected
                            ? 'border-[var(--forest)] bg-[var(--forest)] text-[var(--on-forest)]'
                            : 'border-[var(--line-strong)] bg-[var(--paper)] text-[var(--ink)]',
                        ].join(' ')}
                      >
                        {letter}
                      </span>
                      <span className="min-w-0 text-base text-[var(--ink)]">
                        <InlineNodesRenderer nodes={opt.content} keyPrefix={`rem-mcq-${opt.id}`} />
                      </span>
                    </span>

                    {answeredRecord && (isRightKey || isSelected) && (
                      <m.span
                        initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.82 }}
                        animate={
                          shouldReduceMotion
                            ? { opacity: 1 }
                            : { opacity: 1, scale: [0.82, 1.08, 1] }
                        }
                        transition={{ type: 'tween', duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                        className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold"
                      >
                        {isRightKey ? (
                          <>
                            <CheckCircle2
                              size={16}
                              strokeWidth={2}
                              aria-hidden="true"
                              className="text-[var(--ok)]"
                            />
                            <span className="text-[var(--ok)]">
                              {isSelected
                                ? APP_COPY.session.selectedBadge
                                : APP_COPY.session.correctBadge}
                            </span>
                          </>
                        ) : (
                          <>
                            <XCircle
                              size={16}
                              strokeWidth={2}
                              aria-hidden="true"
                              className="text-[var(--bad)]"
                            />
                            <span className="text-[var(--bad)]">
                              {APP_COPY.session.selectedBadge}
                            </span>
                          </>
                        )}
                      </m.span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {currentQuestion.type === 'mcq_complex' && (
            <div className="space-y-2.5">
              <p className="text-sm font-semibold text-[var(--forest)]">
                {APP_COPY.session.mcqComplexHint}
              </p>

              <div
                role="group"
                aria-label={APP_COPY.session.mcqComplexHint}
                className="space-y-2.5"
              >
                {currentQuestion.options.map((opt) => {
                  const isSelected = displayedComplex.includes(opt.id);
                  const isRightKey = answeredRecord?.correctOptionIds.includes(opt.id) ?? false;

                  let borderStyle =
                    'border-[var(--line-strong)] bg-[var(--surface)] hover:bg-[var(--paper)]';
                  if (answeredRecord) {
                    if (isRightKey) {
                      borderStyle = 'border-2 border-[var(--ok)] bg-[var(--ok-soft)]';
                    } else if (isSelected && !isRightKey) {
                      borderStyle = 'border-2 border-[var(--bad)] bg-[var(--bad-soft)]';
                    } else {
                      borderStyle = 'border-[var(--line)] bg-[var(--paper)] opacity-75';
                    }
                  } else if (isSelected) {
                    borderStyle = 'border-2 border-[var(--forest)] bg-[var(--forest-soft)]';
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="checkbox"
                      aria-checked={isSelected}
                      disabled={isLocked}
                      onClick={() => toggleComplexOption(opt.id)}
                      className={[
                        'flex min-h-[56px] w-full items-center justify-between gap-3 rounded-[12px] border px-4 py-3 text-left transition-[transform,colors] duration-120 active:scale-[0.99]',
                        borderStyle,
                      ].join(' ')}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <span
                          aria-hidden="true"
                          className={[
                            'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] border',
                            isSelected
                              ? 'border-[var(--forest)] bg-[var(--forest)] text-[var(--on-forest)]'
                              : 'border-[var(--line-strong)] bg-[var(--surface)]',
                          ].join(' ')}
                        >
                          {isSelected && <Check size={15} strokeWidth={2.5} />}
                        </span>
                        <span className="min-w-0 text-base text-[var(--ink)]">
                          <InlineNodesRenderer
                            nodes={opt.content}
                            keyPrefix={`rem-mcqx-${opt.id}`}
                          />
                        </span>
                      </span>

                      {answeredRecord && (isRightKey || isSelected) && (
                        <m.span
                          initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.82 }}
                          animate={
                            shouldReduceMotion
                              ? { opacity: 1 }
                              : { opacity: 1, scale: [0.82, 1.08, 1] }
                          }
                          transition={{ type: 'tween', duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                          className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold"
                        >
                          {isRightKey ? (
                            <>
                              <CheckCircle2
                                size={16}
                                strokeWidth={2}
                                aria-hidden="true"
                                className="text-[var(--ok)]"
                              />
                              <span className="text-[var(--ok)]">
                                {isSelected
                                  ? APP_COPY.session.selectedBadge
                                  : APP_COPY.session.correctBadge}
                              </span>
                            </>
                          ) : (
                            <>
                              <XCircle
                                size={16}
                                strokeWidth={2}
                                aria-hidden="true"
                                className="text-[var(--bad)]"
                              />
                              <span className="text-[var(--bad)]">
                                {APP_COPY.session.selectedBadge}
                              </span>
                            </>
                          )}
                        </m.span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {currentQuestion.type === 'short_answer' && (
            <div className="space-y-4">
              {currentQuestion.fields.length > 0 &&
                currentQuestion.fields.some((f) => f.answerType !== 'text') &&
                !isLocked &&
                !isMathKeypadOpen && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--ink-muted)]">
                      Isi setiap kotak secara berurutan.
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setUseSystemKeyboard((prev) => !prev);
                        if (activeFieldIdx === null) setActiveFieldIdx(0);
                      }}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--paper)] px-3 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
                    >
                      {useSystemKeyboard ? (
                        <>
                          <Calculator size={15} strokeWidth={1.75} aria-hidden="true" />
                          <span>{APP_COPY.session.keypad.toggleMathKeypad}</span>
                        </>
                      ) : (
                        <>
                          <Keyboard size={15} strokeWidth={1.75} aria-hidden="true" />
                          <span>{APP_COPY.session.keypad.toggleSystemKeyboard}</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

              <div className="space-y-3">
                {currentQuestion.fields.map((field, idx) => {
                  const val = displayedShortValues[idx] ?? '';
                  const fieldGrade = answeredRecord?.fieldResults?.[idx];
                  const showPreview = shouldShowMathPreview(val, field.answerType);
                  const inputId = `rem-short-${currentQuestion.id}-${idx}`;
                  const usesKeypad = !useSystemKeyboard && field.answerType !== 'text';

                  return (
                    <div key={`${field.label}-${idx}`} className="space-y-1.5">
                      <label
                        htmlFor={inputId}
                        className="block text-sm font-semibold text-[var(--ink)]"
                      >
                        {field.label}
                      </label>

                      <div className="flex items-center gap-2">
                        <input
                          ref={(el) => {
                            shortInputRefs.current[idx] = el;
                          }}
                          id={inputId}
                          type="text"
                          inputMode={usesKeypad ? 'none' : 'text'}
                          autoComplete="off"
                          autoCapitalize="none"
                          spellCheck={false}
                          disabled={isLocked}
                          value={val}
                          onFocus={() => handleFocusShortField(idx)}
                          onClick={(e) => {
                            cursorPosRef.current = e.currentTarget.selectionStart ?? val.length;
                            if (activeFieldIdx !== idx) handleFocusShortField(idx);
                          }}
                          onKeyUp={(e) => {
                            cursorPosRef.current = e.currentTarget.selectionStart ?? val.length;
                          }}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            cursorPosRef.current = e.target.selectionStart ?? nextVal.length;
                            updateShortValueAt(idx, nextVal);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              if (idx < currentQuestion.fields.length - 1) {
                                shortInputRefs.current[idx + 1]?.focus();
                              } else if (canSubmit) {
                                handleCheck();
                              }
                            }
                          }}
                          className={[
                            'tabular-nums min-h-[48px] w-full rounded-[12px] border bg-[var(--surface)] px-3.5 py-2.5 text-base text-[var(--ink)]',
                            fieldGrade
                              ? fieldGrade.isCorrect
                                ? 'border-2 border-[var(--ok)] bg-[var(--ok-soft)]'
                                : 'border-2 border-[var(--bad)] bg-[var(--bad-soft)]'
                              : activeFieldIdx === idx
                                ? 'border-2 border-[var(--forest)]'
                                : 'border-[var(--line-strong)]',
                          ].join(' ')}
                        />

                        {fieldGrade && (
                          <span
                            className="shrink-0"
                            aria-label={fieldGrade.isCorrect ? 'Benar' : 'Belum tepat'}
                          >
                            {fieldGrade.isCorrect ? (
                              <CheckCircle2
                                size={22}
                                strokeWidth={2}
                                aria-hidden="true"
                                className="text-[var(--ok)]"
                              />
                            ) : (
                              <XCircle
                                size={22}
                                strokeWidth={2}
                                aria-hidden="true"
                                className="text-[var(--bad)]"
                              />
                            )}
                          </span>
                        )}
                      </div>

                      {showPreview && (
                        <div className="flex items-center gap-2 rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-sm">
                          <span className="shrink-0 text-xs font-medium text-[var(--ink-muted)]">
                            {APP_COPY.session.keypad.previewLabel}:
                          </span>
                          <MathFormula latex={canonicalToLatex(val)} displayMode={false} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </m.section>
      </main>

      {isMathKeypadOpen && activeFieldSpec && activeFieldSpec.answerType !== 'text' && (
        <MathKeypad
          mode={activeFieldSpec.answerType}
          fieldLabel={activeFieldSpec.label}
          canSubmit={canSubmit}
          submitting={isChecking}
          hasNextField={currentQuestion.fields.length > 1 && activeFieldIdx !== null}
          onNextField={handleNextField}
          onAction={handleKeypadAction}
          onSubmit={handleCheck}
          onSwitchToSystemKeyboard={() => {
            setUseSystemKeyboard(true);
            if (activeFieldIdx !== null) {
              requestAnimationFrame(() => shortInputRefs.current[activeFieldIdx]?.focus());
            }
          }}
          onClose={() => setActiveFieldIdx(null)}
        />
      )}

      {!answeredRecord && !isMathKeypadOpen && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--line)] bg-[var(--surface)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm">
          <div className="mx-auto w-full max-w-[720px] px-4 py-3 sm:px-6">
            <Button
              type="button"
              variant="primary"
              fullWidth
              disabled={!canSubmit}
              loading={isChecking}
              loadingText="Memeriksa..."
              onClick={handleCheck}
            >
              {APP_COPY.session.checkAction}
            </Button>
          </div>
        </div>
      )}

      {answeredRecord && (
        <FeedbackSheet
          key={currentQuestion.id}
          questionIndex={currentIndex}
          outcome={answeredRecord.outcome}
          optionFeedback={answeredRecord.optionFeedback}
          correctOptionIds={answeredRecord.correctOptionIds}
          options={currentQuestion.options}
          fieldResults={answeredRecord.fieldResults}
          explanation={answeredRecord.explanation}
          isLastQuestion={isLastQuestion}
          finishing={isFinishing}
          onNext={handleNext}
        />
      )}

      <ConfirmDialog
        open={showExitConfirm}
        title="Keluar dari latihan remedial?"
        description="Jawaban yang sudah kamu cek tetap tersimpan, dan kamu dapat melanjutkannya lagi nanti."
        confirmLabel={APP_COPY.session.exitConfirmAction}
        cancelLabel={APP_COPY.session.exitCancelAction}
        destructive={false}
        onConfirm={() => {
          setShowExitConfirm(false);
          router.push(onExitHref);
          router.refresh();
        }}
        onCancel={() => setShowExitConfirm(false)}
      />

      <ConfirmDialog
        open={showRestartConfirm}
        title="Mulai antrean remedial baru?"
        description="Sesi latihan remedial yang sedang berjalan akan ditutup dan diganti daftar soal keliru terbaru."
        confirmLabel={APP_COPY.remediation.restartNewAction}
        cancelLabel="Batal"
        destructive
        loading={isRestarting}
        onConfirm={() => handleStartFreshBatch(session.unitCode)}
        onCancel={() => setShowRestartConfirm(false)}
      />
    </div>
  );
}
