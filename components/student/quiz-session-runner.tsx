'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import { m, useReducedMotion } from 'framer-motion';
import {
  Calculator,
  Check,
  CheckCircle2,
  Keyboard,
  ListTree,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import { ContentRenderer, InlineNodesRenderer } from '@/components/content/content-renderer';
import { MathFormula } from '@/components/math/math-formula';
import { MathKeypad } from '@/components/math/math-keypad';
import { FeedbackSheet } from '@/components/student/feedback-sheet';
import { SessionSummaryView } from '@/components/student/session-summary-view';
import { UnitOutlineDrawer } from '@/components/student/unit-outline-drawer';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { StatusBanner } from '@/components/ui/status-banner';
import {
  finishQuizSessionAction,
  startOrResumeQuizSessionAction,
  submitQuestionAnswerAction,
} from '@/lib/actions/session';
import { APP_COPY } from '@/lib/config/copy';
import type { StudentResponse } from '@/lib/grading';
import { canonicalToLatex } from '@/lib/math/canonical';
import {
  applyKeypadAction,
  shouldShowMathPreview,
  type KeypadAction,
} from '@/lib/math/keypad-logic';
import type {
  AnsweredQuestionRecord,
  SafeSessionQuestion,
  SafeSessionState,
  SessionSummaryPayload,
} from '@/lib/server/session-service';

const OPTION_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function QuizSessionRunner({ initialSession }: { initialSession: SafeSessionState }) {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const [session, setSession] = useState<SafeSessionState>(initialSession);
  const [initialQuestionId] = useState<string | null>(
    () => initialSession.questions[initialSession.currentIndex]?.id ?? null,
  );
  const [currentIndex, setCurrentIndex] = useState<number>(initialSession.currentIndex);
  const [summary, setSummary] = useState<SessionSummaryPayload | null>(initialSession.summary);
  const [outlineOpen, setOutlineOpen] = useState(false);

  // Local unsubmitted input state per question
  const [selectedMcq, setSelectedMcq] = useState<string>('');
  const [selectedComplex, setSelectedComplex] = useState<string[]>([]);
  const [shortValues, setShortValues] = useState<string[]>([]);
  const [essayText, setEssayText] = useState<string>('');

  // Keypad state
  const [activeFieldIdx, setActiveFieldIdx] = useState<number | null>(null);
  const [useSystemKeyboard, setUseSystemKeyboard] = useState<boolean>(false);
  const shortInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const cursorPosRef = useRef<number>(0);

  // Dialogs & feedback
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showRestartConfirm, setShowRestartConfirm] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isChecking, startCheckTransition] = useTransition();
  const [isFinishing, startFinishTransition] = useTransition();
  const [isRestarting, startRestartTransition] = useTransition();

  const currentQuestion: SafeSessionQuestion | undefined = session.questions[currentIndex];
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
  const displayedEssay =
    answeredRecord?.response.type === 'essay' ? answeredRecord.response.text : essayText;

  const resetDraftInputs = useCallback(() => {
    setErrorMsg(null);
    setActiveFieldIdx(null);
    setSelectedMcq('');
    setSelectedComplex([]);
    setShortValues([]);
    setEssayText('');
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
    } else {
      canSubmit = displayedEssay.trim().length > 0;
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
    } else if (currentQuestion.type === 'short_answer') {
      response = {
        type: 'short_answer',
        values: currentQuestion.fields.map((_, idx) => shortValues[idx] ?? ''),
      };
    } else {
      response = { type: 'essay', text: essayText.trim() };
    }

    startCheckTransition(async () => {
      const res = await submitQuestionAnswerAction({
        attemptId: session.attemptId,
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
    essayText,
    session.attemptId,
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

    // Semua soal selesai -> finalisasi attempt
    startFinishTransition(async () => {
      const res = await finishQuizSessionAction(session.attemptId);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setSummary(res.data);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }, [
    currentQuestion,
    answeredRecord,
    isFinishing,
    session.questions,
    currentIndex,
    session.attemptId,
    resetDraftInputs,
  ]);

  function handleRestartSession() {
    setErrorMsg(null);
    startRestartTransition(async () => {
      const res = await startOrResumeQuizSessionAction({
        activityId: session.activityId,
        forceNew: true,
      });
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

  // Global keyboard shortcut: Enter = Cek/Lanjut (Design.md bagian 8)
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

  if (summary) {
    return (
      <SessionSummaryView
        summary={summary}
        restarting={isRestarting}
        onRestart={handleRestartSession}
      />
    );
  }

  if (!currentQuestion) {
    return (
      <main id="konten-utama" className="mx-auto max-w-[720px] p-6">
        <StatusBanner tone="bad">Soal pada sesi ini tidak dapat dimuat.</StatusBanner>
      </main>
    );
  }

  const progressCount = session.questions.filter((q) => q.answered !== null).length;
  const progressPct = Math.round((progressCount / Math.max(1, session.totalQuestions)) * 100);
  const isLastQuestion = currentIndex >= session.totalQuestions - 1;
  const isInitialQuestion = currentQuestion.id === initialQuestionId;

  return (
    <div
      className={[
        'min-h-dvh bg-[var(--paper)]',
        isMathKeypadOpen ? 'pb-[440px]' : answeredRecord ? 'pb-[260px]' : 'pb-28',
      ].join(' ')}
    >
      {/* Header sesi (Design.md bagian 5 & S3) */}
      <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--surface)]">
        <div className="mx-auto flex w-full max-w-[720px] items-center gap-3 px-4 py-2.5 sm:px-6">
          <button
            type="button"
            onClick={() => setShowExitConfirm(true)}
            aria-label="Keluar dari sesi"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[12px] text-[var(--ink-muted)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
          >
            <X size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>

          <div
            role="progressbar"
            aria-label="Kemajuan sesi soal"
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

          <button
            type="button"
            onClick={() => setOutlineOpen(true)}
            aria-label="Buka peta bab"
            title="Peta bab"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[12px] border border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)] hover:text-[var(--forest)]"
          >
            <ListTree size={18} strokeWidth={1.85} aria-hidden="true" />
          </button>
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
              <span>{APP_COPY.session.restartButton}</span>
            </button>
          </div>
        )}

        {errorMsg && <StatusBanner tone="bad">{errorMsg}</StatusBanner>}

        {/* Pertanyaan */}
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

          {/* Pilihan Ganda (mcq) */}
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
                        <InlineNodesRenderer nodes={opt.content} keyPrefix={`mcq-${opt.id}`} />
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

          {/* Pilihan Ganda Kompleks (mcq_complex) */}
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
                          <InlineNodesRenderer nodes={opt.content} keyPrefix={`mcqx-${opt.id}`} />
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

          {/* Isian Singkat Multi-Kotak Berurutan (short_answer) */}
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
                  const inputId = `short-field-${currentQuestion.id}-${idx}`;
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
                            'min-h-[48px] w-full rounded-[12px] border bg-[var(--surface)] px-3.5 py-2.5 text-base text-[var(--ink)] tabular-nums',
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

          {/* Uraian Mastery (essay) */}
          {currentQuestion.type === 'essay' && (
            <div className="space-y-2">
              <label
                htmlFor={`essay-${currentQuestion.id}`}
                className="block text-sm font-semibold text-[var(--ink)]"
              >
                Jawaban uraian
              </label>
              <textarea
                id={`essay-${currentQuestion.id}`}
                rows={5}
                maxLength={2000}
                disabled={isLocked}
                value={displayedEssay}
                onChange={(e) => setEssayText(e.target.value)}
                placeholder={APP_COPY.session.essayPlaceholder}
                className="min-h-[140px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-3 text-base leading-[1.55] text-[var(--ink)] disabled:bg-[var(--paper)]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                <span>{APP_COPY.session.essayNote}</span>
                <span className="tabular-nums">{displayedEssay.trim().length} / 2000 karakter</span>
              </div>
            </div>
          )}
        </m.section>
      </main>

      {/* Keypad Rumus Visual Kustom (< 5 KB) */}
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

      {/* Bilah tombol Cek / Kirim sebelum dijawab */}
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
              {currentQuestion.type === 'essay'
                ? APP_COPY.session.submitEssayAction
                : APP_COPY.session.checkAction}
            </Button>
          </div>
        </div>
      )}

      {/* Bilah Umpan Balik Langsung (tanpa maju otomatis) */}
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

      {/* Konfirmasi keluar sesi */}
      <ConfirmDialog
        open={showExitConfirm}
        title={APP_COPY.session.exitConfirmTitle}
        description={APP_COPY.session.exitConfirmDescription}
        confirmLabel={APP_COPY.session.exitConfirmAction}
        cancelLabel={APP_COPY.session.exitCancelAction}
        destructive={false}
        onConfirm={() => {
          setShowExitConfirm(false);
          router.push(`/belajar?bab=${encodeURIComponent(session.unitCode)}`);
        }}
        onCancel={() => setShowExitConfirm(false)}
      />

      {/* Konfirmasi mulai sesi baru */}
      <ConfirmDialog
        open={showRestartConfirm}
        title={APP_COPY.session.restartConfirmTitle}
        description={APP_COPY.session.restartConfirmDescription}
        confirmLabel={APP_COPY.session.restartConfirmAction}
        cancelLabel="Batal"
        destructive
        loading={isRestarting}
        onConfirm={handleRestartSession}
        onCancel={() => setShowRestartConfirm(false)}
      />

      <UnitOutlineDrawer
        open={outlineOpen}
        unitCode={session.unitCode}
        unitTitle={session.unitTitle}
        activeActivityId={session.activityId}
        onClose={() => setOutlineOpen(false)}
      />
    </div>
  );
}
