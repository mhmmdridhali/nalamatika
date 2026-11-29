'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { APP_COPY } from '@/lib/config/copy';
import { studentResponseSchema } from '@/lib/grading';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { getAuthenticatedActorOrError } from '@/lib/server/auth';
import {
  finishQuizSession,
  startOrResumeQuizSession,
  submitQuestionAnswer,
  type AnswerFeedbackPayload,
  type SafeSessionState,
  type SessionSummaryPayload,
} from '@/lib/server/session-service';
import {
  completeContentActivity,
  getStudentUnitDetailByCode,
  type StudentUnitDetail,
} from '@/lib/server/student-learning-service';

const unitCodeSchema = z.object({
  code: z.string().trim().min(1, 'Kode bab tidak valid.').max(40, 'Kode bab terlalu panjang.'),
});

const activityIdSchema = z.object({
  activityId: z.string().uuid('ID aktivitas tidak valid.'),
});

const startSessionSchema = z.object({
  activityId: z.string().uuid('ID aktivitas tidak valid.'),
  forceNew: z.boolean().optional().default(false),
});

const submitAnswerSchema = z.object({
  attemptId: z.string().uuid('ID sesi tidak valid.'),
  questionId: z.string().uuid('ID soal tidak valid.'),
  response: studentResponseSchema,
});

const finishSessionSchema = z.object({
  attemptId: z.string().uuid('ID sesi tidak valid.'),
});

export async function getStudentUnitDetailAction(
  code: string,
): Promise<{ ok: true; data: StudentUnitDetail } | { ok: false; error: string }> {
  const actor = await getAuthenticatedActorOrError(['student']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = unitCodeSchema.safeParse({ code });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? APP_COPY.errors.validation };
  }

  const adminClient = createSupabaseAdminClient();
  const detail = await getStudentUnitDetailByCode(adminClient, actor.profile.id, parsed.data.code);
  if (!detail) {
    return { ok: false, error: APP_COPY.student.unitNotFoundDescription };
  }

  return { ok: true, data: detail };
}

export async function completeContentActivityAction(
  activityId: string,
): Promise<
  { ok: true; unitCode: string; nextActivityId: string | null } | { ok: false; error: string }
> {
  const actor = await getAuthenticatedActorOrError(['student']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = activityIdSchema.safeParse({ activityId });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? APP_COPY.errors.validation };
  }

  const adminClient = createSupabaseAdminClient();
  const result = await completeContentActivity(
    adminClient,
    actor.profile.id,
    parsed.data.activityId,
  );
  if (!result.ok) return result;

  revalidatePath('/belajar');
  revalidatePath('/kemajuan');
  revalidatePath(`/belajar/${result.unitCode}`);
  return result;
}

export async function startOrResumeQuizSessionAction(
  input: z.input<typeof startSessionSchema>,
): Promise<{ ok: true; data: SafeSessionState } | { ok: false; error: string }> {
  const actor = await getAuthenticatedActorOrError(['student']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = startSessionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? APP_COPY.errors.validation };
  }

  const adminClient = createSupabaseAdminClient();
  const result = await startOrResumeQuizSession(adminClient, actor.profile.id, parsed.data);
  if (!result.ok) return result;

  revalidatePath('/belajar');
  revalidatePath(`/belajar/${result.data.unitCode}`);
  return result;
}

export async function submitQuestionAnswerAction(
  input: z.input<typeof submitAnswerSchema>,
): Promise<{ ok: true; data: AnswerFeedbackPayload } | { ok: false; error: string }> {
  const actor = await getAuthenticatedActorOrError(['student']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = submitAnswerSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? APP_COPY.errors.validation };
  }

  const adminClient = createSupabaseAdminClient();
  return submitQuestionAnswer(adminClient, actor.profile.id, parsed.data);
}

export async function finishQuizSessionAction(
  attemptId: string,
): Promise<{ ok: true; data: SessionSummaryPayload } | { ok: false; error: string }> {
  const actor = await getAuthenticatedActorOrError(['student']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = finishSessionSchema.safeParse({ attemptId });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? APP_COPY.errors.validation };
  }

  const adminClient = createSupabaseAdminClient();
  const result = await finishQuizSession(adminClient, actor.profile.id, parsed.data);
  if (!result.ok) return result;

  revalidatePath('/belajar');
  revalidatePath('/kemajuan');
  if (result.data.unitCode) {
    revalidatePath(`/belajar/${result.data.unitCode}`);
  }
  return result;
}
