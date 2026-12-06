'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { APP_COPY } from '@/lib/config/copy';
import { studentResponseSchema } from '@/lib/grading';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { getAuthenticatedActorOrError } from '@/lib/server/auth';
import {
  abandonRemediationSession,
  finishRemediationSession,
  startOrResumeRemediationSession,
  submitRemediationAnswer,
  type RemediationSummaryPayload,
  type SafeRemediationSessionState,
} from '@/lib/server/remediation-service';
import type { AnswerFeedbackPayload } from '@/lib/server/session-service';

const startRemediationSchema = z.object({
  unitCode: z.string().trim().max(40).nullable().optional(),
  forceNew: z.boolean().optional().default(false),
});

const submitRemediationSchema = z.object({
  sessionId: z.string().uuid('ID sesi remedial tidak valid.'),
  questionId: z.string().uuid('ID soal tidak valid.'),
  response: studentResponseSchema,
});

const sessionIdSchema = z.object({
  sessionId: z.string().uuid('ID sesi remedial tidak valid.'),
});

export async function startOrResumeRemediationAction(
  input: z.input<typeof startRemediationSchema> = {},
): Promise<{ ok: true; data: SafeRemediationSessionState } | { ok: false; error: string }> {
  const actor = await getAuthenticatedActorOrError(['student']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = startRemediationSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? APP_COPY.errors.validation };
  }

  const adminClient = createSupabaseAdminClient();
  const result = await startOrResumeRemediationSession(adminClient, actor.profile.id, {
    unitCode: parsed.data.unitCode ?? null,
    forceNew: parsed.data.forceNew,
  });

  if (!result.ok) return result;

  return result;
}

export async function submitRemediationAnswerAction(
  input: z.input<typeof submitRemediationSchema>,
): Promise<{ ok: true; data: AnswerFeedbackPayload } | { ok: false; error: string }> {
  const actor = await getAuthenticatedActorOrError(['student']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = submitRemediationSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? APP_COPY.errors.validation };
  }

  const adminClient = createSupabaseAdminClient();
  return submitRemediationAnswer(adminClient, actor.profile.id, parsed.data);
}

export async function finishRemediationSessionAction(
  sessionId: string,
): Promise<{ ok: true; data: RemediationSummaryPayload } | { ok: false; error: string }> {
  const actor = await getAuthenticatedActorOrError(['student']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = sessionIdSchema.safeParse({ sessionId });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? APP_COPY.errors.validation };
  }

  const adminClient = createSupabaseAdminClient();
  const result = await finishRemediationSession(adminClient, actor.profile.id, parsed.data);
  if (!result.ok) return result;

  // Jangan memanggil revalidatePath di sini: di Next.js 16 revalidasi pada Server Action
  // memicu render ulang RSC rute aktif (/belajar/remedial?mulai=1) dan meng-unmount ringkasan.
  // Rute /belajar, /kemajuan, dan /belajar/remedial sudah dinamis (tanpa cache statis).
  return result;
}

export async function abandonRemediationSessionAction(
  sessionId: string,
): Promise<{ ok: true; data: { abandoned: boolean } } | { ok: false; error: string }> {
  const actor = await getAuthenticatedActorOrError(['student']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = sessionIdSchema.safeParse({ sessionId });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? APP_COPY.errors.validation };
  }

  const adminClient = createSupabaseAdminClient();
  const result = await abandonRemediationSession(adminClient, actor.profile.id, parsed.data);
  if (!result.ok) return result;

  revalidatePath('/belajar');
  revalidatePath('/belajar/remedial');
  return result;
}
