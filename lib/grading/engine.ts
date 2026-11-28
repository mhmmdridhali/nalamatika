import 'server-only';
import {
  matchesExpressionAnswer,
  matchesNumericAnswer,
  matchesTextAnswer,
} from '@/lib/grading/normalize';
import type {
  AttemptSummaryItem,
  AttemptSummaryResult,
  FieldGradeResult,
  GradeQuestionInput,
  GradingResult,
} from '@/lib/grading/types';

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Fungsi murni penilaian 1 soal di server (`FR-GRD-2`, `FR-GRD-4`, `FR-GRD-5`).
 */
export function gradeQuestion(input: GradeQuestionInput): GradingResult {
  const maxPoints = Number.isFinite(input.maxPoints) && input.maxPoints >= 0 ? input.maxPoints : 1;

  if (input.type === 'essay') {
    return {
      outcome: 'pending_review',
      isCorrect: null,
      pointsAwarded: 0,
      maxPoints: 0,
      reviewStatus: 'pending',
      errorType: null,
      optionFeedback: null,
    };
  }

  if (input.type === 'mcq') {
    if (input.response.type !== 'mcq') {
      throw new Error('Tipe respons tidak sesuai dengan soal pilihan ganda.');
    }

    const correctSet = new Set(input.correctOptionIds ?? []);
    const selectedId = input.response.selectedOptionId;
    const isCorrect = correctSet.size > 0 && correctSet.has(selectedId);

    if (isCorrect) {
      return {
        outcome: 'correct',
        isCorrect: true,
        pointsAwarded: round2(maxPoints),
        maxPoints,
        reviewStatus: 'na',
        errorType: null,
        optionFeedback: null,
      };
    }

    const meta = input.optionMeta?.[selectedId];
    return {
      outcome: 'incorrect',
      isCorrect: false,
      pointsAwarded: 0,
      maxPoints,
      reviewStatus: 'na',
      errorType: meta?.error_type ?? null,
      optionFeedback: meta?.feedback?.trim() || null,
    };
  }

  if (input.type === 'mcq_complex') {
    if (input.response.type !== 'mcq_complex') {
      throw new Error('Tipe respons tidak sesuai dengan soal pilihan ganda kompleks.');
    }

    const correctSet = new Set(input.correctOptionIds ?? []);
    const selectedSet = new Set(input.response.selectedOptionIds);

    if (correctSet.size === 0) {
      return {
        outcome: 'incorrect',
        isCorrect: false,
        pointsAwarded: 0,
        maxPoints,
        reviewStatus: 'na',
        errorType: null,
        optionFeedback: null,
      };
    }

    let truePositives = 0;
    let falsePositives = 0;
    for (const id of selectedSet) {
      if (correctSet.has(id)) {
        truePositives++;
      } else {
        falsePositives++;
      }
    }

    const exactMatch = truePositives === correctSet.size && falsePositives === 0;

    if (!input.partialCredit) {
      return {
        outcome: exactMatch ? 'correct' : 'incorrect',
        isCorrect: exactMatch,
        pointsAwarded: exactMatch ? round2(maxPoints) : 0,
        maxPoints,
        reviewStatus: 'na',
        errorType: null,
        optionFeedback: null,
      };
    }

    const ratio = Math.max(0, (truePositives - falsePositives) / correctSet.size);
    const pointsAwarded = round2(maxPoints * ratio);

    return {
      outcome: exactMatch ? 'correct' : pointsAwarded > 0 ? 'partial' : 'incorrect',
      isCorrect: exactMatch,
      pointsAwarded,
      maxPoints,
      reviewStatus: 'na',
      errorType: null,
      optionFeedback: null,
    };
  }

  if (input.type === 'short_answer') {
    if (input.response.type !== 'short_answer') {
      throw new Error('Tipe respons tidak sesuai dengan soal isian singkat.');
    }

    const fields = input.answerSpec?.fields ?? [];
    if (fields.length === 0) {
      return {
        outcome: 'incorrect',
        isCorrect: false,
        pointsAwarded: 0,
        maxPoints,
        reviewStatus: 'na',
        errorType: null,
        optionFeedback: null,
        fieldResults: [],
      };
    }

    const fieldResults: FieldGradeResult[] = fields.map((field, index) => {
      const submitted =
        input.response.type === 'short_answer' ? (input.response.values[index] ?? '') : '';
      let isFieldCorrect = false;

      if (submitted.trim().length > 0) {
        if (field.answer_type === 'number') {
          isFieldCorrect = matchesNumericAnswer(submitted, field.accepted, {
            numericFormat: field.numeric_format ?? 'any',
            tolerance: field.tolerance ?? 0,
          });
        } else if (field.answer_type === 'expression') {
          isFieldCorrect = matchesExpressionAnswer(submitted, field.accepted);
        } else {
          isFieldCorrect = matchesTextAnswer(submitted, field.accepted);
        }
      }

      return {
        index,
        label: field.label,
        submitted,
        isCorrect: isFieldCorrect,
        acceptedDisplay: field.accepted[0] ?? '',
      };
    });

    const correctCount = fieldResults.filter((f) => f.isCorrect).length;
    const allCorrect = correctCount === fields.length;

    if (!input.partialCredit) {
      return {
        outcome: allCorrect ? 'correct' : 'incorrect',
        isCorrect: allCorrect,
        pointsAwarded: allCorrect ? round2(maxPoints) : 0,
        maxPoints,
        reviewStatus: 'na',
        errorType: null,
        optionFeedback: null,
        fieldResults,
      };
    }

    const pointsAwarded = round2(maxPoints * (correctCount / fields.length));
    return {
      outcome: allCorrect ? 'correct' : pointsAwarded > 0 ? 'partial' : 'incorrect',
      isCorrect: allCorrect,
      pointsAwarded,
      maxPoints,
      reviewStatus: 'na',
      errorType: null,
      optionFeedback: null,
      fieldResults,
    };
  }

  throw new Error(`Tipe soal tidak dikenali: ${String(input.type)}`);
}

/**
 * Menghitung ringkasan skor otomatis sesi (`FR-MST-2`, `D-04`):
 * soal bertipe `essay` tidak dimasukkan ke skor otomatis maupun pembagi persentase.
 */
export function computeAttemptSummary(items: AttemptSummaryItem[]): AttemptSummaryResult {
  let scorePoints = 0;
  let maxPoints = 0;
  let autoTotal = 0;
  let correctCount = 0;
  let partialCount = 0;
  let incorrectCount = 0;
  let pendingEssayCount = 0;

  for (const item of items) {
    if (item.type === 'essay') {
      if (item.reviewStatus === 'pending') {
        pendingEssayCount++;
      }
      continue;
    }

    autoTotal++;
    const itemMax = Number.isFinite(item.maxPoints) && item.maxPoints >= 0 ? item.maxPoints : 0;
    const itemPoints = Math.min(
      itemMax,
      Math.max(0, Number.isFinite(item.pointsAwarded) ? item.pointsAwarded : 0),
    );

    maxPoints += itemMax;
    scorePoints += itemPoints;

    if (item.isCorrect === true) {
      correctCount++;
    } else if (itemPoints > 0) {
      partialCount++;
    } else {
      incorrectCount++;
    }
  }

  const roundedScore = round2(scorePoints);
  const roundedMax = round2(maxPoints);
  const scorePct =
    roundedMax > 0 ? Math.min(100, Math.max(0, round2((roundedScore / roundedMax) * 100))) : 0;

  return {
    scorePoints: roundedScore,
    maxPoints: roundedMax,
    scorePct,
    autoTotal,
    correctCount,
    partialCount,
    incorrectCount,
    pendingEssayCount,
  };
}
