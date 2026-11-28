import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { parseContentDocument, type ContentDocument } from '@/lib/content/schema';
import type { Database, Json } from '@/lib/supabase/database.types';

export type LearningAdminClient = SupabaseClient<Database>;
export type MasteryLevel = Database['public']['Enums']['mastery_level'];
export type UnitLevelStatus = Database['public']['Enums']['unit_level_status'];
export type ActivityKind = Database['public']['Enums']['activity_kind'];

export interface StudentLevelIndicator {
  level: MasteryLevel;
  status: UnitLevelStatus;
  bestScorePct: number;
  lastScorePct: number;
  attemptsCount: number;
}

export interface StudentActiveAttemptBanner {
  attemptId: string;
  activityId: string;
  unitId: string;
  unitCode: string;
  unitTitle: string;
  activityTitle: string;
  level: MasteryLevel;
}

export interface StudentUnitListItem {
  id: string;
  code: string;
  grade: 10 | 11 | 12;
  title: string;
  summary: string;
  estMinutes: number;
  prerequisiteCodes: string[];
  indicators: StudentLevelIndicator[];
}

export interface StudentUnitActivityStep {
  id: string;
  kind: ActivityKind;
  level: MasteryLevel | null;
  subunitCode: string | null;
  title: string;
  sortOrder: number;
  estMinutes: number;
  completed: boolean;
  hasInProgressAttempt: boolean;
  bestScorePct: number | null;
}

export interface StudentUnitDetail {
  id: string;
  code: string;
  grade: 10 | 11 | 12;
  title: string;
  summary: string;
  learningObjectives: string[];
  estMinutes: number;
  prerequisites: Array<{ id: string; code: string; title: string }>;
  indicators: StudentLevelIndicator[];
  activities: StudentUnitActivityStep[];
  nextActivityId: string | null;
}

export interface StudentContentActivityDetail {
  activityId: string;
  unitId: string;
  unitCode: string;
  unitTitle: string;
  kind: Exclude<ActivityKind, 'QUIZ'>;
  title: string;
  estMinutes: number;
  contentJson: ContentDocument | null;
  videoUrl: string | null;
  completed: boolean;
  stepNumber: number;
  totalSteps: number;
  nextActivityId: string | null;
}

const LEVEL_ORDER: readonly MasteryLevel[] = ['FND', 'APP', 'ADV', 'MST'] as const;

function parseObjectives(raw: Json): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
}

function buildIndicators(
  progressRows: Array<{
    level: MasteryLevel;
    status: UnitLevelStatus;
    best_score_pct: number;
    last_score_pct: number;
    attempts_count: number;
  }>,
): StudentLevelIndicator[] {
  const byLevel = new Map(progressRows.map((row) => [row.level, row]));
  return LEVEL_ORDER.map((level) => {
    const found = byLevel.get(level);
    return {
      level,
      status: found?.status ?? 'not_started',
      bestScorePct: Number(found?.best_score_pct ?? 0),
      lastScorePct: Number(found?.last_score_pct ?? 0),
      attemptsCount: found?.attempts_count ?? 0,
    };
  });
}

/**
 * Mengambil daftar unit berstatus `published` dan sesi `in_progress` untuk siswa (`S1`).
 * Tidak pernah menyentuh tabel soal atau kunci.
 */
export async function listPublishedUnitsForStudent(
  adminClient: LearningAdminClient,
  studentId: string,
): Promise<{
  units: StudentUnitListItem[];
  activeAttempt: StudentActiveAttemptBanner | null;
}> {
  const [unitsRes, prereqsRes, progressRes, activeAttemptsRes] = await Promise.all([
    adminClient
      .from('units')
      .select('id, code, grade, title, summary, est_minutes, sort_order')
      .eq('status', 'published')
      .order('sort_order', { ascending: true })
      .order('code', { ascending: true }),
    adminClient.from('unit_prerequisites').select('unit_id, requires_unit_id'),
    adminClient
      .from('unit_level_progress')
      .select('unit_id, level, status, best_score_pct, last_score_pct, attempts_count')
      .eq('student_id', studentId),
    adminClient
      .from('attempts')
      .select('id, activity_id, unit_id, level, started_at')
      .eq('student_id', studentId)
      .eq('status', 'in_progress')
      .order('started_at', { ascending: false })
      .limit(1),
  ]);

  const units = unitsRes.data ?? [];
  const codeById = new Map(units.map((u) => [u.id, u.code]));
  const titleById = new Map(units.map((u) => [u.id, u.title]));

  const prereqsByUnit = new Map<string, string[]>();
  for (const row of prereqsRes.data ?? []) {
    const reqCode = codeById.get(row.requires_unit_id);
    if (!reqCode) continue;
    const list = prereqsByUnit.get(row.unit_id) ?? [];
    list.push(reqCode);
    prereqsByUnit.set(row.unit_id, list);
  }

  const progressByUnit = new Map<
    string,
    Array<{
      level: MasteryLevel;
      status: UnitLevelStatus;
      best_score_pct: number;
      last_score_pct: number;
      attempts_count: number;
    }>
  >();
  for (const row of progressRes.data ?? []) {
    const list = progressByUnit.get(row.unit_id) ?? [];
    list.push(row);
    progressByUnit.set(row.unit_id, list);
  }

  let activeAttempt: StudentActiveAttemptBanner | null = null;
  const firstAttempt = activeAttemptsRes.data?.[0];
  if (firstAttempt) {
    const unitCode = codeById.get(firstAttempt.unit_id);
    const unitTitle = titleById.get(firstAttempt.unit_id);
    if (unitCode && unitTitle) {
      const { data: act } = await adminClient
        .from('activities')
        .select('title, status')
        .eq('id', firstAttempt.activity_id)
        .maybeSingle();

      if (act && act.status === 'published') {
        activeAttempt = {
          attemptId: firstAttempt.id,
          activityId: firstAttempt.activity_id,
          unitId: firstAttempt.unit_id,
          unitCode,
          unitTitle,
          activityTitle: act.title,
          level: firstAttempt.level,
        };
      }
    }
  }

  return {
    units: units.map((u) => ({
      id: u.id,
      code: u.code,
      grade: u.grade as 10 | 11 | 12,
      title: u.title,
      summary: u.summary,
      estMinutes: u.est_minutes,
      prerequisiteCodes: prereqsByUnit.get(u.id) ?? [],
      indicators: buildIndicators(progressByUnit.get(u.id) ?? []),
    })),
    activeAttempt,
  };
}

/**
 * Mengambil detail unit terbit untuk layar S2 (`/belajar/[code]`).
 * Tidak pernah menyentuh tabel soal atau kunci.
 */
export async function getStudentUnitDetailByCode(
  adminClient: LearningAdminClient,
  studentId: string,
  rawCode: string,
): Promise<StudentUnitDetail | null> {
  const normalizedCode = rawCode.trim().toUpperCase();
  if (!normalizedCode) return null;

  const { data: unit } = await adminClient
    .from('units')
    .select('id, code, grade, title, summary, learning_objectives, est_minutes')
    .eq('code', normalizedCode)
    .eq('status', 'published')
    .maybeSingle();

  if (!unit) return null;

  const [prereqsRes, activitiesRes, progressRes, actProgressRes, attemptsRes] = await Promise.all([
    adminClient.from('unit_prerequisites').select('requires_unit_id').eq('unit_id', unit.id),
    adminClient
      .from('activities')
      .select('id, kind, level, subunit_code, title, sort_order, est_minutes')
      .eq('unit_id', unit.id)
      .eq('status', 'published')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    adminClient
      .from('unit_level_progress')
      .select('level, status, best_score_pct, last_score_pct, attempts_count')
      .eq('student_id', studentId)
      .eq('unit_id', unit.id),
    adminClient.from('activity_progress').select('activity_id').eq('student_id', studentId),
    adminClient
      .from('attempts')
      .select('activity_id, status, score_pct')
      .eq('student_id', studentId)
      .eq('unit_id', unit.id),
  ]);

  const prereqIds = (prereqsRes.data ?? []).map((r) => r.requires_unit_id);
  let prerequisites: Array<{ id: string; code: string; title: string }> = [];
  if (prereqIds.length > 0) {
    const { data: reqUnits } = await adminClient
      .from('units')
      .select('id, code, title')
      .in('id', prereqIds)
      .eq('status', 'published');
    prerequisites = reqUnits ?? [];
  }

  const completedActivityIds = new Set((actProgressRes.data ?? []).map((r) => r.activity_id));
  const inProgressActivityIds = new Set<string>();
  const bestScoreByActivity = new Map<string, number>();

  for (const att of attemptsRes.data ?? []) {
    if (att.status === 'in_progress') {
      inProgressActivityIds.add(att.activity_id);
    } else if (att.status === 'finished') {
      const prev = bestScoreByActivity.get(att.activity_id) ?? -1;
      if (Number(att.score_pct) > prev) {
        bestScoreByActivity.set(att.activity_id, Number(att.score_pct));
      }
    }
  }

  const activities: StudentUnitActivityStep[] = (activitiesRes.data ?? []).map((act) => {
    const bestScore = bestScoreByActivity.get(act.id) ?? null;
    const isCompleted = act.kind === 'QUIZ' ? bestScore !== null : completedActivityIds.has(act.id);

    return {
      id: act.id,
      kind: act.kind,
      level: act.level,
      subunitCode: act.subunit_code,
      title: act.title,
      sortOrder: act.sort_order,
      estMinutes: act.est_minutes,
      completed: isCompleted,
      hasInProgressAttempt: inProgressActivityIds.has(act.id),
      bestScorePct: bestScore,
    };
  });

  const firstInProgress = activities.find((a) => a.hasInProgressAttempt);
  const firstUnfinished = activities.find((a) => !a.completed);
  const nextActivityId = firstInProgress?.id ?? firstUnfinished?.id ?? activities[0]?.id ?? null;

  return {
    id: unit.id,
    code: unit.code,
    grade: unit.grade as 10 | 11 | 12,
    title: unit.title,
    summary: unit.summary,
    learningObjectives: parseObjectives(unit.learning_objectives),
    estMinutes: unit.est_minutes,
    prerequisites,
    indicators: buildIndicators(progressRes.data ?? []),
    activities,
    nextActivityId,
  };
}

/**
 * Mengambil aktivitas materi/contoh/video/refleksi untuk layar S3 (`/belajar/[code]/[activityId]`).
 */
export async function getStudentContentActivityDetail(
  adminClient: LearningAdminClient,
  studentId: string,
  unitCodeRaw: string,
  activityId: string,
): Promise<
  | { kind: 'not_found' }
  | { kind: 'quiz'; unitCode: string; unitId: string }
  | { kind: 'content'; data: StudentContentActivityDetail }
> {
  const normalizedCode = unitCodeRaw.trim().toUpperCase();
  if (!normalizedCode) return { kind: 'not_found' };

  const { data: unit } = await adminClient
    .from('units')
    .select('id, code, title, status')
    .eq('code', normalizedCode)
    .eq('status', 'published')
    .maybeSingle();

  if (!unit) return { kind: 'not_found' };

  const { data: unitActivities } = await adminClient
    .from('activities')
    .select('id, kind, title, sort_order, est_minutes, content_json, video_url, status')
    .eq('unit_id', unit.id)
    .eq('status', 'published')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });

  const publishedList = unitActivities ?? [];
  const index = publishedList.findIndex((a) => a.id === activityId);
  if (index === -1) return { kind: 'not_found' };

  const act = publishedList[index]!;
  if (act.kind === 'QUIZ') {
    return { kind: 'quiz', unitCode: unit.code, unitId: unit.id };
  }

  const { data: progress } = await adminClient
    .from('activity_progress')
    .select('activity_id')
    .eq('student_id', studentId)
    .eq('activity_id', act.id)
    .maybeSingle();

  const nextActivity = publishedList[index + 1] ?? null;

  return {
    kind: 'content',
    data: {
      activityId: act.id,
      unitId: unit.id,
      unitCode: unit.code,
      unitTitle: unit.title,
      kind: act.kind,
      title: act.title,
      estMinutes: act.est_minutes,
      contentJson: parseContentDocument(act.content_json),
      videoUrl: act.video_url,
      completed: Boolean(progress),
      stepNumber: index + 1,
      totalSteps: publishedList.length,
      nextActivityId: nextActivity?.id ?? null,
    },
  };
}

/**
 * Mencatat penyelesaian aktivitas materi/contoh/video/refleksi di `activity_progress` (FR-LRN-3).
 */
export async function completeContentActivity(
  adminClient: LearningAdminClient,
  studentId: string,
  activityId: string,
): Promise<
  { ok: true; unitCode: string; nextActivityId: string | null } | { ok: false; error: string }
> {
  const { data: act } = await adminClient
    .from('activities')
    .select('id, unit_id, kind, status')
    .eq('id', activityId)
    .maybeSingle();

  if (!act || act.status !== 'published' || act.kind === 'QUIZ') {
    return { ok: false, error: 'Aktivitas materi tidak ditemukan atau belum terbit.' };
  }

  const { data: unit } = await adminClient
    .from('units')
    .select('id, code, status')
    .eq('id', act.unit_id)
    .maybeSingle();

  if (!unit || unit.status !== 'published') {
    return { ok: false, error: 'Unit belum terbit.' };
  }

  const { error: upsertErr } = await adminClient.from('activity_progress').upsert(
    {
      student_id: studentId,
      activity_id: act.id,
      status: 'completed',
      completed_at: new Date().toISOString(),
    },
    { onConflict: 'student_id,activity_id' },
  );

  if (upsertErr) {
    return { ok: false, error: 'Gagal menyimpan kemajuan materi.' };
  }

  const { data: unitActivities } = await adminClient
    .from('activities')
    .select('id')
    .eq('unit_id', unit.id)
    .eq('status', 'published')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });

  const list = unitActivities ?? [];
  const idx = list.findIndex((a) => a.id === act.id);
  const nextActivityId = idx >= 0 ? (list[idx + 1]?.id ?? null) : null;

  return {
    ok: true,
    unitCode: unit.code,
    nextActivityId,
  };
}
