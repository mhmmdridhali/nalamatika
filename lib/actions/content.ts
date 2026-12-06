'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { APP_COPY } from '@/lib/config/copy';
import { contentDocumentSchema } from '@/lib/content/schema';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { getAuthenticatedActorOrError } from '@/lib/server/auth';
import {
  bulkTransitionActivities,
  bulkTransitionUnits,
  createActivity,
  createUnit,
  deleteActivity,
  deleteUnit,
  duplicateActivity,
  duplicateUnit,
  reorderActivitiesByIds,
  reorderActivity,
  reorderUnit,
  reorderUnitsByIds,
  transitionActivityStatus,
  transitionUnitStatus,
  updateActivity,
  updateUnit,
  updateUnitVisibility,
  type BulkTransitionResult,
} from '@/lib/server/content-service';

const unitFormSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, 'Kode unit minimal 2 karakter.')
    .max(24, 'Kode unit maksimal 24 karakter.')
    .regex(/^[A-Za-z0-9-]+$/, 'Kode unit hanya boleh huruf, angka, dan tanda hubung.'),
  grade: z.union([z.literal(10), z.literal(11), z.literal(12)]),
  track: z.enum(['REG', 'LANJUT', 'TKA', 'UTBK']).default('REG'),
  title: z.string().trim().min(3, 'Judul unit minimal 3 karakter.').max(140),
  summary: z.string().trim().max(400),
  learningObjectives: z.array(z.string().trim().min(1).max(300)).max(12),
  estMinutes: z.number().int().min(5, 'Estimasi minimal 5 menit.').max(600),
  visibility: z.enum(['private', 'public']).default('private'),
  isPublic: z.boolean(),
  yearLabel: z.number().int().min(2020).max(2100).nullable(),
  prerequisiteIds: z.array(z.string().uuid()).default([]),
});

const updateUnitSchema = unitFormSchema.extend({
  unitId: z.string().uuid('ID unit tidak valid.'),
});

const updateUnitVisibilitySchema = z.object({
  unitId: z.string().uuid('ID unit tidak valid.'),
  visibility: z.enum(['private', 'public']),
  isPublic: z.boolean(),
});

const uuidSchema = z.object({
  id: z.string().uuid('ID tidak valid.'),
});

const reorderSchema = z.object({
  id: z.string().uuid('ID tidak valid.'),
  direction: z.enum(['up', 'down']),
});

const statusTransitionSchema = z.object({
  id: z.string().uuid('ID tidak valid.'),
  nextStatus: z.enum(['draft', 'verified', 'published']),
});

const transitionOptionsSchema = z
  .object({
    confirmVerification: z.boolean().optional(),
    cascadeReadyActivities: z.boolean().optional(),
  })
  .optional();

const createActivitySchema = z.object({
  unitId: z.string().uuid('ID unit tidak valid.'),
  kind: z.enum(['MAT', 'EX', 'REF', 'VID']),
  title: z.string().trim().min(2, 'Judul aktivitas minimal 2 karakter.').max(160),
  subunitCode: z.string().trim().max(24).nullable().optional(),
  estMinutes: z.number().int().min(1).max(240),
  videoUrl: z.string().trim().nullable().optional(),
});

const updateActivitySchema = z.object({
  activityId: z.string().uuid('ID aktivitas tidak valid.'),
  title: z.string().trim().min(2, 'Judul aktivitas minimal 2 karakter.').max(160),
  subunitCode: z.string().trim().max(24).nullable(),
  estMinutes: z.number().int().min(1).max(240),
  contentJson: contentDocumentSchema.nullable().optional(),
  videoUrl: z.string().trim().nullable().optional(),
});

function revalidateContentPaths(unitId?: string) {
  revalidatePath('/');
  revalidatePath('/unit');
  revalidatePath('/guru/konten');
  revalidatePath('/admin');
  revalidatePath('/admin/konten');
  if (unitId) {
    revalidatePath(`/guru/konten/unit/${unitId}`);
  }
}

export async function createUnitAction(
  input: z.input<typeof unitFormSchema>,
): Promise<{ ok: true; id: string; code: string } | { ok: false; error: string }> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = unitFormSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? APP_COPY.errors.validation };
  }

  const adminClient = createSupabaseAdminClient();
  const res = await createUnit(adminClient, actor.profile, parsed.data);
  if (!res.ok) return res;

  revalidateContentPaths(res.data.id);
  return { ok: true, id: res.data.id, code: res.data.code };
}

export async function updateUnitAction(
  input: z.input<typeof updateUnitSchema>,
): Promise<{ ok: true; resetToDraft: boolean } | { ok: false; error: string }> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = updateUnitSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? APP_COPY.errors.validation };
  }

  const adminClient = createSupabaseAdminClient();
  const res = await updateUnit(adminClient, actor.profile, parsed.data);
  if (!res.ok) return res;

  revalidateContentPaths(parsed.data.unitId);
  revalidatePath(`/unit/${parsed.data.code.toUpperCase()}`);
  return { ok: true, resetToDraft: res.data.resetToDraft };
}

export async function updateUnitVisibilityAction(input: {
  unitId: string;
  visibility: 'private' | 'public';
  isPublic: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = updateUnitVisibilitySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: APP_COPY.errors.validation };

  const adminClient = createSupabaseAdminClient();
  const res = await updateUnitVisibility(adminClient, actor.profile, {
    unitId: parsed.data.unitId,
    visibility: parsed.data.visibility,
    isPublic: parsed.data.visibility === 'public' ? parsed.data.isPublic : false,
  });

  if (res.ok) revalidateContentPaths(parsed.data.unitId);
  return res;
}

export async function reorderUnitAction(
  unitId: string,
  direction: 'up' | 'down',
): Promise<{ ok: boolean; error?: string }> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = reorderSchema.safeParse({ id: unitId, direction });
  if (!parsed.success) return { ok: false, error: APP_COPY.errors.validation };

  const adminClient = createSupabaseAdminClient();
  const res = await reorderUnit(adminClient, actor.profile, parsed.data.id, parsed.data.direction);
  if (res.ok) revalidateContentPaths();
  return res;
}

export async function duplicateUnitAction(
  unitId: string,
): Promise<{ ok: true; id: string; code: string } | { ok: false; error: string }> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = uuidSchema.safeParse({ id: unitId });
  if (!parsed.success) return { ok: false, error: APP_COPY.errors.validation };

  const adminClient = createSupabaseAdminClient();
  const res = await duplicateUnit(adminClient, actor.profile, parsed.data.id);
  if (!res.ok) return res;

  revalidateContentPaths(res.data.id);
  return { ok: true, id: res.data.id, code: res.data.code };
}

export async function deleteUnitAction(unitId: string): Promise<{ ok: boolean; error?: string }> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = uuidSchema.safeParse({ id: unitId });
  if (!parsed.success) return { ok: false, error: APP_COPY.errors.validation };

  const adminClient = createSupabaseAdminClient();
  const res = await deleteUnit(adminClient, actor.profile, parsed.data.id);
  if (res.ok) revalidateContentPaths();
  return res;
}

export async function transitionUnitStatusAction(
  unitId: string,
  nextStatus: 'draft' | 'verified' | 'published',
  options?: { confirmVerification?: boolean; cascadeReadyActivities?: boolean },
): Promise<{
  ok: boolean;
  error?: string;
  cascadedActivitiesCount?: number;
  skippedQuizCount?: number;
}> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = statusTransitionSchema.safeParse({ id: unitId, nextStatus });
  const parsedOpts = transitionOptionsSchema.safeParse(options);
  if (!parsed.success || !parsedOpts.success) {
    return { ok: false, error: APP_COPY.errors.validation };
  }

  const adminClient = createSupabaseAdminClient();
  const res = await transitionUnitStatus(
    adminClient,
    actor.profile,
    parsed.data.id,
    parsed.data.nextStatus,
    parsedOpts.data,
  );
  if (!res.ok) return res;

  revalidateContentPaths(parsed.data.id);
  return {
    ok: true,
    cascadedActivitiesCount: res.data.cascadedActivitiesCount,
    skippedQuizCount: res.data.skippedQuizCount,
  };
}

export async function createActivityAction(
  input: z.input<typeof createActivitySchema>,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = createActivitySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? APP_COPY.errors.validation };
  }

  const adminClient = createSupabaseAdminClient();
  const res = await createActivity(adminClient, actor.profile, parsed.data);
  if (!res.ok) return res;

  revalidateContentPaths(parsed.data.unitId);
  return { ok: true, id: res.data.id };
}

export async function updateActivityAction(
  unitId: string,
  input: z.input<typeof updateActivitySchema>,
): Promise<{ ok: true; resetToDraft: boolean } | { ok: false; error: string }> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = updateActivitySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? APP_COPY.errors.validation };
  }

  const adminClient = createSupabaseAdminClient();
  const res = await updateActivity(adminClient, actor.profile, parsed.data);
  if (!res.ok) return res;

  revalidateContentPaths(unitId);
  return { ok: true, resetToDraft: res.data.resetToDraft };
}

export async function reorderActivityAction(
  unitId: string,
  activityId: string,
  direction: 'up' | 'down',
): Promise<{ ok: boolean; error?: string }> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = reorderSchema.safeParse({ id: activityId, direction });
  if (!parsed.success) return { ok: false, error: APP_COPY.errors.validation };

  const adminClient = createSupabaseAdminClient();
  const res = await reorderActivity(
    adminClient,
    actor.profile,
    parsed.data.id,
    parsed.data.direction,
  );
  if (res.ok) revalidateContentPaths(unitId);
  return res;
}

export async function duplicateActivityAction(
  unitId: string,
  activityId: string,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = uuidSchema.safeParse({ id: activityId });
  if (!parsed.success) return { ok: false, error: APP_COPY.errors.validation };

  const adminClient = createSupabaseAdminClient();
  const res = await duplicateActivity(adminClient, actor.profile, parsed.data.id);
  if (!res.ok) return res;

  revalidateContentPaths(unitId);
  return { ok: true, id: res.data.id };
}

export async function deleteActivityAction(
  unitId: string,
  activityId: string,
): Promise<{ ok: boolean; error?: string }> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = uuidSchema.safeParse({ id: activityId });
  if (!parsed.success) return { ok: false, error: APP_COPY.errors.validation };

  const adminClient = createSupabaseAdminClient();
  const res = await deleteActivity(adminClient, actor.profile, parsed.data.id);
  if (res.ok) revalidateContentPaths(unitId);
  return res;
}

const bulkStatusSchema = z.object({
  ids: z.array(z.string().uuid('ID tidak valid.')).min(1).max(200),
  nextStatus: z.enum(['draft', 'verified', 'published']),
});

const orderedIdsSchema = z.array(z.string().uuid('ID tidak valid.')).min(1).max(300);

export async function reorderUnitsByIdsAction(
  orderedIds: string[],
): Promise<{ ok: boolean; error?: string }> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = orderedIdsSchema.safeParse(orderedIds);
  if (!parsed.success) return { ok: false, error: APP_COPY.errors.validation };

  const adminClient = createSupabaseAdminClient();
  const res = await reorderUnitsByIds(adminClient, actor.profile, parsed.data);
  if (res.ok) revalidateContentPaths();
  return res;
}

export async function bulkTransitionUnitsAction(
  unitIds: string[],
  nextStatus: 'draft' | 'verified' | 'published',
  options?: { confirmVerification?: boolean; cascadeReadyActivities?: boolean },
): Promise<BulkTransitionResult> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = bulkStatusSchema.safeParse({ ids: unitIds, nextStatus });
  const parsedOpts = transitionOptionsSchema.safeParse(options);
  if (!parsed.success || !parsedOpts.success)
    return { ok: false, error: APP_COPY.errors.validation };

  const adminClient = createSupabaseAdminClient();
  const res = await bulkTransitionUnits(
    adminClient,
    actor.profile,
    parsed.data.ids,
    parsed.data.nextStatus,
    parsedOpts.data,
  );
  if (res.ok) revalidateContentPaths();
  return res;
}

export async function reorderActivitiesByIdsAction(
  unitId: string,
  orderedIds: string[],
): Promise<{ ok: boolean; error?: string }> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const unitCheck = uuidSchema.safeParse({ id: unitId });
  const idsCheck = orderedIdsSchema.safeParse(orderedIds);
  if (!unitCheck.success || !idsCheck.success) {
    return { ok: false, error: APP_COPY.errors.validation };
  }

  const adminClient = createSupabaseAdminClient();
  const res = await reorderActivitiesByIds(
    adminClient,
    actor.profile,
    unitCheck.data.id,
    idsCheck.data,
  );
  if (res.ok) revalidateContentPaths(unitCheck.data.id);
  return res;
}

export async function bulkTransitionActivitiesAction(
  unitId: string,
  activityIds: string[],
  nextStatus: 'draft' | 'verified' | 'published',
  options?: { confirmVerification?: boolean },
): Promise<BulkTransitionResult> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const unitCheck = uuidSchema.safeParse({ id: unitId });
  const parsed = bulkStatusSchema.safeParse({ ids: activityIds, nextStatus });
  const parsedOpts = transitionOptionsSchema.safeParse(options);
  if (!unitCheck.success || !parsed.success || !parsedOpts.success) {
    return { ok: false, error: APP_COPY.errors.validation };
  }

  const adminClient = createSupabaseAdminClient();
  const res = await bulkTransitionActivities(
    adminClient,
    actor.profile,
    unitCheck.data.id,
    parsed.data.ids,
    parsed.data.nextStatus,
    parsedOpts.data ? { confirmVerification: parsedOpts.data.confirmVerification } : undefined,
  );
  if (res.ok) revalidateContentPaths(unitCheck.data.id);
  return res;
}

export async function transitionActivityStatusAction(
  unitId: string,
  activityId: string,
  nextStatus: 'draft' | 'verified' | 'published',
  options?: { confirmVerification?: boolean },
): Promise<{ ok: boolean; error?: string }> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) return { ok: false, error: actor.error };

  const parsed = statusTransitionSchema.safeParse({ id: activityId, nextStatus });
  const parsedOpts = transitionOptionsSchema.safeParse(options);
  if (!parsed.success || !parsedOpts.success)
    return { ok: false, error: APP_COPY.errors.validation };

  const adminClient = createSupabaseAdminClient();
  const res = await transitionActivityStatus(
    adminClient,
    actor.profile,
    parsed.data.id,
    parsed.data.nextStatus,
    parsedOpts.data ? { confirmVerification: parsedOpts.data.confirmVerification } : undefined,
  );
  if (res.ok) revalidateContentPaths(unitId);
  return res;
}
