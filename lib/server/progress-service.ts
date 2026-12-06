import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  createEmptyContentDocument,
  parseContentDocument,
  type ContentDocument,
} from '@/lib/content/schema';
import {
  buildUnitLevelIndicators,
  computeStudyStreak,
  DEFAULT_MASTERY_THRESHOLD,
  DEFAULT_TIMEZONE,
  DEFAULT_XP_REWARDS,
  evaluateLevelAccess,
  formatDateTimeInTimeZone,
  getLocalDateKey,
  resolveSafeTimeZone,
  type LevelAccessResult,
  type MasteryLevelCode,
  type StudyStreakSummary,
  type UnitLevelIndicatorState,
  type XpRewardsConfig,
} from '@/lib/mastery';
import type { Database, Json } from '@/lib/supabase/database.types';

export type ProgressAdminClient = SupabaseClient<Database>;
export type XpEventKind = Database['public']['Enums']['xp_event_kind'];

export interface MasteryRuntimeSettings {
  masteryThreshold: number;
  timezone: string;
  xpRewards: XpRewardsConfig;
}

export interface XpAwardInput {
  kind: XpEventKind;
  amount: number;
  refType: string;
  refId: string;
}

export interface XpAwardSummary {
  totalAwarded: number;
  awardedByKind: Record<XpEventKind, { count: number; amount: number }>;
}

export interface StudentRecommendationItem {
  id: string;
  unitId: string;
  unitCode: string;
  unitTitle: string;
  level: MasteryLevelCode | null;
  note: string;
  createdAt: string;
  doneAt: string | null;
}

export interface StudentHeaderStats {
  totalXp: number;
  streak: StudyStreakSummary;
  timezone: string;
}

export interface StudentRecentAttemptItem {
  attemptId: string;
  unitCode: string;
  unitTitle: string;
  activityId: string;
  activityTitle: string;
  level: MasteryLevelCode;
  scorePct: number;
  finishedAt: string;
  formattedDate: string;
}

export interface StudentReviewedEssayItem {
  answerId: string;
  unitCode: string;
  unitTitle: string;
  level: MasteryLevelCode;
  stem: ContentDocument;
  answerText: string;
  reviewScore: number;
  reviewComment: string;
  reviewedAt: string;
  formattedDate: string;
}

export interface StudentUnitProgressOverviewItem {
  id: string;
  code: string;
  grade: 10 | 11 | 12;
  title: string;
  indicators: UnitLevelIndicatorState[];
}

export interface StudentProgressOverview {
  totalXp: number;
  streak: StudyStreakSummary;
  timezone: string;
  masteryThreshold: number;
  finishedSessionsCount: number;
  activeRecommendations: StudentRecommendationItem[];
  completedRecommendations: StudentRecommendationItem[];
  units: StudentUnitProgressOverviewItem[];
  recentAttempts: StudentRecentAttemptItem[];
  reviewedEssays: StudentReviewedEssayItem[];
  pendingEssaysCount: number;
}

function parsePositiveNumber(raw: Json | undefined, fallback: number, min = 0, max = 1000): number {
  const num = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : NaN;
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function parseXpRewards(raw: Json | undefined): XpRewardsConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_XP_REWARDS };
  }
  const rec = raw as Record<string, Json | undefined>;
  return {
    correct_answer: Math.round(
      parsePositiveNumber(rec.correct_answer, DEFAULT_XP_REWARDS.correct_answer, 0, 1000),
    ),
    material_completed: Math.round(
      parsePositiveNumber(rec.material_completed, DEFAULT_XP_REWARDS.material_completed, 0, 1000),
    ),
    session_completed: Math.round(
      parsePositiveNumber(rec.session_completed, DEFAULT_XP_REWARDS.session_completed, 0, 1000),
    ),
    level_achieved: Math.round(
      parsePositiveNumber(rec.level_achieved, DEFAULT_XP_REWARDS.level_achieved, 0, 1000),
    ),
  };
}

function createEmptyAwardedByKind(): Record<XpEventKind, { count: number; amount: number }> {
  return {
    correct_answer: { count: 0, amount: 0 },
    material_completed: { count: 0, amount: 0 },
    session_completed: { count: 0, amount: 0 },
    level_achieved: { count: 0, amount: 0 },
  };
}

/**
 * Mengambil pengaturan ambang penguasaan, zona waktu, dan reward XP dari `app_settings`.
 */
export async function getMasteryRuntimeSettings(
  adminClient: ProgressAdminClient,
): Promise<MasteryRuntimeSettings> {
  const { data } = await adminClient
    .from('app_settings')
    .select('key, value')
    .in('key', ['mastery_threshold', 'timezone', 'xp_rewards']);

  const byKey = new Map((data ?? []).map((row) => [row.key, row.value]));

  return {
    masteryThreshold: parsePositiveNumber(
      byKey.get('mastery_threshold'),
      DEFAULT_MASTERY_THRESHOLD,
      1,
      100,
    ),
    timezone: resolveSafeTimeZone(byKey.get('timezone') ?? DEFAULT_TIMEZONE),
    xpRewards: parseXpRewards(byKey.get('xp_rewards')),
  };
}

/**
 * Menegakkan aturan pembukaan level di server (`FR-MST-3`, `D-03`).
 */
export async function checkLevelAccessForStudent(
  adminClient: ProgressAdminClient,
  studentId: string,
  unitId: string,
  level: MasteryLevelCode,
): Promise<LevelAccessResult> {
  const [progressRes, unlockRes] = await Promise.all([
    adminClient
      .from('unit_level_progress')
      .select('level, status')
      .eq('student_id', studentId)
      .eq('unit_id', unitId),
    adminClient
      .from('level_unlocks')
      .select('level')
      .eq('student_id', studentId)
      .eq('unit_id', unitId),
  ]);

  const progressByLevel = new Map(
    (progressRes.data ?? []).map((row) => [row.level, { status: row.status }]),
  );
  const unlockedLevels = new Set((unlockRes.data ?? []).map((row) => row.level));

  return evaluateLevelAccess({
    level,
    progressByLevel,
    unlockedLevels,
  });
}

/**
 * Mencatat `xp_events` secara idempoten dengan kendala unik `(student_id, kind, ref_id)` (`FR-MST-5`).
 * Duplikasi (`23505`) dilewati dengan aman tanpa menambah ulang poin.
 */
export async function awardXpEventsIdempotent(
  adminClient: ProgressAdminClient,
  studentId: string,
  events: readonly XpAwardInput[],
): Promise<XpAwardSummary> {
  const awardedByKind = createEmptyAwardedByKind();
  let totalAwarded = 0;

  for (const evt of events) {
    if (!Number.isFinite(evt.amount) || evt.amount <= 0) continue;
    const roundedAmount = Math.round(evt.amount);
    if (roundedAmount <= 0) continue;

    const { error } = await adminClient.from('xp_events').insert({
      student_id: studentId,
      kind: evt.kind,
      amount: roundedAmount,
      ref_type: evt.refType,
      ref_id: evt.refId,
    });

    if (error) {
      if (error.code === '23505') {
        continue;
      }
      continue;
    }

    totalAwarded += roundedAmount;
    awardedByKind[evt.kind].count += 1;
    awardedByKind[evt.kind].amount += roundedAmount;
  }

  return {
    totalAwarded,
    awardedByKind,
  };
}

/**
 * Mencatat hari belajar siswa berdasarkan zona waktu `app_settings.timezone` (`FR-MST-6`, `D-08`).
 */
export async function recordStudyDayActivity(
  adminClient: ProgressAdminClient,
  studentId: string,
  timeZone: string,
  now: Date = new Date(),
): Promise<{ day: string; activitiesCompleted: number }> {
  const day = getLocalDateKey(now, timeZone);

  const { data: existing } = await adminClient
    .from('study_days')
    .select('activities_completed')
    .eq('student_id', studentId)
    .eq('day', day)
    .maybeSingle();

  const nextCount = (existing?.activities_completed ?? 0) + 1;

  await adminClient.from('study_days').upsert(
    {
      student_id: studentId,
      day,
      activities_completed: nextCount,
    },
    { onConflict: 'student_id,day' },
  );

  return { day, activitiesCompleted: nextCount };
}

/**
 * Menandai rekomendasi guru (`recommendations.done_at`) selesai otomatis (`FR-TCH-3`).
 */
export async function completeMatchingRecommendations(
  adminClient: ProgressAdminClient,
  input: {
    studentId: string;
    unitId: string;
    achievedLevel?: MasteryLevelCode;
    completedContentOnly?: boolean;
    nowIso: string;
  },
): Promise<string[]> {
  const { studentId, unitId, achievedLevel, completedContentOnly = false, nowIso } = input;

  const { data: unitRecs } = await adminClient
    .from('recommendations')
    .select('id, level, done_at')
    .eq('student_id', studentId)
    .eq('unit_id', unitId);

  const openRecs = (unitRecs ?? []).filter((rec) => rec.done_at === null);
  if (openRecs.length === 0) return [];

  const matchedIds: string[] = [];

  for (const rec of openRecs) {
    if (rec.level !== null && achievedLevel && rec.level === achievedLevel) {
      matchedIds.push(rec.id);
    }
  }

  const unitWideRecs = openRecs.filter((rec) => rec.level === null);
  if (unitWideRecs.length > 0) {
    const { data: publishedActivities } = await adminClient
      .from('activities')
      .select('id, kind, level')
      .eq('unit_id', unitId)
      .eq('status', 'published');

    const activities = publishedActivities ?? [];
    const quizLevels = new Set(
      activities
        .filter((a) => a.kind === 'QUIZ' && a.level !== null)
        .map((a) => a.level as MasteryLevelCode),
    );

    let unitComplete = false;
    if (quizLevels.size > 0) {
      const { data: progressRows } = await adminClient
        .from('unit_level_progress')
        .select('level, status')
        .eq('student_id', studentId)
        .eq('unit_id', unitId);

      const achievedSet = new Set(
        (progressRows ?? []).filter((r) => r.status === 'achieved').map((r) => r.level),
      );
      unitComplete = [...quizLevels].every((lvl) => achievedSet.has(lvl));
    } else if (completedContentOnly && activities.length > 0) {
      const { data: actProg } = await adminClient
        .from('activity_progress')
        .select('activity_id')
        .eq('student_id', studentId);

      const doneSet = new Set((actProg ?? []).map((r) => r.activity_id));
      unitComplete = activities.every((a) => doneSet.has(a.id));
    }

    if (unitComplete) {
      for (const rec of unitWideRecs) {
        matchedIds.push(rec.id);
      }
    }
  }

  if (matchedIds.length === 0) return [];

  await adminClient
    .from('recommendations')
    .update({ done_at: nowIso })
    .in('id', matchedIds)
    .eq('student_id', studentId);

  return matchedIds;
}

/**
 * Mengambil ringkasan poin total dan rangkaian hari belajar untuk header `S1`.
 */
export async function getStudentHeaderStats(
  adminClient: ProgressAdminClient,
  studentId: string,
): Promise<StudentHeaderStats> {
  const [settings, xpRes, studyDaysRes] = await Promise.all([
    getMasteryRuntimeSettings(adminClient),
    adminClient.from('xp_events').select('amount').eq('student_id', studentId),
    adminClient.from('study_days').select('day').eq('student_id', studentId),
  ]);

  const totalXp = (xpRes.data ?? []).reduce((sum, row) => sum + Number(row.amount ?? 0), 0);
  const todayKey = getLocalDateKey(new Date(), settings.timezone);
  const streak = computeStudyStreak(
    (studyDaysRes.data ?? []).map((row) => row.day),
    todayKey,
  );

  return {
    totalXp,
    streak,
    timezone: settings.timezone,
  };
}

/**
 * Mengambil seluruh data untuk layar S5 (`/kemajuan`), tanpa membocorkan kunci soal maupun catatan pribadi guru.
 */
export async function getStudentProgressOverview(
  adminClient: ProgressAdminClient,
  studentId: string,
): Promise<StudentProgressOverview> {
  const [settings, xpRes, studyDaysRes, unitsRes, progressRes, unlocksRes, recsRes, attemptsRes] =
    await Promise.all([
      getMasteryRuntimeSettings(adminClient),
      adminClient.from('xp_events').select('amount').eq('student_id', studentId),
      adminClient.from('study_days').select('day').eq('student_id', studentId),
      adminClient
        .from('units')
        .select('id, code, grade, title, sort_order')
        .eq('status', 'published')
        .order('sort_order', { ascending: true })
        .order('code', { ascending: true }),
      adminClient
        .from('unit_level_progress')
        .select(
          'unit_id, level, status, best_score_pct, last_score_pct, attempts_count, achieved_at',
        )
        .eq('student_id', studentId),
      adminClient.from('level_unlocks').select('unit_id, level').eq('student_id', studentId),
      adminClient
        .from('recommendations')
        .select('id, unit_id, level, note, created_at, done_at')
        .eq('student_id', studentId)
        .order('created_at', { ascending: false }),
      adminClient
        .from('attempts')
        .select('id, activity_id, unit_id, level, status, score_pct, finished_at, started_at')
        .eq('student_id', studentId)
        .order('finished_at', { ascending: false }),
    ]);

  const totalXp = (xpRes.data ?? []).reduce((sum, row) => sum + Number(row.amount ?? 0), 0);
  const todayKey = getLocalDateKey(new Date(), settings.timezone);
  const streak = computeStudyStreak(
    (studyDaysRes.data ?? []).map((row) => row.day),
    todayKey,
  );

  const unitRows = unitsRes.data ?? [];
  const unitMap = new Map(unitRows.map((u) => [u.id, u]));

  const progressByUnit = new Map<
    string,
    Array<{
      level: MasteryLevelCode;
      status: Database['public']['Enums']['unit_level_status'];
      best_score_pct: number;
      last_score_pct: number;
      attempts_count: number;
      achieved_at: string | null;
    }>
  >();
  for (const row of progressRes.data ?? []) {
    const list = progressByUnit.get(row.unit_id) ?? [];
    list.push(row);
    progressByUnit.set(row.unit_id, list);
  }

  const unlocksByUnit = new Map<string, Set<MasteryLevelCode>>();
  for (const row of unlocksRes.data ?? []) {
    const set = unlocksByUnit.get(row.unit_id) ?? new Set<MasteryLevelCode>();
    set.add(row.level);
    unlocksByUnit.set(row.unit_id, set);
  }

  const units: StudentUnitProgressOverviewItem[] = unitRows.map((u) => ({
    id: u.id,
    code: u.code,
    grade: u.grade as 10 | 11 | 12,
    title: u.title,
    indicators: buildUnitLevelIndicators({
      progressRows: progressByUnit.get(u.id) ?? [],
      unlockedLevels: unlocksByUnit.get(u.id) ?? new Set(),
    }),
  }));

  const allRecommendations: StudentRecommendationItem[] = [];
  for (const rec of recsRes.data ?? []) {
    const u = unitMap.get(rec.unit_id);
    if (!u) continue;
    allRecommendations.push({
      id: rec.id,
      unitId: rec.unit_id,
      unitCode: u.code,
      unitTitle: u.title,
      level: rec.level,
      note: rec.note,
      createdAt: rec.created_at,
      doneAt: rec.done_at,
    });
  }

  const activeRecommendations = allRecommendations.filter((r) => r.doneAt === null);
  const completedRecommendations = allRecommendations.filter((r) => r.doneAt !== null);

  const allAttempts = attemptsRes.data ?? [];
  const finishedAttempts = allAttempts
    .filter((a) => a.status === 'finished' && a.finished_at !== null)
    .sort((a, b) => String(b.finished_at ?? '').localeCompare(String(a.finished_at ?? '')));

  const activityIds = [...new Set(finishedAttempts.map((a) => a.activity_id))];
  const allAttemptIds = allAttempts.map((a) => a.id);

  const [activitiesRes, essaysRes] = await Promise.all([
    activityIds.length > 0
      ? adminClient.from('activities').select('id, title').in('id', activityIds)
      : Promise.resolve({ data: [] as Array<{ id: string; title: string }> }),
    allAttemptIds.length > 0
      ? adminClient
          .from('attempt_answers')
          .select(
            'id, attempt_id, question_id, response, review_status, review_score, review_comment, updated_at',
          )
          .in('attempt_id', allAttemptIds)
          .in('review_status', ['pending', 'reviewed'])
          .order('updated_at', { ascending: false })
      : Promise.resolve({
          data: [] as Array<{
            id: string;
            attempt_id: string;
            question_id: string;
            response: Json;
            review_status: Database['public']['Enums']['review_status'];
            review_score: number | null;
            review_comment: string | null;
            updated_at: string;
          }>,
        }),
  ]);

  const activityTitleMap = new Map((activitiesRes.data ?? []).map((a) => [a.id, a.title]));

  const recentAttempts: StudentRecentAttemptItem[] = finishedAttempts.slice(0, 20).map((att) => {
    const unit = unitMap.get(att.unit_id);
    const finishedAt = att.finished_at ?? att.started_at;
    return {
      attemptId: att.id,
      unitCode: unit?.code ?? '—',
      unitTitle: unit?.title ?? 'Unit belajar',
      activityId: att.activity_id,
      activityTitle: activityTitleMap.get(att.activity_id) ?? 'Latihan soal',
      level: att.level,
      scorePct: Number(att.score_pct ?? 0),
      finishedAt,
      formattedDate: formatDateTimeInTimeZone(finishedAt, settings.timezone),
    };
  });

  const essayRows = essaysRes.data ?? [];
  const pendingEssaysCount = essayRows.filter((e) => e.review_status === 'pending').length;
  const reviewedRows = essayRows.filter((e) => e.review_status === 'reviewed');
  const reviewedQuestionIds = [...new Set(reviewedRows.map((e) => e.question_id))];

  // Hanya baca `stem_json` (DILARANG menyentuh `question_keys` atau `rubric_json`)
  const questionStemMap = new Map<string, ContentDocument>();
  if (reviewedQuestionIds.length > 0) {
    const { data: qStems } = await adminClient
      .from('questions')
      .select('id, stem_json')
      .in('id', reviewedQuestionIds);
    for (const q of qStems ?? []) {
      questionStemMap.set(q.id, parseContentDocument(q.stem_json) ?? createEmptyContentDocument());
    }
  }

  const attemptMap = new Map(allAttempts.map((a) => [a.id, a]));
  const reviewedEssays: StudentReviewedEssayItem[] = [];

  for (const row of reviewedRows) {
    if (row.review_score === null) continue;
    const att = attemptMap.get(row.attempt_id);
    if (!att) continue;
    const unit = unitMap.get(att.unit_id);
    const respObj =
      row.response && typeof row.response === 'object' && !Array.isArray(row.response)
        ? (row.response as Record<string, unknown>)
        : null;
    const answerText = typeof respObj?.text === 'string' ? respObj.text : '';

    reviewedEssays.push({
      answerId: row.id,
      unitCode: unit?.code ?? '—',
      unitTitle: unit?.title ?? 'Unit belajar',
      level: att.level,
      stem: questionStemMap.get(row.question_id) ?? createEmptyContentDocument(),
      answerText,
      reviewScore: row.review_score,
      reviewComment: row.review_comment ?? '',
      reviewedAt: row.updated_at,
      formattedDate: formatDateTimeInTimeZone(row.updated_at, settings.timezone),
    });
  }

  return {
    totalXp,
    streak,
    timezone: settings.timezone,
    masteryThreshold: settings.masteryThreshold,
    finishedSessionsCount: finishedAttempts.length,
    activeRecommendations,
    completedRecommendations,
    units,
    recentAttempts,
    reviewedEssays,
    pendingEssaysCount,
  };
}
