import 'server-only';
import { z } from 'zod';
import { containsRawHtmlOrScript } from '@/lib/math/latex';
import type { Database } from '@/lib/supabase/database.types';

export type QuestionType = Database['public']['Enums']['question_type'];
export type ErrorType = Database['public']['Enums']['error_type'];

export const shortAnswerFieldSpecSchema = z.object({
  label: z.string().trim().min(1).max(120),
  answer_type: z.enum(['number', 'text', 'expression']).default('number'),
  accepted: z.array(z.string().min(1)).min(1),
  numeric_format: z.enum(['any', 'integer']).default('any').optional(),
  tolerance: z.number().min(0).max(1_000_000).default(0).optional(),
});

export type ShortAnswerFieldSpec = z.infer<typeof shortAnswerFieldSpecSchema>;

export const answerSpecSchema = z.object({
  fields: z.array(shortAnswerFieldSpecSchema).min(1),
});

export type AnswerSpec = z.infer<typeof answerSpecSchema>;

export const optionMetaEntrySchema = z.object({
  error_type: z
    .enum(['concept', 'procedure', 'calculation', 'interpretation', 'strategy'])
    .optional(),
  feedback: z.string().max(1000).optional(),
});

export type OptionMetaEntry = z.infer<typeof optionMetaEntrySchema>;

export const optionMetaMapSchema = z.record(z.string(), optionMetaEntrySchema);
export type OptionMetaMap = z.infer<typeof optionMetaMapSchema>;

export const studentResponseSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('mcq'),
    selectedOptionId: z.string().uuid('Pilihan jawaban tidak valid.'),
  }),
  z.object({
    type: z.literal('mcq_complex'),
    selectedOptionIds: z.array(z.string().uuid('Pilihan jawaban tidak valid.')).max(20),
  }),
  z.object({
    type: z.literal('short_answer'),
    values: z.array(z.string().max(500, 'Isian terlalu panjang.')).min(1).max(20),
  }),
  z.object({
    type: z.literal('essay'),
    text: z
      .string()
      .trim()
      .min(1, 'Tuliskan jawaban uraian terlebih dahulu.')
      .max(2000, 'Jawaban uraian maksimal 2000 karakter.')
      .refine((val) => !containsRawHtmlOrScript(val), {
        message: 'Jawaban tidak boleh mengandung tag HTML atau skrip.',
      }),
  }),
]);

export type StudentResponse = z.infer<typeof studentResponseSchema>;

export interface FieldGradeResult {
  index: number;
  label: string;
  submitted: string;
  isCorrect: boolean;
  acceptedDisplay: string;
}

export type GradeOutcome = 'correct' | 'partial' | 'incorrect' | 'pending_review';

export interface GradingResult {
  outcome: GradeOutcome;
  isCorrect: boolean | null;
  pointsAwarded: number;
  maxPoints: number;
  reviewStatus: 'na' | 'pending';
  errorType: ErrorType | null;
  optionFeedback: string | null;
  fieldResults?: FieldGradeResult[];
}

export interface GradeQuestionInput {
  type: QuestionType;
  maxPoints: number;
  partialCredit: boolean;
  correctOptionIds?: string[] | null;
  answerSpec?: AnswerSpec | null;
  optionMeta?: OptionMetaMap | null;
  response: StudentResponse;
}

export interface AttemptSummaryItem {
  type: QuestionType;
  maxPoints: number;
  pointsAwarded: number;
  isCorrect: boolean | null;
  reviewStatus: 'na' | 'pending' | 'reviewed';
}

export interface AttemptSummaryResult {
  scorePoints: number;
  maxPoints: number;
  scorePct: number;
  autoTotal: number;
  correctCount: number;
  partialCount: number;
  incorrectCount: number;
  pendingEssayCount: number;
}
