import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  contentDocumentSchema,
  createEmptyContentDocument,
  safeVideoUrlSchema,
  type ContentDocument,
} from '@/lib/content/schema';
import {
  isAutomaticQuestionType,
  shouldResetActivityStatus,
  shouldResetUnitStatus,
  validateStatusTransition,
  type ActivityKind,
  type ContentStatus,
} from '@/lib/content/status';
import { writeAuditLog } from '@/lib/server/audit';
import type { UserRole } from '@/lib/auth/redirect';
import type { Database, Json } from '@/lib/supabase/database.types';

export type ContentAdminClient = SupabaseClient<Database>;

export interface ContentActor {
  id: string;
  role: UserRole;
  isActive: boolean;
}

export interface TeacherUnitListItem {
  id: string;
  code: string;
  grade: 10 | 11 | 12;
  track: Database['public']['Enums']['learning_track'];
  title: string;
  summary: string;
  estMinutes: number;
  sortOrder: number;
  status: ContentStatus;
  isPublic: boolean;
  yearLabel: number | null;
  activityCount: number;
  publishedActivityCount: number;
  prerequisiteCodes: string[];
  updatedAt: string;
}

export interface TeacherActivityItem {
  id: string;
  unitId: string;
  subunitCode: string | null;
  kind: ActivityKind;
  level: Database['public']['Enums']['mastery_level'] | null;
  title: string;
  sortOrder: number;
  estMinutes: number;
  contentJson: ContentDocument | null;
  contentSchemaVersion: number;
  widgetKey: string | null;
  videoUrl: string | null;
  status: ContentStatus;
  verifiedBy: string | null;
  verifiedAt: string | null;
  totalQuestions: number;
  automaticQuestions: number;
  essayQuestions: number;
}

export interface TeacherUnitDetail {
  id: string;
  code: string;
  grade: 10 | 11 | 12;
  track: Database['public']['Enums']['learning_track'];
  title: string;
  summary: string;
  learningObjectives: string[];
  estMinutes: number;
  sortOrder: number;
  status: ContentStatus;
  isPublic: boolean;
  yearLabel: number | null;
  verifiedBy: string | null;
  verifiedByName: string | null;
  verifiedAt: string | null;
  publishedAt: string | null;
  prerequisiteIds: string[];
  activities: TeacherActivityItem[];
  allUnitsSummary: Array<{
    id: string;
    code: string;
    title: string;
    grade: 10 | 11 | 12;
  }>;
}

export type ContentServiceResult<T = void> =
  ([T] extends [void] ? { ok: true } : { ok: true; data: T }) | { ok: false; error: string };

export type BulkTransitionResult =
  | { ok: true; updatedCount: number; skippedCount: number; errors: string[] }
  | { ok: false; error: string };

const CONTENT_PERMISSION_ERROR =
  'Akun guru Anda belum memiliki izin menyunting konten. Hubungi pengelola utama untuk mengaktifkannya.';

export async function canActorEditContent(
  adminClient: ContentAdminClient,
  actor: ContentActor,
): Promise<boolean> {
  if (!actor.isActive) return false;
  if (actor.role === 'superadmin') return true;
  if (actor.role !== 'teacher') return false;

  const { data } = await adminClient
    .from('teacher_settings')
    .select('can_edit_content')
    .eq('teacher_id', actor.id)
    .maybeSingle();

  return Boolean(data?.can_edit_content);
}

function parseLearningObjectives(raw: Json): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
}

export async function listUnitsForTeacher(
  adminClient: ContentAdminClient,
): Promise<TeacherUnitListItem[]> {
  const [unitsRes, prereqRes, activitiesRes] = await Promise.all([
    adminClient
      .from('units')
      .select(
        'id, code, grade, track, title, summary, est_minutes, sort_order, status, is_public, year_label, updated_at',
      )
      .order('sort_order', { ascending: true })
      .order('code', { ascending: true }),
    adminClient.from('unit_prerequisites').select('unit_id, requires_unit_id'),
    adminClient.from('activities').select('id, unit_id, status'),
  ]);

  const units = unitsRes.data ?? [];
  const prereqs = prereqRes.data ?? [];
  const activities = activitiesRes.data ?? [];

  const codeById = new Map<string, string>();
  for (const unit of units) {
    codeById.set(unit.id, unit.code);
  }

  const prereqsByUnit = new Map<string, string[]>();
  for (const row of prereqs) {
    const reqCode = codeById.get(row.requires_unit_id);
    if (!reqCode) continue;
    const list = prereqsByUnit.get(row.unit_id) ?? [];
    list.push(reqCode);
    prereqsByUnit.set(row.unit_id, list);
  }

  const countsByUnit = new Map<string, { total: number; published: number }>();
  for (const act of activities) {
    const entry = countsByUnit.get(act.unit_id) ?? { total: 0, published: 0 };
    entry.total += 1;
    if (act.status === 'published') entry.published += 1;
    countsByUnit.set(act.unit_id, entry);
  }

  return units.map((u) => {
    const counts = countsByUnit.get(u.id) ?? { total: 0, published: 0 };
    return {
      id: u.id,
      code: u.code,
      grade: u.grade as 10 | 11 | 12,
      track: u.track,
      title: u.title,
      summary: u.summary,
      estMinutes: u.est_minutes,
      sortOrder: u.sort_order,
      status: u.status,
      isPublic: u.is_public,
      yearLabel: u.year_label,
      activityCount: counts.total,
      publishedActivityCount: counts.published,
      prerequisiteCodes: prereqsByUnit.get(u.id) ?? [],
      updatedAt: u.updated_at,
    };
  });
}

export async function getUnitDetailForTeacher(
  adminClient: ContentAdminClient,
  unitId: string,
): Promise<TeacherUnitDetail | null> {
  const { data: unit } = await adminClient.from('units').select('*').eq('id', unitId).maybeSingle();

  if (!unit) return null;

  const [prereqRes, activitiesRes, questionsRes, allUnitsRes, verifierRes] = await Promise.all([
    adminClient.from('unit_prerequisites').select('requires_unit_id').eq('unit_id', unitId),
    adminClient
      .from('activities')
      .select('*')
      .eq('unit_id', unitId)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    adminClient.from('questions').select('id, activity_id, type, status').eq('unit_id', unitId),
    adminClient
      .from('units')
      .select('id, code, title, grade')
      .order('sort_order', { ascending: true })
      .order('code', { ascending: true }),
    unit.verified_by
      ? adminClient.from('profiles').select('full_name').eq('id', unit.verified_by).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const questionCounts = new Map<string, { total: number; automatic: number; essay: number }>();
  for (const q of questionsRes.data ?? []) {
    const cur = questionCounts.get(q.activity_id) ?? { total: 0, automatic: 0, essay: 0 };
    cur.total += 1;
    if (isAutomaticQuestionType(q.type)) cur.automatic += 1;
    if (q.type === 'essay') cur.essay += 1;
    questionCounts.set(q.activity_id, cur);
  }

  const activities: TeacherActivityItem[] = (activitiesRes.data ?? []).map((act) => {
    const qCount = questionCounts.get(act.id) ?? { total: 0, automatic: 0, essay: 0 };
    const parsedContent = act.content_json
      ? contentDocumentSchema.safeParse(act.content_json)
      : null;
    return {
      id: act.id,
      unitId: act.unit_id,
      subunitCode: act.subunit_code,
      kind: act.kind,
      level: act.level,
      title: act.title,
      sortOrder: act.sort_order,
      estMinutes: act.est_minutes,
      contentJson: parsedContent?.success ? parsedContent.data : null,
      contentSchemaVersion: act.content_schema_version,
      widgetKey: act.widget_key,
      videoUrl: act.video_url,
      status: act.status,
      verifiedBy: act.verified_by,
      verifiedAt: act.verified_at,
      totalQuestions: qCount.total,
      automaticQuestions: qCount.automatic,
      essayQuestions: qCount.essay,
    };
  });

  return {
    id: unit.id,
    code: unit.code,
    grade: unit.grade as 10 | 11 | 12,
    track: unit.track,
    title: unit.title,
    summary: unit.summary,
    learningObjectives: parseLearningObjectives(unit.learning_objectives),
    estMinutes: unit.est_minutes,
    sortOrder: unit.sort_order,
    status: unit.status,
    isPublic: unit.is_public,
    yearLabel: unit.year_label,
    verifiedBy: unit.verified_by,
    verifiedByName: verifierRes.data?.full_name ?? null,
    verifiedAt: unit.verified_at,
    publishedAt: unit.published_at,
    prerequisiteIds: (prereqRes.data ?? []).map((p) => p.requires_unit_id),
    activities,
    allUnitsSummary: (allUnitsRes.data ?? []).map((u) => ({
      id: u.id,
      code: u.code,
      title: u.title,
      grade: u.grade as 10 | 11 | 12,
    })),
  };
}

export interface CreateUnitInput {
  code: string;
  grade: 10 | 11 | 12;
  track?: Database['public']['Enums']['learning_track'];
  title: string;
  summary: string;
  learningObjectives: string[];
  estMinutes: number;
  isPublic: boolean;
  yearLabel: number | null;
  prerequisiteIds?: string[];
}

export async function createUnit(
  adminClient: ContentAdminClient,
  actor: ContentActor,
  input: CreateUnitInput,
): Promise<ContentServiceResult<{ id: string; code: string }>> {
  if (!(await canActorEditContent(adminClient, actor))) {
    return { ok: false, error: CONTENT_PERMISSION_ERROR };
  }

  const normalizedCode = input.code.trim().toUpperCase();
  const { data: existingMax } = await adminClient
    .from('units')
    .select('sort_order')
    .order('sort_order', { ascending: false })
    .limit(1);

  const nextSortOrder = ((existingMax?.[0]?.sort_order as number | undefined) ?? 0) + 1;

  const { data: inserted, error } = await adminClient
    .from('units')
    .insert({
      code: normalizedCode,
      grade: input.grade,
      track: input.track ?? 'REG',
      title: input.title.trim(),
      summary: input.summary.trim(),
      learning_objectives: input.learningObjectives as unknown as Json,
      est_minutes: input.estMinutes,
      sort_order: nextSortOrder,
      status: 'draft',
      is_public: input.isPublic,
      year_label: input.yearLabel,
      created_by: actor.id,
    })
    .select('id, code')
    .single();

  if (error || !inserted) {
    if (error?.code === '23505') {
      return { ok: false, error: `Kode unit "${normalizedCode}" sudah digunakan.` };
    }
    return { ok: false, error: 'Gagal membuat unit baru.' };
  }

  const uniquePrereqs = [...new Set(input.prerequisiteIds ?? [])].filter(
    (id) => id !== inserted.id,
  );
  if (uniquePrereqs.length > 0) {
    await adminClient.from('unit_prerequisites').insert(
      uniquePrereqs.map((reqId) => ({
        unit_id: inserted.id,
        requires_unit_id: reqId,
      })),
    );
  }

  await writeAuditLog(adminClient, {
    actorId: actor.id,
    action: 'unit_created',
    entity: 'units',
    entityId: inserted.id,
    meta: { code: inserted.code, grade: input.grade },
  });

  return { ok: true, data: { id: inserted.id, code: inserted.code } };
}

export interface UpdateUnitInput {
  unitId: string;
  code: string;
  grade: 10 | 11 | 12;
  track: Database['public']['Enums']['learning_track'];
  title: string;
  summary: string;
  learningObjectives: string[];
  estMinutes: number;
  isPublic: boolean;
  yearLabel: number | null;
  prerequisiteIds: string[];
}

export async function updateUnit(
  adminClient: ContentAdminClient,
  actor: ContentActor,
  input: UpdateUnitInput,
): Promise<ContentServiceResult<{ resetToDraft: boolean }>> {
  if (!(await canActorEditContent(adminClient, actor))) {
    return { ok: false, error: CONTENT_PERMISSION_ERROR };
  }

  const [{ data: current }, { data: currentPrereqs }] = await Promise.all([
    adminClient.from('units').select('*').eq('id', input.unitId).maybeSingle(),
    adminClient.from('unit_prerequisites').select('requires_unit_id').eq('unit_id', input.unitId),
  ]);

  if (!current) {
    return { ok: false, error: 'Unit tidak ditemukan.' };
  }

  const normalizedCode = input.code.trim().toUpperCase();
  const cleanPrereqs = [...new Set(input.prerequisiteIds)].filter((id) => id !== input.unitId);

  const resetToDraft = shouldResetUnitStatus(
    {
      status: current.status,
      code: current.code,
      grade: current.grade,
      track: current.track,
      summary: current.summary,
      learningObjectives: parseLearningObjectives(current.learning_objectives),
      estMinutes: current.est_minutes,
      yearLabel: current.year_label,
      prerequisiteIds: (currentPrereqs ?? []).map((p) => p.requires_unit_id),
    },
    {
      code: normalizedCode,
      grade: input.grade,
      track: input.track,
      title: input.title.trim(),
      summary: input.summary.trim(),
      learningObjectives: input.learningObjectives,
      estMinutes: input.estMinutes,
      isPublic: input.isPublic,
      yearLabel: input.yearLabel,
      prerequisiteIds: cleanPrereqs,
    },
  );

  const updatePayload: Database['public']['Tables']['units']['Update'] = {
    code: normalizedCode,
    grade: input.grade,
    track: input.track,
    title: input.title.trim(),
    summary: input.summary.trim(),
    learning_objectives: input.learningObjectives as unknown as Json,
    est_minutes: input.estMinutes,
    is_public: input.isPublic,
    year_label: input.yearLabel,
  };

  if (resetToDraft) {
    updatePayload.status = 'draft';
    updatePayload.verified_by = null;
    updatePayload.verified_at = null;
    updatePayload.published_at = null;
  }

  const { error } = await adminClient.from('units').update(updatePayload).eq('id', input.unitId);

  if (error) {
    if (error.code === '23505') {
      return { ok: false, error: `Kode unit "${normalizedCode}" sudah digunakan.` };
    }
    return { ok: false, error: 'Gagal memperbarui unit.' };
  }

  await adminClient.from('unit_prerequisites').delete().eq('unit_id', input.unitId);
  if (cleanPrereqs.length > 0) {
    await adminClient.from('unit_prerequisites').insert(
      cleanPrereqs.map((reqId) => ({
        unit_id: input.unitId,
        requires_unit_id: reqId,
      })),
    );
  }

  await writeAuditLog(adminClient, {
    actorId: actor.id,
    action: 'unit_updated',
    entity: 'units',
    entityId: input.unitId,
    meta: { code: normalizedCode, resetToDraft },
  });

  return { ok: true, data: { resetToDraft } };
}

export async function reorderUnit(
  adminClient: ContentAdminClient,
  actor: ContentActor,
  unitId: string,
  direction: 'up' | 'down',
): Promise<ContentServiceResult> {
  if (!(await canActorEditContent(adminClient, actor))) {
    return { ok: false, error: CONTENT_PERMISSION_ERROR };
  }

  const { data: units } = await adminClient
    .from('units')
    .select('id, sort_order, code')
    .order('sort_order', { ascending: true })
    .order('code', { ascending: true });

  const list = units ?? [];
  const idx = list.findIndex((u) => u.id === unitId);
  if (idx === -1) {
    return { ok: false, error: 'Unit tidak ditemukan.' };
  }

  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= list.length) {
    return { ok: true };
  }

  const reordered = [...list];
  const [moved] = reordered.splice(idx, 1);
  reordered.splice(swapIdx, 0, moved!);

  await Promise.all(
    reordered.map((u, position) =>
      adminClient
        .from('units')
        .update({ sort_order: position + 1 })
        .eq('id', u.id),
    ),
  );

  await writeAuditLog(adminClient, {
    actorId: actor.id,
    action: 'unit_reordered',
    entity: 'units',
    entityId: unitId,
    meta: { direction },
  });

  return { ok: true };
}

export async function duplicateUnit(
  adminClient: ContentAdminClient,
  actor: ContentActor,
  unitId: string,
): Promise<ContentServiceResult<{ id: string; code: string }>> {
  if (!(await canActorEditContent(adminClient, actor))) {
    return { ok: false, error: CONTENT_PERMISSION_ERROR };
  }

  const { data: source } = await adminClient
    .from('units')
    .select('*')
    .eq('id', unitId)
    .maybeSingle();

  if (!source) {
    return { ok: false, error: 'Unit sumber tidak ditemukan.' };
  }

  const [{ data: existingCodes }, { data: prereqs }, { data: sourceActivities }] =
    await Promise.all([
      adminClient.from('units').select('code, sort_order'),
      adminClient.from('unit_prerequisites').select('requires_unit_id').eq('unit_id', unitId),
      adminClient
        .from('activities')
        .select('*')
        .eq('unit_id', unitId)
        .neq('kind', 'QUIZ')
        .order('sort_order', { ascending: true }),
    ]);

  const usedCodes = new Set((existingCodes ?? []).map((u) => u.code.toUpperCase()));
  let suffix = 1;
  let candidateCode = `${source.code}-SALIN`;
  while (usedCodes.has(candidateCode.toUpperCase())) {
    suffix += 1;
    candidateCode = `${source.code}-SALIN-${suffix}`;
  }

  const maxSortOrder = (existingCodes ?? []).reduce((max, u) => Math.max(max, u.sort_order), 0);

  // Trigger `on_unit_created_create_quizzes` otomatis membuat 4 aktivitas QUIZ.
  const { data: created, error } = await adminClient
    .from('units')
    .insert({
      code: candidateCode,
      grade: source.grade,
      track: source.track,
      title: `${source.title} (Salinan)`,
      summary: source.summary,
      learning_objectives: source.learning_objectives,
      est_minutes: source.est_minutes,
      sort_order: maxSortOrder + 1,
      status: 'draft',
      is_public: source.is_public,
      year_label: source.year_label,
      created_by: actor.id,
    })
    .select('id, code')
    .single();

  if (error || !created) {
    return { ok: false, error: 'Gagal menduplikasi unit.' };
  }

  if ((prereqs ?? []).length > 0) {
    await adminClient.from('unit_prerequisites').insert(
      (prereqs ?? []).map((p) => ({
        unit_id: created.id,
        requires_unit_id: p.requires_unit_id,
      })),
    );
  }

  if ((sourceActivities ?? []).length > 0) {
    await adminClient.from('activities').insert(
      (sourceActivities ?? []).map((act) => ({
        unit_id: created.id,
        subunit_code: act.subunit_code,
        kind: act.kind,
        level: act.level,
        title: act.title,
        sort_order: act.sort_order,
        est_minutes: act.est_minutes,
        content_json: act.content_json,
        content_schema_version: act.content_schema_version,
        widget_key: act.widget_key,
        video_url: act.video_url,
        status: 'draft' as const,
      })),
    );
  }

  await writeAuditLog(adminClient, {
    actorId: actor.id,
    action: 'unit_duplicated',
    entity: 'units',
    entityId: created.id,
    meta: { sourceUnitId: unitId, newCode: created.code },
  });

  return { ok: true, data: { id: created.id, code: created.code } };
}

export async function deleteUnit(
  adminClient: ContentAdminClient,
  actor: ContentActor,
  unitId: string,
): Promise<ContentServiceResult> {
  if (!(await canActorEditContent(adminClient, actor))) {
    return { ok: false, error: CONTENT_PERMISSION_ERROR };
  }

  const { data: unit } = await adminClient
    .from('units')
    .select('id, code')
    .eq('id', unitId)
    .maybeSingle();

  if (!unit) {
    return { ok: false, error: 'Unit tidak ditemukan.' };
  }

  const { error } = await adminClient.from('units').delete().eq('id', unitId);
  if (error) {
    return { ok: false, error: 'Gagal menghapus unit.' };
  }

  await writeAuditLog(adminClient, {
    actorId: actor.id,
    action: 'unit_deleted',
    entity: 'units',
    entityId: unitId,
    meta: { code: unit.code },
  });

  return { ok: true };
}

export async function transitionUnitStatus(
  adminClient: ContentAdminClient,
  actor: ContentActor,
  unitId: string,
  nextStatus: ContentStatus,
): Promise<ContentServiceResult> {
  if (!(await canActorEditContent(adminClient, actor))) {
    return { ok: false, error: CONTENT_PERMISSION_ERROR };
  }

  const { data: unit } = await adminClient
    .from('units')
    .select('id, code, status')
    .eq('id', unitId)
    .maybeSingle();

  if (!unit) {
    return { ok: false, error: 'Unit tidak ditemukan.' };
  }

  const check = validateStatusTransition({
    entity: 'unit',
    currentStatus: unit.status,
    nextStatus,
  });

  if (!check.ok) {
    return check;
  }

  const nowIso = new Date().toISOString();
  const patch: Database['public']['Tables']['units']['Update'] = { status: nextStatus };

  if (nextStatus === 'draft') {
    patch.verified_by = null;
    patch.verified_at = null;
    patch.published_at = null;
  } else if (nextStatus === 'verified') {
    patch.verified_by = actor.id;
    patch.verified_at = nowIso;
    patch.published_at = null;
  } else if (nextStatus === 'published') {
    patch.published_at = nowIso;
  }

  const { error } = await adminClient.from('units').update(patch).eq('id', unitId);
  if (error) {
    return { ok: false, error: 'Gagal memperbarui status unit.' };
  }

  await writeAuditLog(adminClient, {
    actorId: actor.id,
    action: 'unit_status_changed',
    entity: 'units',
    entityId: unitId,
    meta: { code: unit.code, from: unit.status, to: nextStatus },
  });

  return { ok: true };
}

export interface CreateActivityInput {
  unitId: string;
  kind: Exclude<ActivityKind, 'QUIZ'>;
  title: string;
  subunitCode?: string | null;
  estMinutes: number;
  videoUrl?: string | null;
}

export async function createActivity(
  adminClient: ContentAdminClient,
  actor: ContentActor,
  input: CreateActivityInput,
): Promise<ContentServiceResult<{ id: string }>> {
  if (!(await canActorEditContent(adminClient, actor))) {
    return { ok: false, error: CONTENT_PERMISSION_ERROR };
  }

  if (input.kind === 'VID' && input.videoUrl) {
    const urlCheck = safeVideoUrlSchema.safeParse(input.videoUrl);
    if (!urlCheck.success) {
      return { ok: false, error: urlCheck.error.issues[0]?.message ?? 'URL video tidak valid.' };
    }
  }

  const { data: existingActivities } = await adminClient
    .from('activities')
    .select('id, kind, sort_order')
    .eq('unit_id', input.unitId)
    .order('sort_order', { ascending: true });

  const nonQuizMax = (existingActivities ?? [])
    .filter((a) => a.kind !== 'QUIZ')
    .reduce((max, a) => Math.max(max, a.sort_order), 0);

  const defaultContent = input.kind === 'VID' ? null : createEmptyContentDocument();

  const { data: inserted, error } = await adminClient
    .from('activities')
    .insert({
      unit_id: input.unitId,
      kind: input.kind,
      title: input.title.trim(),
      subunit_code: input.subunitCode?.trim() || null,
      est_minutes: input.estMinutes,
      sort_order: nonQuizMax + 1,
      content_json: defaultContent as unknown as Json,
      content_schema_version: 1,
      video_url: input.kind === 'VID' ? input.videoUrl?.trim() || null : null,
      status: 'draft',
    })
    .select('id')
    .single();

  if (error || !inserted) {
    return { ok: false, error: 'Gagal menambahkan aktivitas.' };
  }

  await writeAuditLog(adminClient, {
    actorId: actor.id,
    action: 'activity_created',
    entity: 'activities',
    entityId: inserted.id,
    meta: { unitId: input.unitId, kind: input.kind },
  });

  return { ok: true, data: { id: inserted.id } };
}

export interface UpdateActivityInput {
  activityId: string;
  title: string;
  subunitCode: string | null;
  estMinutes: number;
  contentJson?: ContentDocument | null;
  videoUrl?: string | null;
}

export async function updateActivity(
  adminClient: ContentAdminClient,
  actor: ContentActor,
  input: UpdateActivityInput,
): Promise<ContentServiceResult<{ resetToDraft: boolean }>> {
  if (!(await canActorEditContent(adminClient, actor))) {
    return { ok: false, error: CONTENT_PERMISSION_ERROR };
  }

  const { data: current } = await adminClient
    .from('activities')
    .select('*')
    .eq('id', input.activityId)
    .maybeSingle();

  if (!current) {
    return { ok: false, error: 'Aktivitas tidak ditemukan.' };
  }

  let validatedContent = current.content_json;
  if (input.contentJson !== undefined) {
    if (input.contentJson === null) {
      validatedContent = null;
    } else {
      const parsed = contentDocumentSchema.safeParse(input.contentJson);
      if (!parsed.success) {
        return {
          ok: false,
          error: parsed.error.issues[0]?.message ?? 'Struktur blok konten tidak valid.',
        };
      }
      validatedContent = parsed.data as unknown as Json;
    }
  }

  let cleanVideoUrl = current.video_url;
  if (input.videoUrl !== undefined) {
    if (!input.videoUrl || !input.videoUrl.trim()) {
      cleanVideoUrl = null;
    } else {
      const urlCheck = safeVideoUrlSchema.safeParse(input.videoUrl);
      if (!urlCheck.success) {
        return { ok: false, error: urlCheck.error.issues[0]?.message ?? 'URL video tidak valid.' };
      }
      cleanVideoUrl = urlCheck.data;
    }
  }

  const resetToDraft = shouldResetActivityStatus(
    {
      status: current.status,
      subunitCode: current.subunit_code,
      kind: current.kind,
      level: current.level,
      estMinutes: current.est_minutes,
      contentJson: current.content_json,
      widgetKey: current.widget_key,
      videoUrl: current.video_url,
    },
    {
      subunitCode: input.subunitCode,
      title: input.title.trim(),
      estMinutes: input.estMinutes,
      contentJson: validatedContent,
      videoUrl: cleanVideoUrl,
    },
  );

  const updatePayload: Database['public']['Tables']['activities']['Update'] = {
    title: input.title.trim(),
    subunit_code: input.subunitCode?.trim() || null,
    est_minutes: input.estMinutes,
    content_json: validatedContent,
    video_url: cleanVideoUrl,
  };

  if (resetToDraft) {
    updatePayload.status = 'draft';
    updatePayload.verified_by = null;
    updatePayload.verified_at = null;
  }

  const { error } = await adminClient
    .from('activities')
    .update(updatePayload)
    .eq('id', input.activityId);

  if (error) {
    return { ok: false, error: 'Gagal menyimpan aktivitas.' };
  }

  await writeAuditLog(adminClient, {
    actorId: actor.id,
    action: 'activity_updated',
    entity: 'activities',
    entityId: input.activityId,
    meta: { unitId: current.unit_id, resetToDraft },
  });

  return { ok: true, data: { resetToDraft } };
}

export async function reorderActivity(
  adminClient: ContentAdminClient,
  actor: ContentActor,
  activityId: string,
  direction: 'up' | 'down',
): Promise<ContentServiceResult> {
  if (!(await canActorEditContent(adminClient, actor))) {
    return { ok: false, error: CONTENT_PERMISSION_ERROR };
  }

  const { data: target } = await adminClient
    .from('activities')
    .select('id, unit_id')
    .eq('id', activityId)
    .maybeSingle();

  if (!target) {
    return { ok: false, error: 'Aktivitas tidak ditemukan.' };
  }

  const { data: activities } = await adminClient
    .from('activities')
    .select('id, sort_order, created_at')
    .eq('unit_id', target.unit_id)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });

  const list = activities ?? [];
  const idx = list.findIndex((a) => a.id === activityId);
  if (idx === -1) return { ok: false, error: 'Aktivitas tidak ditemukan.' };

  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= list.length) {
    return { ok: true };
  }

  const reordered = [...list];
  const [moved] = reordered.splice(idx, 1);
  reordered.splice(swapIdx, 0, moved!);

  await Promise.all(
    reordered.map((act, position) =>
      adminClient
        .from('activities')
        .update({ sort_order: position + 1 })
        .eq('id', act.id),
    ),
  );

  await writeAuditLog(adminClient, {
    actorId: actor.id,
    action: 'activity_reordered',
    entity: 'activities',
    entityId: activityId,
    meta: { unitId: target.unit_id, direction },
  });

  return { ok: true };
}

export async function duplicateActivity(
  adminClient: ContentAdminClient,
  actor: ContentActor,
  activityId: string,
): Promise<ContentServiceResult<{ id: string }>> {
  if (!(await canActorEditContent(adminClient, actor))) {
    return { ok: false, error: CONTENT_PERMISSION_ERROR };
  }

  const { data: source } = await adminClient
    .from('activities')
    .select('*')
    .eq('id', activityId)
    .maybeSingle();

  if (!source) {
    return { ok: false, error: 'Aktivitas tidak ditemukan.' };
  }

  if (source.kind === 'QUIZ') {
    return {
      ok: false,
      error:
        'Aktivitas kuis per level dikelola otomatis satu per level dan tidak dapat diduplikasi.',
    };
  }

  const { data: unitActivities } = await adminClient
    .from('activities')
    .select('sort_order')
    .eq('unit_id', source.unit_id);

  const maxSortOrder = (unitActivities ?? []).reduce((m, a) => Math.max(m, a.sort_order), 0);

  const { data: inserted, error } = await adminClient
    .from('activities')
    .insert({
      unit_id: source.unit_id,
      subunit_code: source.subunit_code,
      kind: source.kind,
      level: source.level,
      title: `${source.title} (Salinan)`,
      sort_order: maxSortOrder + 1,
      est_minutes: source.est_minutes,
      content_json: source.content_json,
      content_schema_version: source.content_schema_version,
      widget_key: source.widget_key,
      video_url: source.video_url,
      status: 'draft',
    })
    .select('id')
    .single();

  if (error || !inserted) {
    return { ok: false, error: 'Gagal menduplikasi aktivitas.' };
  }

  await writeAuditLog(adminClient, {
    actorId: actor.id,
    action: 'activity_duplicated',
    entity: 'activities',
    entityId: inserted.id,
    meta: { sourceActivityId: activityId, unitId: source.unit_id },
  });

  return { ok: true, data: { id: inserted.id } };
}

export async function deleteActivity(
  adminClient: ContentAdminClient,
  actor: ContentActor,
  activityId: string,
): Promise<ContentServiceResult> {
  if (!(await canActorEditContent(adminClient, actor))) {
    return { ok: false, error: CONTENT_PERMISSION_ERROR };
  }

  const { data: activity } = await adminClient
    .from('activities')
    .select('id, unit_id, kind, title')
    .eq('id', activityId)
    .maybeSingle();

  if (!activity) {
    return { ok: false, error: 'Aktivitas tidak ditemukan.' };
  }

  if (activity.kind === 'QUIZ') {
    return {
      ok: false,
      error: 'Aktivitas kuis level bawaan unit tidak dapat dihapus.',
    };
  }

  const { error } = await adminClient.from('activities').delete().eq('id', activityId);
  if (error) {
    return { ok: false, error: 'Gagal menghapus aktivitas.' };
  }

  await writeAuditLog(adminClient, {
    actorId: actor.id,
    action: 'activity_deleted',
    entity: 'activities',
    entityId: activityId,
    meta: { unitId: activity.unit_id, kind: activity.kind, title: activity.title },
  });

  return { ok: true };
}

export async function transitionActivityStatus(
  adminClient: ContentAdminClient,
  actor: ContentActor,
  activityId: string,
  nextStatus: ContentStatus,
): Promise<ContentServiceResult> {
  if (!(await canActorEditContent(adminClient, actor))) {
    return { ok: false, error: CONTENT_PERMISSION_ERROR };
  }

  const { data: activity } = await adminClient
    .from('activities')
    .select('id, unit_id, kind, status')
    .eq('id', activityId)
    .maybeSingle();

  if (!activity) {
    return { ok: false, error: 'Aktivitas tidak ditemukan.' };
  }

  let automaticQuestionCount = 0;
  if (activity.kind === 'QUIZ') {
    const { data: questions } = await adminClient
      .from('questions')
      .select('id, type')
      .eq('activity_id', activityId);

    automaticQuestionCount = (questions ?? []).filter((q) =>
      isAutomaticQuestionType(q.type),
    ).length;
  }

  const check = validateStatusTransition({
    entity: 'activity',
    currentStatus: activity.status,
    nextStatus,
    activityKind: activity.kind,
    automaticQuestionCount,
  });

  if (!check.ok) {
    return check;
  }

  const nowIso = new Date().toISOString();
  const patch: Database['public']['Tables']['activities']['Update'] = { status: nextStatus };

  if (nextStatus === 'draft') {
    patch.verified_by = null;
    patch.verified_at = null;
  } else if (nextStatus === 'verified') {
    patch.verified_by = actor.id;
    patch.verified_at = nowIso;
  }

  const { error } = await adminClient.from('activities').update(patch).eq('id', activityId);

  if (error) {
    return { ok: false, error: 'Gagal memperbarui status aktivitas.' };
  }

  await writeAuditLog(adminClient, {
    actorId: actor.id,
    action: 'activity_status_changed',
    entity: 'activities',
    entityId: activityId,
    meta: {
      unitId: activity.unit_id,
      kind: activity.kind,
      from: activity.status,
      to: nextStatus,
    },
  });

  return { ok: true };
}

/**
 * Mengurutkan ulang daftar bab berdasarkan array ID (untuk drag-and-drop maupun subset filter).
 */
export async function reorderUnitsByIds(
  adminClient: ContentAdminClient,
  actor: ContentActor,
  orderedIds: string[],
): Promise<ContentServiceResult> {
  if (!(await canActorEditContent(adminClient, actor))) {
    return { ok: false, error: CONTENT_PERMISSION_ERROR };
  }

  const uniqueOrderedIds = [...new Set(orderedIds)];
  if (uniqueOrderedIds.length === 0) {
    return { ok: true };
  }

  const { data: units } = await adminClient
    .from('units')
    .select('id, sort_order, code')
    .order('sort_order', { ascending: true })
    .order('code', { ascending: true });

  const list = units ?? [];
  if (list.length === 0) return { ok: true };

  const byId = new Map(list.map((u) => [u.id, u]));
  const orderedExisting = uniqueOrderedIds
    .map((id) => byId.get(id))
    .filter((u): u is NonNullable<typeof u> => Boolean(u));

  if (orderedExisting.length < 2) {
    return { ok: true };
  }

  const orderedSet = new Set(orderedExisting.map((u) => u.id));
  let cursor = 0;
  const finalList = list.map((u) => {
    if (orderedSet.has(u.id)) {
      const replacement = orderedExisting[cursor]!;
      cursor += 1;
      return replacement;
    }
    return u;
  });

  await Promise.all(
    finalList.map((u, position) =>
      adminClient
        .from('units')
        .update({ sort_order: position + 1 })
        .eq('id', u.id),
    ),
  );

  await writeAuditLog(adminClient, {
    actorId: actor.id,
    action: 'units_reordered_batch',
    entity: 'units',
    entityId: orderedExisting[0]!.id,
    meta: { count: orderedExisting.length },
  });

  return { ok: true };
}

/**
 * Mengubah status banyak bab sekaligus (`draft` / `verified` / `published`).
 */
export async function bulkTransitionUnits(
  adminClient: ContentAdminClient,
  actor: ContentActor,
  unitIds: string[],
  nextStatus: ContentStatus,
): Promise<BulkTransitionResult> {
  if (!(await canActorEditContent(adminClient, actor))) {
    return { ok: false, error: CONTENT_PERMISSION_ERROR };
  }

  const uniqueIds = [...new Set(unitIds)];
  if (uniqueIds.length === 0) {
    return { ok: true, updatedCount: 0, skippedCount: 0, errors: [] };
  }

  const { data: rows } = await adminClient
    .from('units')
    .select('id, code, status')
    .in('id', uniqueIds);

  const nowIso = new Date().toISOString();
  let updatedCount = 0;
  let skippedCount = 0;
  const errors: string[] = [];

  for (const unit of rows ?? []) {
    if (unit.status === nextStatus) {
      skippedCount += 1;
      continue;
    }

    const check = validateStatusTransition({
      entity: 'unit',
      currentStatus: unit.status,
      nextStatus,
    });
    if (!check.ok) {
      skippedCount += 1;
      errors.push(`${unit.code}: ${check.error}`);
      continue;
    }

    const patch: Database['public']['Tables']['units']['Update'] = { status: nextStatus };
    if (nextStatus === 'draft') {
      patch.verified_by = null;
      patch.verified_at = null;
      patch.published_at = null;
    } else if (nextStatus === 'verified') {
      patch.verified_by = actor.id;
      patch.verified_at = nowIso;
      patch.published_at = null;
    } else if (nextStatus === 'published') {
      patch.published_at = nowIso;
    }

    const { error } = await adminClient.from('units').update(patch).eq('id', unit.id);
    if (error) {
      skippedCount += 1;
      errors.push(`${unit.code}: gagal memperbarui status.`);
    } else {
      updatedCount += 1;
    }
  }

  if (updatedCount > 0) {
    await writeAuditLog(adminClient, {
      actorId: actor.id,
      action: 'units_status_bulk_changed',
      entity: 'units',
      entityId: uniqueIds[0]!,
      meta: { to: nextStatus, updatedCount, skippedCount },
    });
  }

  return { ok: true, updatedCount, skippedCount, errors };
}

/**
 * Mengurutkan ulang aktivitas dalam satu bab berdasarkan array ID (BE-5).
 */
export async function reorderActivitiesByIds(
  adminClient: ContentAdminClient,
  actor: ContentActor,
  unitId: string,
  orderedIds: string[],
): Promise<ContentServiceResult> {
  if (!(await canActorEditContent(adminClient, actor))) {
    return { ok: false, error: CONTENT_PERMISSION_ERROR };
  }

  const uniqueOrderedIds = [...new Set(orderedIds)];
  if (uniqueOrderedIds.length === 0) {
    return { ok: true };
  }

  const { data: activities } = await adminClient
    .from('activities')
    .select('id, sort_order, created_at')
    .eq('unit_id', unitId)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });

  const list = activities ?? [];
  if (list.length === 0) return { ok: true };

  const byId = new Map(list.map((a) => [a.id, a]));
  const orderedExisting = uniqueOrderedIds
    .map((id) => byId.get(id))
    .filter((a): a is NonNullable<typeof a> => Boolean(a));

  if (orderedExisting.length < 2) {
    return { ok: true };
  }

  const orderedSet = new Set(orderedExisting.map((a) => a.id));
  let cursor = 0;
  const finalList = list.map((a) => {
    if (orderedSet.has(a.id)) {
      const replacement = orderedExisting[cursor]!;
      cursor += 1;
      return replacement;
    }
    return a;
  });

  await Promise.all(
    finalList.map((act, position) =>
      adminClient
        .from('activities')
        .update({ sort_order: position + 1 })
        .eq('id', act.id),
    ),
  );

  await writeAuditLog(adminClient, {
    actorId: actor.id,
    action: 'activities_reordered_batch',
    entity: 'activities',
    entityId: unitId,
    meta: { unitId, count: orderedExisting.length },
  });

  return { ok: true };
}

/**
 * Mengubah status banyak aktivitas sekaligus dalam satu bab (BE-6).
 */
export async function bulkTransitionActivities(
  adminClient: ContentAdminClient,
  actor: ContentActor,
  unitId: string,
  activityIds: string[],
  nextStatus: ContentStatus,
): Promise<BulkTransitionResult> {
  if (!(await canActorEditContent(adminClient, actor))) {
    return { ok: false, error: CONTENT_PERMISSION_ERROR };
  }

  const uniqueIds = [...new Set(activityIds)];
  if (uniqueIds.length === 0) {
    return { ok: true, updatedCount: 0, skippedCount: 0, errors: [] };
  }

  const [{ data: activities }, { data: questions }] = await Promise.all([
    adminClient
      .from('activities')
      .select('id, unit_id, title, kind, status')
      .eq('unit_id', unitId)
      .in('id', uniqueIds),
    adminClient.from('questions').select('id, activity_id, type').in('activity_id', uniqueIds),
  ]);

  const autoCounts = new Map<string, number>();
  for (const q of questions ?? []) {
    if (isAutomaticQuestionType(q.type)) {
      autoCounts.set(q.activity_id, (autoCounts.get(q.activity_id) ?? 0) + 1);
    }
  }

  const nowIso = new Date().toISOString();
  let updatedCount = 0;
  let skippedCount = 0;
  const errors: string[] = [];

  for (const act of activities ?? []) {
    if (act.status === nextStatus) {
      skippedCount += 1;
      continue;
    }

    const check = validateStatusTransition({
      entity: 'activity',
      currentStatus: act.status,
      nextStatus,
      activityKind: act.kind,
      automaticQuestionCount: autoCounts.get(act.id) ?? 0,
    });
    if (!check.ok) {
      skippedCount += 1;
      errors.push(`${act.title}: ${check.error}`);
      continue;
    }

    const patch: Database['public']['Tables']['activities']['Update'] = { status: nextStatus };
    if (nextStatus === 'draft') {
      patch.verified_by = null;
      patch.verified_at = null;
    } else if (nextStatus === 'verified') {
      patch.verified_by = actor.id;
      patch.verified_at = nowIso;
    }

    const { error } = await adminClient.from('activities').update(patch).eq('id', act.id);
    if (error) {
      skippedCount += 1;
      errors.push(`${act.title}: gagal memperbarui status.`);
    } else {
      updatedCount += 1;
    }
  }

  if (updatedCount > 0) {
    await writeAuditLog(adminClient, {
      actorId: actor.id,
      action: 'activities_status_bulk_changed',
      entity: 'activities',
      entityId: unitId,
      meta: { unitId, to: nextStatus, updatedCount, skippedCount },
    });
  }

  return { ok: true, updatedCount, skippedCount, errors };
}
