import 'server-only';

import {
  MASTERY_LEVEL_META,
  MASTERY_LEVEL_ORDER,
  buildUnitLevelIndicators,
  type MasteryDisplayStatus,
  type MasteryLevelCode,
  type UnitLevelProgressSnapshot,
} from '@/lib/mastery/rules';
import {
  computeStudyStreak,
  formatDateInTimeZone,
  formatDateTimeInTimeZone,
  getLocalDateKey,
} from '@/lib/mastery/streak';
import {
  aggregateWeakTopicTags,
  buildReportFilename,
  formatPeriodRangeId,
  resolveReportPresetRange,
  type ReportPreset,
  type WeakTopicSummary,
} from '@/lib/report/helpers';
import type { AuthenticatedProfile } from '@/lib/server/auth';
import { getMasteryRuntimeSettings } from '@/lib/server/progress-service';
import {
  verifyTeacherStudentAccess,
  type AdminSupabaseClient,
  type ServiceFailure,
} from '@/lib/server/teacher-service';

export interface StudentReportUnitRow {
  code: string;
  title: string;
  grade: number;
  statuses: Record<MasteryLevelCode, MasteryDisplayStatus>;
  bestScores: Record<MasteryLevelCode, number>;
  achievedInPeriod: MasteryLevelCode[];
}

export interface StudentReportPdfData {
  studentId: string;
  studentName: string;
  gradeLabel: string;
  teacherName: string;
  periodStart: string;
  periodEnd: string;
  periodLabel: string;
  generatedAtIso: string;
  generatedAtLabel: string;
  generatedDateKey: string;
  filename: string;
  timezone: string;
  masteryThreshold: number;
  hasActivityInPeriod: boolean;
  emptyPeriodMessage: string;
  summary: {
    studyDaysInPeriod: number;
    currentStreak: number;
    bestStreak: number;
    totalXp: number;
    periodXp: number;
    sessionsCompleted: number;
    achievedLevelsCount: number;
    totalPossibleLevels: number;
    reviewedEssaysCount: number;
    pendingEssaysCount: number;
  };
  units: StudentReportUnitRow[];
  weakTopics: WeakTopicSummary[];
  parentComment: string | null;
  footerConfidentiality: string;
}

export const EMPTY_PERIOD_REPORT_MESSAGE = 'Belum ada aktivitas belajar pada periode ini.';

export const REPORT_CONFIDENTIALITY_FOOTER =
  'Dokumen laporan belajar pribadi Nalamatika · Bersifat rahasia untuk siswa, guru pembimbing, dan orang tua/wali.';

/**
 * Mengumpulkan seluruh data laporan PDF yang bersih & bebas kebocoran
 * (tanpa kunci jawaban, butir soal, `teacher_notes`, maupun data siswa lain).
 */
export async function buildStudentReportData(params: {
  adminClient: AdminSupabaseClient;
  actor: Pick<AuthenticatedProfile, 'id' | 'role' | 'isActive'>;
  studentId: string;
  preset: ReportPreset;
  customStart?: string | null;
  customEnd?: string | null;
  parentComment?: string | null;
  persistParentComment?: boolean;
  now?: Date;
}): Promise<{ ok: true; data: StudentReportPdfData } | ServiceFailure> {
  const {
    adminClient,
    actor,
    studentId,
    preset,
    customStart,
    customEnd,
    parentComment,
    persistParentComment = false,
    now = new Date(),
  } = params;

  const access = await verifyTeacherStudentAccess({ adminClient, actor, studentId });
  if (!access.ok) {
    return access;
  }

  const runtime = await getMasteryRuntimeSettings(adminClient);
  const generatedDateKey = getLocalDateKey(now, runtime.timezone);

  const [
    unitsRes,
    progressRes,
    unlocksRes,
    studyDaysRes,
    xpRes,
    attemptsRes,
    earliestStudyRes,
    earliestAttemptRes,
  ] = await Promise.all([
    adminClient
      .from('units')
      .select('id, code, title, grade, sort_order')
      .eq('status', 'published')
      .eq('track', 'REG')
      .order('sort_order', { ascending: true }),
    adminClient
      .from('unit_level_progress')
      .select('unit_id, level, status, best_score_pct, last_score_pct, attempts_count, achieved_at')
      .eq('student_id', studentId),
    adminClient.from('level_unlocks').select('unit_id, level').eq('student_id', studentId),
    adminClient
      .from('study_days')
      .select('day')
      .eq('student_id', studentId)
      .order('day', { ascending: true }),
    adminClient.from('xp_events').select('amount, created_at').eq('student_id', studentId),
    adminClient
      .from('attempts')
      .select('id, unit_id, level, finished_at, started_at')
      .eq('student_id', studentId)
      .eq('status', 'finished')
      .order('finished_at', { ascending: false }),
    adminClient
      .from('study_days')
      .select('day')
      .eq('student_id', studentId)
      .order('day', { ascending: true })
      .limit(1)
      .maybeSingle(),
    adminClient
      .from('attempts')
      .select('started_at')
      .eq('student_id', studentId)
      .eq('status', 'finished')
      .order('started_at', { ascending: true })
      .limit(1)
      .maybeSingle(),
  ]);

  const earliestDates: string[] = [];
  if (earliestStudyRes.data?.day) {
    earliestDates.push(earliestStudyRes.data.day);
  }
  if (earliestAttemptRes.data?.started_at) {
    earliestDates.push(
      getLocalDateKey(new Date(earliestAttemptRes.data.started_at), runtime.timezone),
    );
  }
  earliestDates.sort();

  const range = resolveReportPresetRange({
    preset,
    timeZone: runtime.timezone,
    now,
    customStart,
    customEnd,
    earliestActivityDateKey: earliestDates[0] ?? null,
  });

  const periodStart = range.periodStart;
  const periodEnd = range.periodEnd;

  const effectiveTeacherId = access.isOwnerTeacher ? actor.id : (access.teacher?.id ?? null);
  let resolvedParentComment =
    typeof parentComment === 'string' && parentComment.trim().length > 0
      ? parentComment.trim()
      : null;

  if (
    persistParentComment &&
    access.isOwnerTeacher &&
    effectiveTeacherId &&
    resolvedParentComment
  ) {
    const { data: existingComment } = await adminClient
      .from('report_comments')
      .select('id')
      .eq('teacher_id', effectiveTeacherId)
      .eq('student_id', studentId)
      .eq('period_start', periodStart)
      .eq('period_end', periodEnd)
      .maybeSingle();

    if (existingComment) {
      await adminClient
        .from('report_comments')
        .update({ body: resolvedParentComment })
        .eq('id', existingComment.id);
    } else {
      await adminClient.from('report_comments').insert({
        teacher_id: effectiveTeacherId,
        student_id: studentId,
        period_start: periodStart,
        period_end: periodEnd,
        body: resolvedParentComment,
      });
    }
  } else if (!resolvedParentComment && effectiveTeacherId && parentComment === undefined) {
    const { data: savedComment } = await adminClient
      .from('report_comments')
      .select('body')
      .eq('teacher_id', effectiveTeacherId)
      .eq('student_id', studentId)
      .eq('period_start', periodStart)
      .eq('period_end', periodEnd)
      .maybeSingle();
    if (savedComment?.body) {
      resolvedParentComment = savedComment.body;
    }
  }

  const allStudyDates = (studyDaysRes.data ?? []).map((row) => row.day);
  const studyDaysInPeriod = allStudyDates.filter(
    (dateKey) => dateKey >= periodStart && dateKey <= periodEnd,
  ).length;
  const streak = computeStudyStreak(allStudyDates, generatedDateKey);

  let totalXp = 0;
  let periodXp = 0;
  for (const row of xpRes.data ?? []) {
    const pts = Number(row.amount);
    totalXp += pts;
    const eventDateKey = getLocalDateKey(new Date(row.created_at), runtime.timezone);
    if (eventDateKey >= periodStart && eventDateKey <= periodEnd) {
      periodXp += pts;
    }
  }

  const periodAttempts = (attemptsRes.data ?? []).filter((row) => {
    const refIso = row.finished_at ?? row.started_at;
    const dateKey = getLocalDateKey(new Date(refIso), runtime.timezone);
    return dateKey >= periodStart && dateKey <= periodEnd;
  });

  const periodAttemptIds = periodAttempts.map((a) => a.id);
  const weakTagInputs: Array<{ topicTag: string | null; isCorrect: boolean | null }> = [];
  let reviewedEssaysCount = 0;
  let pendingEssaysCount = 0;

  if (periodAttemptIds.length > 0) {
    const { data: answerRows } = await adminClient
      .from('attempt_answers')
      .select('question_id, is_correct, review_status')
      .in('attempt_id', periodAttemptIds);

    const questionIds = Array.from(new Set((answerRows ?? []).map((r) => r.question_id)));
    const { data: questionRows } =
      questionIds.length > 0
        ? await adminClient.from('questions').select('id, type, tags').in('id', questionIds)
        : { data: [] };
    const questionMap = new Map((questionRows ?? []).map((q) => [q.id, q]));

    for (const ans of answerRows ?? []) {
      const q = questionMap.get(ans.question_id);
      if (!q) continue;
      if (q.type === 'essay') {
        if (ans.review_status === 'reviewed') reviewedEssaysCount += 1;
        else if (ans.review_status === 'pending') pendingEssaysCount += 1;
        continue;
      }
      if (Array.isArray(q.tags)) {
        for (const tag of q.tags) {
          weakTagInputs.push({
            topicTag: tag,
            isCorrect: ans.is_correct,
          });
        }
      }
    }
  }

  const progressByUnit = new Map<string, UnitLevelProgressSnapshot[]>();
  const achievedInPeriodByUnit = new Map<string, MasteryLevelCode[]>();
  let achievedInPeriodCount = 0;

  for (const row of progressRes.data ?? []) {
    const list = progressByUnit.get(row.unit_id) ?? [];
    list.push({
      level: row.level,
      status: row.status,
      best_score_pct: Number(row.best_score_pct),
      last_score_pct: Number(row.last_score_pct),
      attempts_count: row.attempts_count,
      achieved_at: row.achieved_at,
    });
    progressByUnit.set(row.unit_id, list);

    if (row.status === 'achieved' && row.achieved_at) {
      const achievedDateKey = getLocalDateKey(new Date(row.achieved_at), runtime.timezone);
      if (achievedDateKey >= periodStart && achievedDateKey <= periodEnd) {
        const arr = achievedInPeriodByUnit.get(row.unit_id) ?? [];
        arr.push(row.level);
        achievedInPeriodByUnit.set(row.unit_id, arr);
        achievedInPeriodCount += 1;
      }
    }
  }

  const unlocksByUnit = new Map<string, Set<MasteryLevelCode>>();
  for (const row of unlocksRes.data ?? []) {
    const set = unlocksByUnit.get(row.unit_id) ?? new Set<MasteryLevelCode>();
    set.add(row.level);
    unlocksByUnit.set(row.unit_id, set);
  }

  const regUnits = unitsRes.data ?? [];
  let achievedLevelsCount = 0;
  const units: StudentReportUnitRow[] = regUnits.map((unit) => {
    const indicators = buildUnitLevelIndicators({
      progressRows: progressByUnit.get(unit.id) ?? [],
      unlockedLevels: unlocksByUnit.get(unit.id) ?? new Set<MasteryLevelCode>(),
    });

    const statuses = {} as Record<MasteryLevelCode, MasteryDisplayStatus>;
    const bestScores = {} as Record<MasteryLevelCode, number>;
    for (const ind of indicators) {
      statuses[ind.level] = ind.displayStatus;
      bestScores[ind.level] = ind.bestScorePct;
      if (ind.progressStatus === 'achieved') {
        achievedLevelsCount += 1;
      }
    }

    return {
      code: unit.code,
      title: unit.title,
      grade: unit.grade,
      statuses,
      bestScores,
      achievedInPeriod: achievedInPeriodByUnit.get(unit.id) ?? [],
    };
  });

  const hasActivityInPeriod =
    periodAttempts.length > 0 || studyDaysInPeriod > 0 || periodXp > 0 || achievedInPeriodCount > 0;

  return {
    ok: true,
    data: {
      studentId,
      studentName: access.student.fullName,
      gradeLabel: 'SMA/MA',
      teacherName: access.teacher?.fullName ?? 'Guru Pembimbing',
      periodStart,
      periodEnd,
      periodLabel: formatPeriodRangeId(periodStart, periodEnd, runtime.timezone),
      generatedAtIso: now.toISOString(),
      generatedAtLabel: `${formatDateTimeInTimeZone(now.toISOString(), runtime.timezone)} WITA`,
      generatedDateKey,
      filename: buildReportFilename(access.student.fullName, generatedDateKey),
      timezone: runtime.timezone,
      masteryThreshold: runtime.masteryThreshold,
      hasActivityInPeriod,
      emptyPeriodMessage: EMPTY_PERIOD_REPORT_MESSAGE,
      summary: {
        studyDaysInPeriod,
        currentStreak: streak.currentStreak,
        bestStreak: streak.bestStreak,
        totalXp,
        periodXp,
        sessionsCompleted: periodAttempts.length,
        achievedLevelsCount,
        totalPossibleLevels: regUnits.length * MASTERY_LEVEL_ORDER.length,
        reviewedEssaysCount,
        pendingEssaysCount,
      },
      units,
      weakTopics: aggregateWeakTopicTags(weakTagInputs, 5),
      parentComment: resolvedParentComment,
      footerConfidentiality: REPORT_CONFIDENTIALITY_FOOTER,
    },
  };
}

export function getMasteryLevelShortLabel(level: MasteryLevelCode): string {
  return `${level} · ${MASTERY_LEVEL_META[level].sub}`;
}

export function getGeneratedDateDisplay(iso: string, timeZone: string): string {
  return formatDateInTimeZone(iso, timeZone);
}
