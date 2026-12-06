import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { parseContentDocument, type ContentDocument } from '@/lib/content/schema';
import {
  buildUnitLevelIndicators,
  computeStudyStreak,
  getLocalDateKey,
  type MasteryDisplayStatus,
  type StudyStreakSummary,
  type UnitLevelIndicatorState,
} from '@/lib/mastery';
import {
  awardXpEventsIdempotent,
  checkLevelAccessForStudent,
  completeMatchingRecommendations,
  getMasteryRuntimeSettings,
  recordStudyDayActivity,
  type StudentRecommendationItem,
} from '@/lib/server/progress-service';
import type { Database, Json } from '@/lib/supabase/database.types';

export type LearningAdminClient = SupabaseClient<Database>;
export type MasteryLevel = Database['public']['Enums']['mastery_level'];
export type UnitLevelStatus = Database['public']['Enums']['unit_level_status'];
export type ActivityKind = Database['public']['Enums']['activity_kind'];

export type StudentLevelIndicator = UnitLevelIndicatorState;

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
  unmetPrerequisiteCodes: string[];
  isRecommended: boolean;
  recommendationNote: string | null;
  recommendedLevel: MasteryLevel | null;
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
  locked: boolean;
  lockReason: string | null;
  unlockedByTeacher: boolean;
  indicatorStatus: MasteryDisplayStatus | null;
}

export interface StudentUnitDetail {
  id: string;
  code: string;
  grade: 10 | 11 | 12;
  title: string;
  summary: string;
  learningObjectives: string[];
  estMinutes: number;
  prerequisites: Array<{ id: string; code: string; title: string; achieved: boolean }>;
  activeRecommendation: StudentRecommendationItem | null;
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

function parseObjectives(raw: Json): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
}

export async function getStudentActiveTeacherId(
  adminClient: LearningAdminClient,
  studentId: string,
): Promise<string | null> {
  const { data } = await adminClient
    .from('teacher_students')
    .select('teacher_id')
    .eq('student_id', studentId)
    .eq('status', 'active')
    .maybeSingle();

  return data?.teacher_id ?? null;
}

export function isStudentAllowedToAccessUnit(
  unit: { status?: string; visibility?: string | null; created_by?: string | null },
  activeTeacherId: string | null,
): boolean {
  if (unit.status && unit.status !== 'published') return false;
  const visibility = unit.visibility === 'private' ? 'private' : 'public';
  if (visibility === 'public') return true;
  return Boolean(activeTeacherId && unit.created_by && unit.created_by === activeTeacherId);
}

/**
 * Mengambil daftar unit berstatus `published`, rekomendasi guru, XP, hari belajar,
 * dan sesi `in_progress` untuk siswa (`S1`). Tidak pernah menyentuh tabel soal atau kunci.
 */
export async function listPublishedUnitsForStudent(
  adminClient: LearningAdminClient,
  studentId: string,
): Promise<{
  units: StudentUnitListItem[];
  activeAttempt: StudentActiveAttemptBanner | null;
  recommendations: StudentRecommendationItem[];
  totalXp: number;
  streak: StudyStreakSummary;
}> {
  const [
    settings,
    unitsRes,
    prereqsRes,
    progressRes,
    unlocksRes,
    recsRes,
    activeAttemptsRes,
    xpRes,
    studyDaysRes,
  ] = await Promise.all([
    getMasteryRuntimeSettings(adminClient),
    adminClient
      .from('units')
      .select('id, code, grade, title, summary, est_minutes, sort_order, visibility, created_by')
      .eq('status', 'published')
      .order('sort_order', { ascending: true })
      .order('code', { ascending: true }),
    adminClient.from('unit_prerequisites').select('unit_id, requires_unit_id'),
    adminClient
      .from('unit_level_progress')
      .select('unit_id, level, status, best_score_pct, last_score_pct, attempts_count, achieved_at')
      .eq('student_id', studentId),
    adminClient.from('level_unlocks').select('unit_id, level').eq('student_id', studentId),
    adminClient
      .from('recommendations')
      .select('id, unit_id, level, note, created_at, done_at')
      .eq('student_id', studentId)
      .order('created_at', { ascending: false }),
    adminClient
      .from('attempts')
      .select('id, activity_id, unit_id, level, started_at')
      .eq('student_id', studentId)
      .eq('status', 'in_progress')
      .order('started_at', { ascending: false })
      .limit(1),
    adminClient.from('xp_events').select('amount').eq('student_id', studentId),
    adminClient.from('study_days').select('day').eq('student_id', studentId),
  ]);

  const rawUnits = unitsRes.data ?? [];
  const activeTeacherId = rawUnits.some((u) => u.visibility === 'private')
    ? await getStudentActiveTeacherId(adminClient, studentId)
    : null;
  const units = rawUnits.filter((u) => isStudentAllowedToAccessUnit(u, activeTeacherId));
  const codeById = new Map(units.map((u) => [u.id, u.code]));
  const titleById = new Map(units.map((u) => [u.id, u.title]));

  const prereqIdsByUnit = new Map<string, string[]>();
  const prereqsByUnit = new Map<string, string[]>();
  for (const row of prereqsRes.data ?? []) {
    const reqCode = codeById.get(row.requires_unit_id);
    if (!reqCode) continue;
    const codeList = prereqsByUnit.get(row.unit_id) ?? [];
    codeList.push(reqCode);
    prereqsByUnit.set(row.unit_id, codeList);

    const idList = prereqIdsByUnit.get(row.unit_id) ?? [];
    idList.push(row.requires_unit_id);
    prereqIdsByUnit.set(row.unit_id, idList);
  }

  const progressByUnit = new Map<
    string,
    Array<{
      level: MasteryLevel;
      status: UnitLevelStatus;
      best_score_pct: number;
      last_score_pct: number;
      attempts_count: number;
      achieved_at?: string | null;
    }>
  >();
  const fndAchievedUnitIds = new Set<string>();
  for (const row of progressRes.data ?? []) {
    const list = progressByUnit.get(row.unit_id) ?? [];
    list.push(row);
    progressByUnit.set(row.unit_id, list);
    if (row.level === 'FND' && row.status === 'achieved') {
      fndAchievedUnitIds.add(row.unit_id);
    }
  }

  const unlocksByUnit = new Map<string, Set<MasteryLevel>>();
  for (const row of unlocksRes.data ?? []) {
    const set = unlocksByUnit.get(row.unit_id) ?? new Set<MasteryLevel>();
    set.add(row.level);
    unlocksByUnit.set(row.unit_id, set);
  }

  const activeRecByUnit = new Map<string, StudentRecommendationItem>();
  const recommendations: StudentRecommendationItem[] = [];
  for (const rec of recsRes.data ?? []) {
    if (rec.done_at !== null) continue;
    const unitCode = codeById.get(rec.unit_id);
    const unitTitle = titleById.get(rec.unit_id);
    if (!unitCode || !unitTitle) continue;
    const item: StudentRecommendationItem = {
      id: rec.id,
      unitId: rec.unit_id,
      unitCode,
      unitTitle,
      level: rec.level,
      note: rec.note,
      createdAt: rec.created_at,
      doneAt: rec.done_at,
    };
    recommendations.push(item);
    if (!activeRecByUnit.has(rec.unit_id)) {
      activeRecByUnit.set(rec.unit_id, item);
    }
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

  const totalXp = (xpRes.data ?? []).reduce((sum, row) => sum + Number(row.amount ?? 0), 0);
  const todayKey = getLocalDateKey(new Date(), settings.timezone);
  const streak = computeStudyStreak(
    (studyDaysRes.data ?? []).map((row) => row.day),
    todayKey,
  );

  return {
    units: units.map((u) => {
      const reqIds = prereqIdsByUnit.get(u.id) ?? [];
      const unmetPrerequisiteCodes = reqIds
        .filter((reqId) => !fndAchievedUnitIds.has(reqId))
        .map((reqId) => codeById.get(reqId))
        .filter((c): c is string => Boolean(c));
      const rec = activeRecByUnit.get(u.id) ?? null;

      return {
        id: u.id,
        code: u.code,
        grade: u.grade as 10 | 11 | 12,
        title: u.title,
        summary: u.summary,
        estMinutes: u.est_minutes,
        prerequisiteCodes: prereqsByUnit.get(u.id) ?? [],
        unmetPrerequisiteCodes,
        isRecommended: Boolean(rec),
        recommendationNote: rec?.note || null,
        recommendedLevel: rec?.level ?? null,
        indicators: buildUnitLevelIndicators({
          progressRows: progressByUnit.get(u.id) ?? [],
          unlockedLevels: unlocksByUnit.get(u.id) ?? new Set(),
        }),
      };
    }),
    activeAttempt,
    recommendations,
    totalXp,
    streak,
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

  const [unitRes, activeTeacherId] = await Promise.all([
    adminClient
      .from('units')
      .select(
        'id, code, grade, title, summary, learning_objectives, est_minutes, status, visibility, created_by',
      )
      .eq('code', normalizedCode)
      .eq('status', 'published')
      .maybeSingle(),
    getStudentActiveTeacherId(adminClient, studentId),
  ]);

  const unit = unitRes.data;
  if (!unit) return null;
  if (!isStudentAllowedToAccessUnit(unit, activeTeacherId)) return null;

  const [prereqsRes, activitiesRes, progressRes, unlocksRes, recsRes, actProgressRes, attemptsRes] =
    await Promise.all([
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
        .select('level, status, best_score_pct, last_score_pct, attempts_count, achieved_at')
        .eq('student_id', studentId)
        .eq('unit_id', unit.id),
      adminClient
        .from('level_unlocks')
        .select('level')
        .eq('student_id', studentId)
        .eq('unit_id', unit.id),
      adminClient
        .from('recommendations')
        .select('id, unit_id, level, note, created_at, done_at')
        .eq('student_id', studentId)
        .eq('unit_id', unit.id)
        .order('created_at', { ascending: false }),
      adminClient.from('activity_progress').select('activity_id').eq('student_id', studentId),
      adminClient
        .from('attempts')
        .select('activity_id, status, score_pct')
        .eq('student_id', studentId)
        .eq('unit_id', unit.id),
    ]);

  const prereqIds = (prereqsRes.data ?? []).map((r) => r.requires_unit_id);
  let prerequisites: Array<{ id: string; code: string; title: string; achieved: boolean }> = [];
  if (prereqIds.length > 0) {
    const [{ data: reqUnits }, { data: reqProg }] = await Promise.all([
      adminClient
        .from('units')
        .select('id, code, title, status, visibility, created_by')
        .in('id', prereqIds)
        .eq('status', 'published'),
      adminClient
        .from('unit_level_progress')
        .select('unit_id, level, status')
        .eq('student_id', studentId)
        .in('unit_id', prereqIds),
    ]);
    const reqList = reqUnits ?? [];
    const visibleReqUnits = reqList.filter((ru) =>
      isStudentAllowedToAccessUnit(ru, activeTeacherId),
    );
    const achievedReqIds = new Set(
      (reqProg ?? [])
        .filter((p) => p.level === 'FND' && p.status === 'achieved')
        .map((p) => p.unit_id),
    );
    prerequisites = visibleReqUnits.map((u) => ({
      id: u.id,
      code: u.code,
      title: u.title,
      achieved: achievedReqIds.has(u.id),
    }));
  }

  const unlockedLevels = new Set((unlocksRes.data ?? []).map((row) => row.level));
  const indicators = buildUnitLevelIndicators({
    progressRows: progressRes.data ?? [],
    unlockedLevels,
  });
  const indicatorByLevel = new Map(indicators.map((ind) => [ind.level, ind]));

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
    const ind = act.kind === 'QUIZ' && act.level ? indicatorByLevel.get(act.level) : undefined;
    const locked = ind ? !ind.unlocked : false;
    const isCompleted =
      act.kind === 'QUIZ'
        ? ind?.progressStatus === 'achieved' || bestScore !== null
        : completedActivityIds.has(act.id);

    return {
      id: act.id,
      kind: act.kind,
      level: act.level,
      subunitCode: act.subunit_code,
      title: act.title,
      sortOrder: act.sort_order,
      estMinutes: act.est_minutes,
      completed: isCompleted,
      hasInProgressAttempt: !locked && inProgressActivityIds.has(act.id),
      bestScorePct: ind && ind.attemptsCount > 0 ? ind.bestScorePct : bestScore,
      locked,
      lockReason: ind?.lockReason ?? null,
      unlockedByTeacher: ind?.unlockedByTeacher ?? false,
      indicatorStatus: ind?.displayStatus ?? null,
    };
  });

  const firstInProgress = activities.find((a) => !a.locked && a.hasInProgressAttempt);
  const firstUnfinished = activities.find((a) => !a.locked && !a.completed);
  const firstUnlocked = activities.find((a) => !a.locked);
  const nextActivityId = firstInProgress?.id ?? firstUnfinished?.id ?? firstUnlocked?.id ?? null;

  const openRec = (recsRes.data ?? []).find((r) => r.done_at === null) ?? null;
  const activeRecommendation: StudentRecommendationItem | null = openRec
    ? {
        id: openRec.id,
        unitId: unit.id,
        unitCode: unit.code,
        unitTitle: unit.title,
        level: openRec.level,
        note: openRec.note,
        createdAt: openRec.created_at,
        doneAt: openRec.done_at,
      }
    : null;

  return {
    id: unit.id,
    code: unit.code,
    grade: unit.grade as 10 | 11 | 12,
    title: unit.title,
    summary: unit.summary,
    learningObjectives: parseObjectives(unit.learning_objectives),
    estMinutes: unit.est_minutes,
    prerequisites,
    activeRecommendation,
    indicators,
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
  | {
      kind: 'quiz';
      unitCode: string;
      unitId: string;
      unitTitle: string;
      activityTitle: string;
      level: MasteryLevel | null;
    }
  | { kind: 'content'; data: StudentContentActivityDetail }
> {
  const normalizedCode = unitCodeRaw.trim().toUpperCase();
  if (!normalizedCode) return { kind: 'not_found' };

  const [unitRes, activeTeacherId] = await Promise.all([
    adminClient
      .from('units')
      .select('id, code, title, status, visibility, created_by')
      .eq('code', normalizedCode)
      .eq('status', 'published')
      .maybeSingle(),
    getStudentActiveTeacherId(adminClient, studentId),
  ]);

  const unit = unitRes.data;
  if (!unit || !isStudentAllowedToAccessUnit(unit, activeTeacherId)) {
    return { kind: 'not_found' };
  }

  const { data: unitActivities } = await adminClient
    .from('activities')
    .select('id, kind, level, title, sort_order, est_minutes, content_json, video_url, status')
    .eq('unit_id', unit.id)
    .eq('status', 'published')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });

  const publishedList = unitActivities ?? [];
  const index = publishedList.findIndex((a) => a.id === activityId);
  if (index === -1) return { kind: 'not_found' };

  const act = publishedList[index]!;
  if (act.kind === 'QUIZ') {
    return {
      kind: 'quiz',
      unitCode: unit.code,
      unitId: unit.id,
      unitTitle: unit.title,
      activityTitle: act.title,
      level: act.level,
    };
  }

  let nextActivity = publishedList[index + 1] ?? null;
  const [progressRes, nextAccess] = await Promise.all([
    adminClient
      .from('activity_progress')
      .select('activity_id')
      .eq('student_id', studentId)
      .eq('activity_id', act.id)
      .maybeSingle(),
    nextActivity && nextActivity.kind === 'QUIZ' && nextActivity.level
      ? checkLevelAccessForStudent(adminClient, studentId, unit.id, nextActivity.level)
      : Promise.resolve(null),
  ]);

  if (nextAccess && !nextAccess.unlocked) {
    nextActivity = null;
  }
  const progress = progressRes.data;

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
 * Mencatat penyelesaian aktivitas materi/contoh/video/refleksi di `activity_progress` (`FR-LRN-3`),
 * poin `material_completed` idempoten (`FR-MST-5`), dan hari belajar (`FR-MST-6`).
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
    .select('id, code, status, visibility, created_by')
    .eq('id', act.unit_id)
    .maybeSingle();

  if (!unit || unit.status !== 'published') {
    return { ok: false, error: 'Unit belum terbit.' };
  }
  if (unit.visibility === 'private') {
    const activeTeacherId = await getStudentActiveTeacherId(adminClient, studentId);
    if (!isStudentAllowedToAccessUnit(unit, activeTeacherId)) {
      return { ok: false, error: 'Bab tidak tersedia untuk akun Anda.' };
    }
  }

  const now = new Date();
  const nowIso = now.toISOString();

  const [settings, { error: upsertErr }] = await Promise.all([
    getMasteryRuntimeSettings(adminClient),
    adminClient.from('activity_progress').upsert(
      {
        student_id: studentId,
        activity_id: act.id,
        status: 'completed',
        completed_at: nowIso,
      },
      { onConflict: 'student_id,activity_id' },
    ),
  ]);

  if (upsertErr) {
    return { ok: false, error: 'Gagal menyimpan kemajuan materi.' };
  }

  await Promise.all([
    awardXpEventsIdempotent(adminClient, studentId, [
      {
        kind: 'material_completed',
        amount: settings.xpRewards.material_completed,
        refType: 'activity',
        refId: act.id,
      },
    ]),
    recordStudyDayActivity(adminClient, studentId, settings.timezone, now),
    completeMatchingRecommendations(adminClient, {
      studentId,
      unitId: unit.id,
      completedContentOnly: true,
      nowIso,
    }),
  ]);

  const { data: unitActivities } = await adminClient
    .from('activities')
    .select('id, kind, level')
    .eq('unit_id', unit.id)
    .eq('status', 'published')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });

  const list = unitActivities ?? [];
  const idx = list.findIndex((a) => a.id === act.id);
  let nextRaw = idx >= 0 ? (list[idx + 1] ?? null) : null;

  if (nextRaw && nextRaw.kind === 'QUIZ' && nextRaw.level) {
    const access = await checkLevelAccessForStudent(adminClient, studentId, unit.id, nextRaw.level);
    if (!access.unlocked) {
      nextRaw = null;
    }
  }

  return {
    ok: true,
    unitCode: unit.code,
    nextActivityId: nextRaw?.id ?? null,
  };
}
