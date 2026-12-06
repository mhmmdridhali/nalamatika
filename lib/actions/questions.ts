'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { APP_COPY } from '@/lib/config/copy';
import { contentDocumentSchema, inlineNodeSchema } from '@/lib/content/schema';
import { answerSpecSchema } from '@/lib/grading/types';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { getAuthenticatedActorOrError } from '@/lib/server/auth';
import type { BulkTransitionResult } from '@/lib/server/content-service';
import {
  bulkTransitionQuestions,
  createQuestion,
  deleteQuestion,
  duplicateQuestion,
  reorderQuestion,
  reorderQuestionsByIds,
  transitionQuestionStatus,
  updateQuestion,
} from '@/lib/server/question-service';

const optionInputSchema = z.object({
  content: z.array(inlineNodeSchema).min(1, 'Isi opsi jawaban tidak boleh kosong.'),
  isCorrect: z.boolean(),
  errorType: z
    .enum(['concept', 'procedure', 'calculation', 'interpretation', 'strategy'])
    .nullable()
    .optional(),
  feedback: z.string().trim().max(1000).nullable().optional(),
});

const rubricLevelSchema = z.object({
  score: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  criteria: z.string().trim().max(1000),
});

const questionUpsertSchema = z.object({
  activityId: z.string().uuid('ID aktivitas tidak valid.'),
  type: z.enum(['mcq', 'mcq_complex', 'short_answer', 'essay']),
  stemJson: contentDocumentSchema,
  maxPoints: z.number().min(0).max(100),
  partialCredit: z.boolean(),
  shuffleOptions: z.boolean(),
  tags: z.array(z.string().trim().max(60)).max(10),
  options: z.array(optionInputSchema).max(10).default([]),
  answerSpec: answerSpecSchema.nullable().default(null),
  explanationJson: contentDocumentSchema.nullable().default(null),
  hintJson: contentDocumentSchema.nullable().default(null),
  rubricLevels: z.array(rubricLevelSchema).max(3).default([]),
});

const uuidSchema = z.object({
  id: z.string().uuid('ID tidak valid.'),
});

const reorderSchema = z.object({
  id: z.string().uuid('ID soal tidak valid.'),
  direction: z.enum(['up', 'down']),
});

const statusSchema = z.object({
  id: z.string().uuid('ID soal tidak valid.'),
  nextStatus: z.enum(['draft', 'verified', 'published']),
});

function revalidateUnitEditor(unitId: string) {
  revalidatePath('/guru/konten');
  revalidatePath(`/guru/konten/unit/${unitId}`);
}

export async function createQuestionAction(
  unitId: string,
  input: z.input<typeof questionUpsertSchema>,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = questionUpsertSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? APP_COPY.errors.validation };
  }

  const adminClient = createSupabaseAdminClient();
  const res = await createQuestion(adminClient, actor.profile, parsed.data);
  if (!res.ok) return res;

  revalidateUnitEditor(unitId);
  return { ok: true, id: res.data.id };
}

export async function updateQuestionAction(
  unitId: string,
  questionId: string,
  input: z.input<typeof questionUpsertSchema>,
): Promise<{ ok: true; resetToDraft: boolean } | { ok: false; error: string }> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const idCheck = uuidSchema.safeParse({ id: questionId });
  const parsed = questionUpsertSchema.safeParse(input);
  if (!idCheck.success || !parsed.success) {
    return {
      ok: false,
      error: parsed.success
        ? 'ID soal tidak valid.'
        : (parsed.error.issues[0]?.message ?? APP_COPY.errors.validation),
    };
  }

  const adminClient = createSupabaseAdminClient();
  const res = await updateQuestion(adminClient, actor.profile, idCheck.data.id, parsed.data);
  if (!res.ok) return res;

  revalidateUnitEditor(unitId);
  return { ok: true, resetToDraft: res.data.resetToDraft };
}

export async function reorderQuestionAction(
  unitId: string,
  questionId: string,
  direction: 'up' | 'down',
): Promise<{ ok: boolean; error?: string }> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = reorderSchema.safeParse({ id: questionId, direction });
  if (!parsed.success) return { ok: false, error: APP_COPY.errors.validation };

  const adminClient = createSupabaseAdminClient();
  const res = await reorderQuestion(
    adminClient,
    actor.profile,
    parsed.data.id,
    parsed.data.direction,
  );
  if (res.ok) revalidateUnitEditor(unitId);
  return res;
}

export async function duplicateQuestionAction(
  unitId: string,
  questionId: string,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = uuidSchema.safeParse({ id: questionId });
  if (!parsed.success) return { ok: false, error: APP_COPY.errors.validation };

  const adminClient = createSupabaseAdminClient();
  const res = await duplicateQuestion(adminClient, actor.profile, parsed.data.id);
  if (!res.ok) return res;

  revalidateUnitEditor(unitId);
  return { ok: true, id: res.data.id };
}

export async function deleteQuestionAction(
  unitId: string,
  questionId: string,
): Promise<{ ok: boolean; error?: string }> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = uuidSchema.safeParse({ id: questionId });
  if (!parsed.success) return { ok: false, error: APP_COPY.errors.validation };

  const adminClient = createSupabaseAdminClient();
  const res = await deleteQuestion(adminClient, actor.profile, parsed.data.id);
  if (res.ok) revalidateUnitEditor(unitId);
  return res;
}

const orderedIdsSchema = z.array(z.string().uuid('ID tidak valid.')).min(1).max(300);
const bulkStatusSchema = z.object({
  ids: z.array(z.string().uuid('ID tidak valid.')).min(1).max(200),
  nextStatus: z.enum(['draft', 'verified', 'published']),
});

const questionTransitionOptionsSchema = z
  .object({
    confirmVerification: z.boolean().optional(),
  })
  .optional();

export async function reorderQuestionsByIdsAction(
  unitId: string,
  activityId: string,
  orderedIds: string[],
): Promise<{ ok: boolean; error?: string }> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const actCheck = uuidSchema.safeParse({ id: activityId });
  const idsCheck = orderedIdsSchema.safeParse(orderedIds);
  if (!actCheck.success || !idsCheck.success) {
    return { ok: false, error: APP_COPY.errors.validation };
  }

  const adminClient = createSupabaseAdminClient();
  const res = await reorderQuestionsByIds(
    adminClient,
    actor.profile,
    actCheck.data.id,
    idsCheck.data,
  );
  if (res.ok) revalidateUnitEditor(unitId);
  return res;
}

export async function bulkTransitionQuestionsAction(
  unitId: string,
  activityId: string,
  questionIds: string[],
  nextStatus: 'draft' | 'verified' | 'published',
  options?: { confirmVerification?: boolean },
): Promise<BulkTransitionResult> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const actCheck = uuidSchema.safeParse({ id: activityId });
  const parsed = bulkStatusSchema.safeParse({ ids: questionIds, nextStatus });
  const parsedOpts = questionTransitionOptionsSchema.safeParse(options);
  if (!actCheck.success || !parsed.success || !parsedOpts.success) {
    return { ok: false, error: APP_COPY.errors.validation };
  }

  const adminClient = createSupabaseAdminClient();
  const res = await bulkTransitionQuestions(
    adminClient,
    actor.profile,
    actCheck.data.id,
    parsed.data.ids,
    parsed.data.nextStatus,
    parsedOpts.data,
  );
  if (res.ok) revalidateUnitEditor(unitId);
  return res;
}

export async function transitionQuestionStatusAction(
  unitId: string,
  questionId: string,
  nextStatus: 'draft' | 'verified' | 'published',
  options?: { confirmVerification?: boolean },
): Promise<{ ok: boolean; error?: string }> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = statusSchema.safeParse({ id: questionId, nextStatus });
  const parsedOpts = questionTransitionOptionsSchema.safeParse(options);
  if (!parsed.success || !parsedOpts.success)
    return { ok: false, error: APP_COPY.errors.validation };

  const adminClient = createSupabaseAdminClient();
  const res = await transitionQuestionStatus(
    adminClient,
    actor.profile,
    parsed.data.id,
    parsed.data.nextStatus,
    parsedOpts.data,
  );
  if (res.ok) revalidateUnitEditor(unitId);
  return res;
}
