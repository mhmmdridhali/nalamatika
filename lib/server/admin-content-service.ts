import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ContentStatus, ActivityKind } from '@/lib/content/status';
import { MASTERY_LEVEL_ORDER, type MasteryLevelCode } from '@/lib/mastery/rules';
import type { Database, Json } from '@/lib/supabase/database.types';

export type AdminContentClient = SupabaseClient<Database>;

export interface AdminContentActivitySummary {
  id: string;
  title: string;
  kind: ActivityKind;
  level: MasteryLevelCode | null;
  status: ContentStatus;
  estMinutes: number;
  sortOrder: number;
  questionCount: number;
  verifiedByName: string | null;
  verifiedAt: string | null;
}

export interface AdminContentUnitItem {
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
  visibility: 'private' | 'public';
  isPublic: boolean;
  createdById: string | null;
  createdByName: string | null;
  verifiedById: string | null;
  verifiedByName: string | null;
  verifiedAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  activityCount: number;
  publishedActivityCount: number;
  questionCount: number;
  attemptCount: number;
  questionCountByLevel: Record<MasteryLevelCode, number>;
  activities: AdminContentActivitySummary[];
}

function parseLearningObjectives(raw: Json): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
}

function createEmptyLevelCounts(): Record<MasteryLevelCode, number> {
  return {
    FND: 0,
    APP: 0,
    ADV: 0,
    MST: 0,
  };
}

/**
 * Mengambil ringkasan seluruh bab, aktivitas, sebaran level soal, serta identitas pembuat dan pemeriksa
 * untuk pantauan Superadmin di `/admin/konten`.
 * Tidak pernah membaca `question_keys` maupun `teacher_notes`.
 */
export async function getAdminContentOverview(params: {
  adminClient: AdminContentClient;
}): Promise<AdminContentUnitItem[]> {
  const { adminClient } = params;

  const [unitsRes, activitiesRes, questionsRes, attemptsRes] = await Promise.all([
    adminClient
      .from('units')
      .select(
        'id, code, grade, track, title, summary, learning_objectives, est_minutes, sort_order, status, visibility, is_public, created_by, verified_by, verified_at, published_at, created_at, updated_at',
      )
      .order('sort_order', { ascending: true })
      .order('code', { ascending: true }),
    adminClient
      .from('activities')
      .select(
        'id, unit_id, title, kind, level, status, est_minutes, sort_order, verified_by, verified_at',
      )
      .order('sort_order', { ascending: true }),
    adminClient.from('questions').select('id, unit_id, activity_id, level, status'),
    adminClient.from('attempts').select('unit_id'),
  ]);

  const units = unitsRes.data ?? [];
  const activities = activitiesRes.data ?? [];
  const questions = questionsRes.data ?? [];
  const attempts = attemptsRes.data ?? [];

  const profileIds = new Set<string>();
  for (const unit of units) {
    if (unit.created_by) profileIds.add(unit.created_by);
    if (unit.verified_by) profileIds.add(unit.verified_by);
  }
  for (const act of activities) {
    if (act.verified_by) profileIds.add(act.verified_by);
  }

  const profileNameMap = new Map<string, string>();
  if (profileIds.size > 0) {
    const { data: profiles } = await adminClient
      .from('profiles')
      .select('id, full_name, email')
      .in('id', [...profileIds]);

    for (const profile of profiles ?? []) {
      const displayName = profile.full_name.trim() || profile.email;
      profileNameMap.set(profile.id, displayName);
    }
  }

  const questionCountByActivity = new Map<string, number>();
  const questionCountByUnit = new Map<string, number>();
  const questionLevelsByUnit = new Map<string, Record<MasteryLevelCode, number>>();
  const attemptCountByUnit = new Map<string, number>();

  for (const att of attempts) {
    attemptCountByUnit.set(att.unit_id, (attemptCountByUnit.get(att.unit_id) ?? 0) + 1);
  }

  for (const q of questions) {
    questionCountByActivity.set(
      q.activity_id,
      (questionCountByActivity.get(q.activity_id) ?? 0) + 1,
    );
    questionCountByUnit.set(q.unit_id, (questionCountByUnit.get(q.unit_id) ?? 0) + 1);

    const levelMap = questionLevelsByUnit.get(q.unit_id) ?? createEmptyLevelCounts();
    if (MASTERY_LEVEL_ORDER.includes(q.level)) {
      levelMap[q.level] += 1;
    }
    questionLevelsByUnit.set(q.unit_id, levelMap);
  }

  const activitiesByUnit = new Map<string, AdminContentActivitySummary[]>();
  const activityCountsByUnit = new Map<string, { total: number; published: number }>();

  for (const act of activities) {
    const counts = activityCountsByUnit.get(act.unit_id) ?? { total: 0, published: 0 };
    counts.total += 1;
    if (act.status === 'published') counts.published += 1;
    activityCountsByUnit.set(act.unit_id, counts);

    const list = activitiesByUnit.get(act.unit_id) ?? [];
    list.push({
      id: act.id,
      title: act.title,
      kind: act.kind,
      level: act.level,
      status: act.status,
      estMinutes: act.est_minutes,
      sortOrder: act.sort_order,
      questionCount: questionCountByActivity.get(act.id) ?? 0,
      verifiedByName: act.verified_by ? (profileNameMap.get(act.verified_by) ?? null) : null,
      verifiedAt: act.verified_at,
    });
    activitiesByUnit.set(act.unit_id, list);
  }

  return units.map((unit) => {
    const actCounts = activityCountsByUnit.get(unit.id) ?? { total: 0, published: 0 };
    return {
      id: unit.id,
      code: unit.code,
      grade: (unit.grade === 11 ? 11 : unit.grade === 12 ? 12 : 10) as 10 | 11 | 12,
      track: unit.track,
      title: unit.title,
      summary: unit.summary,
      learningObjectives: parseLearningObjectives(unit.learning_objectives),
      estMinutes: unit.est_minutes,
      sortOrder: unit.sort_order,
      status: unit.status,
      visibility: unit.visibility === 'private' ? 'private' : 'public',
      isPublic: unit.is_public,
      createdById: unit.created_by,
      createdByName: unit.created_by ? (profileNameMap.get(unit.created_by) ?? null) : null,
      verifiedById: unit.verified_by,
      verifiedByName: unit.verified_by ? (profileNameMap.get(unit.verified_by) ?? null) : null,
      verifiedAt: unit.verified_at,
      publishedAt: unit.published_at,
      createdAt: unit.created_at,
      updatedAt: unit.updated_at,
      activityCount: actCounts.total,
      publishedActivityCount: actCounts.published,
      questionCount: questionCountByUnit.get(unit.id) ?? 0,
      attemptCount: attemptCountByUnit.get(unit.id) ?? 0,
      questionCountByLevel: questionLevelsByUnit.get(unit.id) ?? createEmptyLevelCounts(),
      activities: activitiesByUnit.get(unit.id) ?? [],
    };
  });
}
