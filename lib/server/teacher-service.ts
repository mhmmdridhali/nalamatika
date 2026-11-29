import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';
import { parseContentDocument } from '@/lib/content/schema';
import {
  MASTERY_LEVEL_META,
  MASTERY_LEVEL_ORDER,
  buildUnitLevelIndicators,
  type MasteryLevelCode,
  type UnitLevelIndicatorState,
  type UnitLevelProgressSnapshot,
} from '@/lib/mastery/rules';
import {
  addCalendarDays,
  computeStudyStreak,
  getLocalDateKey,
  type StudyStreakSummary,
} from '@/lib/mastery/streak';
import { aggregateWeakTopicTags, type WeakTopicSummary } from '@/lib/report/helpers';
import type { AuthenticatedProfile } from '@/lib/server/auth';
import { writeAuditLog } from '@/lib/server/audit';
import { getTeacherSettingsOverview } from '@/lib/server/invite-service';
import { getMasteryRuntimeSettings } from '@/lib/server/progress-service';
import type { Database, Json } from '@/lib/supabase/database.types';

export type AdminSupabaseClient = SupabaseClient<Database>;

export interface ServiceFailure {
  ok: false;
  status: number;
  error: string;
}

export type TeacherStudentAccessResult =
  | {
      ok: true;
      student: {
        id: string;
        fullName: string;
      };
      teacher: {
        id: string;
        fullName: string;
      } | null;
      isOwnerTeacher: boolean;
      canViewPrivateNotes: boolean;
    }
  | ServiceFailure;

export interface TeacherDashboardEssayItem {
  answerId: string;
  attemptId: string;
  studentId: string;
  studentName: string;
  unitId: string;
  unitCode: string;
  unitTitle: string;
  level: MasteryLevelCode;
  submittedAt: string;
  answerPreview: string;
}

export interface TeacherDashboardInactiveStudent {
  studentId: string;
  fullName: string;
  lastStudyDate: string | null;
  lastActivityAt: string | null;
}

export interface TeacherDashboardDailyPoint {
  dateKey: string;
  label: string;
  shortDate: string;
  activeStudents: number;
  finishedSessions: number;
}

export interface TeacherDashboardLevelStat {
  level: MasteryLevelCode;
  achievedCount: number;
  inProgressCount: number;
  totalSlots: number;
}

export interface TeacherDashboardData {
  inviteCode: string | null;
  inviteEnabled: boolean;
  codeUpdatedAt: string | null;
  activeStudentsCount: number;
  activeThisWeekCount: number;
  pendingEssaysCount: number;
  inactiveSevenDaysCount: number;
  pendingEssays: TeacherDashboardEssayItem[];
  inactiveSevenDaysStudents: TeacherDashboardInactiveStudent[];
  dailyActivity7d: TeacherDashboardDailyPoint[];
  levelDistribution: TeacherDashboardLevelStat[];
  timezone: string;
}

export interface TeacherStudentHighlightUnit {
  unitId: string;
  unitCode: string;
  unitTitle: string;
  indicators: UnitLevelIndicatorState[];
}

export interface TeacherStudentListItem {
  studentId: string;
  fullName: string;
  joinedAt: string;
  totalXp: number;
  streak: StudyStreakSummary;
  achievedLevelsCount: number;
  totalPossibleLevels: number;
  pendingEssaysCount: number;
  lastActivityAt: string | null;
  highlightUnits: TeacherStudentHighlightUnit[];
}

export interface TeacherStudentsListResult {
  students: TeacherStudentListItem[];
  totalActiveCount: number;
  timezone: string;
}

export interface EssayRubricCriterion {
  score: 1 | 2 | 3;
  criteria: string;
}

export interface TeacherEssayReviewItem {
  answerId: string;
  attemptId: string;
  questionId: string;
  unitId: string;
  unitCode: string;
  unitTitle: string;
  level: MasteryLevelCode;
  submittedAt: string;
  promptText: string;
  answerText: string;
  tags: string[];
  reviewStatus: Database['public']['Enums']['review_status'];
  reviewScore: number | null;
  reviewComment: string | null;
  reviewedAt: string | null;
  rubricLevels: EssayRubricCriterion[];
}

export interface TeacherStudentUnitRow {
  unitId: string;
  code: string;
  title: string;
  grade: number;
  sortOrder: number;
  indicators: UnitLevelIndicatorState[];
  unlocks: Partial<Record<MasteryLevelCode, { id: string; createdAt: string }>>;
  latestAttemptAt: string | null;
}

export interface TeacherStudentAttemptItem {
  attemptId: string;
  unitId: string;
  unitCode: string;
  unitTitle: string;
  level: MasteryLevelCode;
  status: Database['public']['Enums']['attempt_status'];
  scorePct: number;
  scorePoints: number;
  maxPoints: number;
  startedAt: string;
  finishedAt: string | null;
}

export interface TeacherRecommendationItem {
  id: string;
  unitId: string;
  unitCode: string;
  unitTitle: string;
  level: MasteryLevelCode | null;
  note: string;
  doneAt: string | null;
  createdAt: string;
}

export interface TeacherPrivateNoteItem {
  id: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface TeacherReportExportHistoryItem {
  id: string;
  periodStart: string;
  periodEnd: string;
  generatedAt: string;
}

export interface TeacherStudentDetailData {
  student: {
    id: string;
    fullName: string;
  };
  teacherName: string | null;
  isOwnerTeacher: boolean;
  canViewPrivateNotes: boolean;
  timezone: string;
  masteryThreshold: number;
  totalXp: number;
  streak: StudyStreakSummary;
  achievedLevelsCount: number;
  totalPossibleLevels: number;
  weakTopics: WeakTopicSummary[];
  unitRows: TeacherStudentUnitRow[];
  attempts: TeacherStudentAttemptItem[];
  pendingEssays: TeacherEssayReviewItem[];
  reviewedEssays: TeacherEssayReviewItem[];
  recommendations: TeacherRecommendationItem[];
  teacherNotes: TeacherPrivateNoteItem[];
  recentExports: TeacherReportExportHistoryItem[];
  latestReportComment: {
    body: string;
    periodStart: string;
    periodEnd: string;
    updatedAt: string;
  } | null;
}

function extractTextFromJsonContent(raw: Json): string {
  const doc = parseContentDocument(raw);
  if (!doc) {
    return typeof raw === 'string' ? raw.trim() : '';
  }

  const parts: string[] = [];
  for (const block of doc.blocks) {
    if (block.type === 'heading') {
      parts.push(block.text);
    } else if (block.type === 'paragraph') {
      parts.push(
        block.children.map((child) => (child.type === 'text' ? child.text : child.latex)).join(' '),
      );
    } else if (block.type === 'list') {
      for (const item of block.items) {
        parts.push(
          item.map((child) => (child.type === 'text' ? child.text : child.latex)).join(' '),
        );
      }
    } else if (block.type === 'math_block') {
      parts.push(block.latex);
    } else if (block.type === 'callout') {
      const inner = block.content
        .map((line) =>
          line.map((child) => (child.type === 'text' ? child.text : child.latex)).join(' '),
        )
        .join(' ');
      parts.push(`${block.title ? `${block.title}: ` : ''}${inner}`);
    } else if (block.type === 'image') {
      if (block.caption) parts.push(block.caption);
    }
  }

  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

export function extractEssayResponseText(response: Json): string {
  if (response && typeof response === 'object' && !Array.isArray(response)) {
    const rec = response as Record<string, unknown>;
    if (typeof rec.text === 'string') {
      return rec.text.trim();
    }
    if (typeof rec.answer === 'string') {
      return rec.answer.trim();
    }
  }
  if (typeof response === 'string') {
    return response.trim();
  }
  return '';
}

export function parseEssayRubricLevels(rubricJson: Json | null): EssayRubricCriterion[] {
  const defaults: EssayRubricCriterion[] = [
    { score: 1, criteria: 'Langkah atau konsep utama belum tepat atau masih tidak lengkap.' },
    {
      score: 2,
      criteria: 'Sebagian konsep dan langkah sudah benar, namun belum tuntas atau kurang teliti.',
    },
    {
      score: 3,
      criteria: 'Penjelasan konsep, langkah pengerjaan, dan simpulan sudah tepat dan jelas.',
    },
  ];

  if (!rubricJson || typeof rubricJson !== 'object' || Array.isArray(rubricJson)) {
    return defaults;
  }

  const rec = rubricJson as Record<string, unknown>;
  const rawLevels = Array.isArray(rec.levels) ? rec.levels : null;
  if (!rawLevels) {
    return defaults;
  }

  const byScore = new Map<1 | 2 | 3, string>();
  for (const entry of rawLevels) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const item = entry as Record<string, unknown>;
    const scoreNum = Number(item.score);
    const criteria = typeof item.criteria === 'string' ? item.criteria.trim() : '';
    if ((scoreNum === 1 || scoreNum === 2 || scoreNum === 3) && criteria.length > 0) {
      byScore.set(scoreNum, criteria);
    }
  }

  return defaults.map((fallback) => ({
    score: fallback.score,
    criteria: byScore.get(fallback.score) ?? fallback.criteria,
  }));
}

/**
 * Memverifikasi apakah aktor (`teacher` pemilik atau `superadmin`) berhak mengakses data siswa.
 * Guru lain yang tidak memiliki relasi aktif di `teacher_students` ditolak dengan status 403.
 */
export async function verifyTeacherStudentAccess(params: {
  adminClient: AdminSupabaseClient;
  actor: Pick<AuthenticatedProfile, 'id' | 'role' | 'isActive'>;
  studentId: string;
}): Promise<TeacherStudentAccessResult> {
  const { adminClient, actor, studentId } = params;

  if (!actor.isActive || (actor.role !== 'teacher' && actor.role !== 'superadmin')) {
    return {
      ok: false,
      status: 403,
      error: 'Hanya guru aktif atau admin sistem yang dapat mengakses halaman ini.',
    };
  }

  const { data: studentProfile, error: studentError } = await adminClient
    .from('profiles')
    .select('id, full_name, role, is_active')
    .eq('id', studentId)
    .maybeSingle();

  if (studentError || !studentProfile || studentProfile.role !== 'student') {
    return {
      ok: false,
      status: 404,
      error: 'Siswa tidak ditemukan.',
    };
  }

  const { data: activeLinks, error: linkError } = await adminClient
    .from('teacher_students')
    .select('teacher_id')
    .eq('student_id', studentId)
    .eq('status', 'active')
    .order('joined_at', { ascending: false })
    .limit(10);

  if (linkError) {
    return {
      ok: false,
      status: 500,
      error: 'Gagal memeriksa relasi guru dan siswa.',
    };
  }

  const links = activeLinks ?? [];
  const isOwnerTeacher =
    actor.role === 'teacher' && links.some((link) => link.teacher_id === actor.id);

  if (actor.role === 'teacher' && !isOwnerTeacher) {
    return {
      ok: false,
      status: 403,
      error: 'Anda tidak memiliki akses ke siswa ini.',
    };
  }

  const primaryTeacherId = isOwnerTeacher ? actor.id : (links[0]?.teacher_id ?? null);
  let teacherInfo: { id: string; fullName: string } | null = null;
  if (primaryTeacherId) {
    const { data: teacherRow } = await adminClient
      .from('profiles')
      .select('id, full_name')
      .eq('id', primaryTeacherId)
      .maybeSingle();
    if (teacherRow) {
      teacherInfo = { id: teacherRow.id, fullName: teacherRow.full_name };
    }
  }

  return {
    ok: true,
    student: {
      id: studentProfile.id,
      fullName: studentProfile.full_name,
    },
    teacher: teacherInfo,
    isOwnerTeacher,
    canViewPrivateNotes: actor.role === 'teacher' && isOwnerTeacher,
  };
}

function buildDailyActivitySeries(
  todayKey: string,
  activeByDay?: Map<string, Set<string>>,
  sessionsByDay?: Map<string, number>,
): TeacherDashboardDailyPoint[] {
  const weekdayFmt = new Intl.DateTimeFormat('id-ID', { weekday: 'short', timeZone: 'UTC' });
  const dateFmt = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

  const points: TeacherDashboardDailyPoint[] = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const dateKey = addCalendarDays(todayKey, offset);
    const utcMidday = new Date(`${dateKey}T12:00:00Z`);
    const rawWeekday = weekdayFmt.format(utcMidday).replace('.', '');
    const label = rawWeekday.charAt(0).toUpperCase() + rawWeekday.slice(1);
    const shortDate = dateFmt.format(utcMidday);
    points.push({
      dateKey,
      label,
      shortDate,
      activeStudents: activeByDay?.get(dateKey)?.size ?? 0,
      finishedSessions: sessionsByDay?.get(dateKey) ?? 0,
    });
  }
  return points;
}

/**
 * Mengambil ringkasan beranda guru `G1`: siswa aktif minggu ini, uraian menunggu penilaian,
 * siswa yang belum belajar selama 7 hari terakhir, aktivitas 7 hari, dan distribusi Level 1–4.
 */
export async function getTeacherDashboardData(params: {
  adminClient: AdminSupabaseClient;
  teacherId: string;
}): Promise<TeacherDashboardData> {
  const { adminClient, teacherId } = params;
  const [overview, runtime] = await Promise.all([
    getTeacherSettingsOverview({ adminClient, teacherId }),
    getMasteryRuntimeSettings(adminClient),
  ]);

  const activeStudents = overview.activeStudents;
  const studentIds = activeStudents.map((s) => s.id);
  const todayKey = getLocalDateKey(new Date(), runtime.timezone);
  const sevenDaysAgoKey = addCalendarDays(todayKey, -6);

  if (studentIds.length === 0) {
    return {
      inviteCode: overview.settings?.inviteCode ?? null,
      inviteEnabled: overview.settings?.inviteEnabled ?? false,
      codeUpdatedAt: overview.settings?.codeRotatedAt ?? null,
      activeStudentsCount: 0,
      activeThisWeekCount: 0,
      pendingEssaysCount: 0,
      inactiveSevenDaysCount: 0,
      pendingEssays: [],
      inactiveSevenDaysStudents: [],
      dailyActivity7d: buildDailyActivitySeries(todayKey),
      levelDistribution: MASTERY_LEVEL_ORDER.map((level) => ({
        level,
        achievedCount: 0,
        inProgressCount: 0,
        totalSlots: 0,
      })),
      timezone: runtime.timezone,
    };
  }

  const [studyDaysRes, attemptsRes, unitsRes, progressRes] = await Promise.all([
    adminClient
      .from('study_days')
      .select('student_id, day')
      .in('student_id', studentIds)
      .order('day', { ascending: false }),
    adminClient
      .from('attempts')
      .select('id, student_id, unit_id, level, status, started_at, finished_at')
      .in('student_id', studentIds)
      .order('started_at', { ascending: false }),
    adminClient.from('units').select('id, code, title, status').eq('track', 'REG'),
    adminClient
      .from('unit_level_progress')
      .select('student_id, unit_id, level, status')
      .in('student_id', studentIds),
  ]);

  const studentNameMap = new Map(activeStudents.map((s) => [s.id, s.fullName]));
  const unitMap = new Map((unitsRes.data ?? []).map((u) => [u.id, u]));
  const publishedRegUnits = (unitsRes.data ?? []).filter((u) => u.status === 'published');
  const publishedRegUnitIds = new Set(publishedRegUnits.map((u) => u.id));

  const lastStudyDateByStudent = new Map<string, string>();
  const activeWeekStudents = new Set<string>();
  const activeByDay = new Map<string, Set<string>>();
  for (const row of studyDaysRes.data ?? []) {
    const existing = lastStudyDateByStudent.get(row.student_id);
    if (!existing || row.day > existing) {
      lastStudyDateByStudent.set(row.student_id, row.day);
    }
    if (row.day >= sevenDaysAgoKey) {
      activeWeekStudents.add(row.student_id);
      if (row.day <= todayKey) {
        const set = activeByDay.get(row.day) ?? new Set<string>();
        set.add(row.student_id);
        activeByDay.set(row.day, set);
      }
    }
  }

  const lastActivityAtByStudent = new Map<string, string>();
  const sessionsByDay = new Map<string, number>();
  const finishedAttemptById = new Map<
    string,
    {
      id: string;
      studentId: string;
      unitId: string;
      level: MasteryLevelCode;
      finishedAt: string;
    }
  >();

  for (const attempt of attemptsRes.data ?? []) {
    const activityTs = attempt.finished_at ?? attempt.started_at;
    const prevTs = lastActivityAtByStudent.get(attempt.student_id);
    if (!prevTs || activityTs > prevTs) {
      lastActivityAtByStudent.set(attempt.student_id, activityTs);
    }
    if (attempt.status === 'finished') {
      const attemptDateKey = getLocalDateKey(new Date(activityTs), runtime.timezone);
      if (attemptDateKey >= sevenDaysAgoKey) {
        activeWeekStudents.add(attempt.student_id);
        if (attemptDateKey <= todayKey) {
          const set = activeByDay.get(attemptDateKey) ?? new Set<string>();
          set.add(attempt.student_id);
          activeByDay.set(attemptDateKey, set);
          sessionsByDay.set(attemptDateKey, (sessionsByDay.get(attemptDateKey) ?? 0) + 1);
        }
      }
      finishedAttemptById.set(attempt.id, {
        id: attempt.id,
        studentId: attempt.student_id,
        unitId: attempt.unit_id,
        level: attempt.level,
        finishedAt: attempt.finished_at ?? attempt.started_at,
      });
    }
  }

  const totalLevelSlots = activeStudents.length * publishedRegUnits.length;
  const levelCounts = new Map<MasteryLevelCode, { achieved: number; inProgress: number }>();
  for (const lvl of MASTERY_LEVEL_ORDER) {
    levelCounts.set(lvl, { achieved: 0, inProgress: 0 });
  }
  for (const row of progressRes.data ?? []) {
    if (publishedRegUnitIds.size > 0 && !publishedRegUnitIds.has(row.unit_id)) continue;
    const bucket = levelCounts.get(row.level);
    if (!bucket) continue;
    if (row.status === 'achieved') bucket.achieved += 1;
    else if (row.status === 'in_progress') bucket.inProgress += 1;
  }

  const levelDistribution: TeacherDashboardLevelStat[] = MASTERY_LEVEL_ORDER.map((level) => {
    const counts = levelCounts.get(level) ?? { achieved: 0, inProgress: 0 };
    return {
      level,
      achievedCount: counts.achieved,
      inProgressCount: counts.inProgress,
      totalSlots: totalLevelSlots,
    };
  });

  const finishedAttemptIds = Array.from(finishedAttemptById.keys());
  const pendingEssays: TeacherDashboardEssayItem[] = [];

  if (finishedAttemptIds.length > 0) {
    const { data: pendingAnswerRows } = await adminClient
      .from('attempt_answers')
      .select('id, attempt_id, question_id, response, review_status, answered_at')
      .in('attempt_id', finishedAttemptIds)
      .eq('review_status', 'pending')
      .order('answered_at', { ascending: false })
      .limit(40);

    const questionIds = Array.from(
      new Set((pendingAnswerRows ?? []).map((row) => row.question_id)),
    );
    const { data: questionRows } =
      questionIds.length > 0
        ? await adminClient
            .from('questions')
            .select('id, type')
            .in('id', questionIds)
            .eq('type', 'essay')
        : { data: [] };
    const essayQuestionIds = new Set((questionRows ?? []).map((q) => q.id));

    for (const ans of pendingAnswerRows ?? []) {
      if (!essayQuestionIds.has(ans.question_id)) continue;
      const attempt = finishedAttemptById.get(ans.attempt_id);
      if (!attempt) continue;
      const unit = unitMap.get(attempt.unitId);
      const preview = extractEssayResponseText(ans.response).slice(0, 140);
      pendingEssays.push({
        answerId: ans.id,
        attemptId: ans.attempt_id,
        studentId: attempt.studentId,
        studentName: studentNameMap.get(attempt.studentId) ?? 'Siswa',
        unitId: attempt.unitId,
        unitCode: unit?.code ?? 'BAB',
        unitTitle: unit?.title ?? 'Bab belajar',
        level: attempt.level,
        submittedAt: attempt.finishedAt,
        answerPreview: preview,
      });
    }
  }

  const inactiveSevenDaysStudents: TeacherDashboardInactiveStudent[] = activeStudents
    .filter((s) => !activeWeekStudents.has(s.id))
    .map((s) => ({
      studentId: s.id,
      fullName: s.fullName,
      lastStudyDate: lastStudyDateByStudent.get(s.id) ?? null,
      lastActivityAt: lastActivityAtByStudent.get(s.id) ?? null,
    }));

  return {
    inviteCode: overview.settings?.inviteCode ?? null,
    inviteEnabled: overview.settings?.inviteEnabled ?? false,
    codeUpdatedAt: overview.settings?.codeRotatedAt ?? null,
    activeStudentsCount: activeStudents.length,
    activeThisWeekCount: activeWeekStudents.size,
    pendingEssaysCount: pendingEssays.length,
    inactiveSevenDaysCount: inactiveSevenDaysStudents.length,
    pendingEssays: pendingEssays.slice(0, 8),
    inactiveSevenDaysStudents: inactiveSevenDaysStudents.slice(0, 8),
    dailyActivity7d: buildDailyActivitySeries(todayKey, activeByDay, sessionsByDay),
    levelDistribution,
    timezone: runtime.timezone,
  };
}

/**
 * Mengambil daftar siswa bimbingan guru `G2` lengkap dengan 4 indikator penguasaan mini,
 * poin, hari belajar, dan jumlah uraian yang menunggu penilaian.
 */
export async function listTeacherStudents(params: {
  adminClient: AdminSupabaseClient;
  teacherId: string;
  query?: string;
}): Promise<TeacherStudentsListResult> {
  const { adminClient, teacherId, query } = params;
  const [overview, runtime, unitsRes] = await Promise.all([
    getTeacherSettingsOverview({ adminClient, teacherId }),
    getMasteryRuntimeSettings(adminClient),
    adminClient
      .from('units')
      .select('id, code, title, grade, sort_order')
      .eq('status', 'published')
      .eq('track', 'REG')
      .order('sort_order', { ascending: true }),
  ]);

  const regUnits = unitsRes.data ?? [];
  const totalPossibleLevels = regUnits.length * MASTERY_LEVEL_ORDER.length;
  const activeStudents = overview.activeStudents;
  const normalizedQuery = query?.trim().toLowerCase() ?? '';
  const filteredStudents = normalizedQuery
    ? activeStudents.filter((student) => student.fullName.toLowerCase().includes(normalizedQuery))
    : activeStudents;

  const studentIds = filteredStudents.map((s) => s.id);
  if (studentIds.length === 0) {
    return {
      students: [],
      totalActiveCount: activeStudents.length,
      timezone: runtime.timezone,
    };
  }

  const [progressRes, unlocksRes, studyDaysRes, xpRes, attemptsRes] = await Promise.all([
    adminClient
      .from('unit_level_progress')
      .select(
        'student_id, unit_id, level, status, best_score_pct, last_score_pct, attempts_count, achieved_at',
      )
      .in('student_id', studentIds),
    adminClient
      .from('level_unlocks')
      .select('student_id, unit_id, level')
      .in('student_id', studentIds),
    adminClient.from('study_days').select('student_id, day').in('student_id', studentIds),
    adminClient.from('xp_events').select('student_id, amount').in('student_id', studentIds),
    adminClient
      .from('attempts')
      .select('id, student_id, status, started_at, finished_at')
      .in('student_id', studentIds),
  ]);

  const finishedAttemptToStudent = new Map<string, string>();
  const lastActivityAtByStudent = new Map<string, string>();
  for (const attempt of attemptsRes.data ?? []) {
    const ts = attempt.finished_at ?? attempt.started_at;
    const prev = lastActivityAtByStudent.get(attempt.student_id);
    if (!prev || ts > prev) {
      lastActivityAtByStudent.set(attempt.student_id, ts);
    }
    if (attempt.status === 'finished') {
      finishedAttemptToStudent.set(attempt.id, attempt.student_id);
    }
  }

  const pendingEssayCountByStudent = new Map<string, number>();
  const finishedIds = Array.from(finishedAttemptToStudent.keys());
  if (finishedIds.length > 0) {
    const { data: pendingRows } = await adminClient
      .from('attempt_answers')
      .select('attempt_id, question_id')
      .in('attempt_id', finishedIds)
      .eq('review_status', 'pending');

    const questionIds = Array.from(new Set((pendingRows ?? []).map((r) => r.question_id)));
    const { data: essayQuestions } =
      questionIds.length > 0
        ? await adminClient.from('questions').select('id').in('id', questionIds).eq('type', 'essay')
        : { data: [] };
    const essayIds = new Set((essayQuestions ?? []).map((q) => q.id));

    for (const row of pendingRows ?? []) {
      if (!essayIds.has(row.question_id)) continue;
      const stId = finishedAttemptToStudent.get(row.attempt_id);
      if (!stId) continue;
      pendingEssayCountByStudent.set(stId, (pendingEssayCountByStudent.get(stId) ?? 0) + 1);
    }
  }

  const studyDatesByStudent = new Map<string, string[]>();
  for (const row of studyDaysRes.data ?? []) {
    const arr = studyDatesByStudent.get(row.student_id) ?? [];
    arr.push(row.day);
    studyDatesByStudent.set(row.student_id, arr);
  }

  const xpByStudent = new Map<string, number>();
  for (const row of xpRes.data ?? []) {
    xpByStudent.set(row.student_id, (xpByStudent.get(row.student_id) ?? 0) + Number(row.amount));
  }

  const progressByStudentUnit = new Map<string, Map<string, UnitLevelProgressSnapshot[]>>();
  for (const row of progressRes.data ?? []) {
    const unitMap = progressByStudentUnit.get(row.student_id) ?? new Map();
    const list = unitMap.get(row.unit_id) ?? [];
    list.push({
      level: row.level,
      status: row.status,
      best_score_pct: Number(row.best_score_pct),
      last_score_pct: Number(row.last_score_pct),
      attempts_count: row.attempts_count,
      achieved_at: row.achieved_at,
    });
    unitMap.set(row.unit_id, list);
    progressByStudentUnit.set(row.student_id, unitMap);
  }

  const unlocksByStudentUnit = new Map<string, Map<string, Set<MasteryLevelCode>>>();
  for (const row of unlocksRes.data ?? []) {
    const unitMap = unlocksByStudentUnit.get(row.student_id) ?? new Map();
    const set = unitMap.get(row.unit_id) ?? new Set<MasteryLevelCode>();
    set.add(row.level);
    unitMap.set(row.unit_id, set);
    unlocksByStudentUnit.set(row.student_id, unitMap);
  }

  const todayKey = getLocalDateKey(new Date(), runtime.timezone);
  const students: TeacherStudentListItem[] = filteredStudents.map((student) => {
    const studentProgressMap = progressByStudentUnit.get(student.id) ?? new Map();
    const studentUnlocksMap = unlocksByStudentUnit.get(student.id) ?? new Map();

    let achievedLevelsCount = 0;
    const allUnitsWithIndicators: Array<{
      unitId: string;
      unitCode: string;
      unitTitle: string;
      hasActivity: boolean;
      indicators: UnitLevelIndicatorState[];
    }> = [];

    for (const unit of regUnits) {
      const progressRows = studentProgressMap.get(unit.id) ?? [];
      const unlockSet = studentUnlocksMap.get(unit.id) ?? new Set<MasteryLevelCode>();
      const indicators = buildUnitLevelIndicators({
        progressRows,
        unlockedLevels: unlockSet,
      });
      achievedLevelsCount += indicators.filter((ind) => ind.progressStatus === 'achieved').length;
      const hasActivity = progressRows.length > 0 || unlockSet.size > 0;
      allUnitsWithIndicators.push({
        unitId: unit.id,
        unitCode: unit.code,
        unitTitle: unit.title,
        hasActivity,
        indicators,
      });
    }

    const activeHighlights = allUnitsWithIndicators.filter((u) => u.hasActivity).slice(0, 3);
    const highlightUnits = (
      activeHighlights.length > 0 ? activeHighlights : allUnitsWithIndicators.slice(0, 3)
    ).map((u) => ({
      unitId: u.unitId,
      unitCode: u.unitCode,
      unitTitle: u.unitTitle,
      indicators: u.indicators,
    }));

    return {
      studentId: student.id,
      fullName: student.fullName,
      joinedAt: student.joinedAt,
      totalXp: xpByStudent.get(student.id) ?? 0,
      streak: computeStudyStreak(studyDatesByStudent.get(student.id) ?? [], todayKey),
      achievedLevelsCount,
      totalPossibleLevels,
      pendingEssaysCount: pendingEssayCountByStudent.get(student.id) ?? 0,
      lastActivityAt: lastActivityAtByStudent.get(student.id) ?? null,
      highlightUnits,
    };
  });

  return {
    students,
    totalActiveCount: activeStudents.length,
    timezone: runtime.timezone,
  };
}

/**
 * Mengambil detail siswa `G3` untuk guru pemilik atau superadmin dukungan.
 * `teacherNotes` hanya dimuat jika `access.canViewPrivateNotes === true` (strict owner teacher).
 */
export async function getTeacherStudentDetail(params: {
  adminClient: AdminSupabaseClient;
  actor: Pick<AuthenticatedProfile, 'id' | 'role' | 'isActive'>;
  studentId: string;
}): Promise<{ ok: true; data: TeacherStudentDetailData } | ServiceFailure> {
  const { adminClient, actor, studentId } = params;
  const access = await verifyTeacherStudentAccess({ adminClient, actor, studentId });
  if (!access.ok) {
    return access;
  }

  const runtime = await getMasteryRuntimeSettings(adminClient);
  const todayKey = getLocalDateKey(new Date(), runtime.timezone);

  const [
    unitsRes,
    progressRes,
    unlocksRes,
    studyDaysRes,
    xpRes,
    attemptsRes,
    recommendationsRes,
    exportsRes,
    notesRes,
    reportCommentsRes,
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
    adminClient
      .from('level_unlocks')
      .select('id, unit_id, level, created_at')
      .eq('student_id', studentId),
    adminClient.from('study_days').select('day').eq('student_id', studentId),
    adminClient.from('xp_events').select('amount').eq('student_id', studentId),
    adminClient
      .from('attempts')
      .select(
        'id, unit_id, level, status, score_pct, score_points, max_points, started_at, finished_at',
      )
      .eq('student_id', studentId)
      .order('started_at', { ascending: false })
      .limit(50),
    adminClient
      .from('recommendations')
      .select('id, unit_id, level, note, done_at, created_at')
      .eq('student_id', studentId)
      .order('created_at', { ascending: false }),
    adminClient
      .from('report_exports')
      .select('id, period_start, period_end, generated_at')
      .eq('student_id', studentId)
      .order('generated_at', { ascending: false })
      .limit(10),
    access.canViewPrivateNotes
      ? adminClient
          .from('teacher_notes')
          .select('id, body, created_at, updated_at')
          .eq('student_id', studentId)
          .eq('teacher_id', actor.id)
          .order('created_at', { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    access.canViewPrivateNotes
      ? adminClient
          .from('report_comments')
          .select('body, period_start, period_end, updated_at')
          .eq('student_id', studentId)
          .eq('teacher_id', actor.id)
          .order('updated_at', { ascending: false })
          .limit(1)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const regUnits = unitsRes.data ?? [];
  const unitMap = new Map(regUnits.map((u) => [u.id, u]));

  const progressByUnit = new Map<string, UnitLevelProgressSnapshot[]>();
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
  }

  const unlockSetByUnit = new Map<string, Set<MasteryLevelCode>>();
  const unlockMetaByUnit = new Map<
    string,
    Partial<Record<MasteryLevelCode, { id: string; createdAt: string }>>
  >();
  for (const row of unlocksRes.data ?? []) {
    const set = unlockSetByUnit.get(row.unit_id) ?? new Set<MasteryLevelCode>();
    set.add(row.level);
    unlockSetByUnit.set(row.unit_id, set);

    const meta = unlockMetaByUnit.get(row.unit_id) ?? {};
    meta[row.level] = { id: row.id, createdAt: row.created_at };
    unlockMetaByUnit.set(row.unit_id, meta);
  }

  const latestAttemptByUnit = new Map<string, string>();
  const attempts: TeacherStudentAttemptItem[] = [];
  const finishedAttemptById = new Map<
    string,
    { unitId: string; level: MasteryLevelCode; submittedAt: string }
  >();

  for (const row of attemptsRes.data ?? []) {
    const ts = row.finished_at ?? row.started_at;
    if (!latestAttemptByUnit.has(row.unit_id)) {
      latestAttemptByUnit.set(row.unit_id, ts);
    }
    const unit = unitMap.get(row.unit_id);
    attempts.push({
      attemptId: row.id,
      unitId: row.unit_id,
      unitCode: unit?.code ?? 'UNIT',
      unitTitle: unit?.title ?? 'Unit belajar',
      level: row.level,
      status: row.status,
      scorePct: Number(row.score_pct),
      scorePoints: Number(row.score_points),
      maxPoints: Number(row.max_points),
      startedAt: row.started_at,
      finishedAt: row.finished_at,
    });
    if (row.status === 'finished') {
      finishedAttemptById.set(row.id, {
        unitId: row.unit_id,
        level: row.level,
        submittedAt: row.finished_at ?? row.started_at,
      });
    }
  }

  const finishedIds = Array.from(finishedAttemptById.keys());
  const weakTagInputs: Array<{ topicTag: string | null; isCorrect: boolean | null }> = [];
  const pendingEssays: TeacherEssayReviewItem[] = [];
  const reviewedEssays: TeacherEssayReviewItem[] = [];

  if (finishedIds.length > 0) {
    const { data: answerRows } = await adminClient
      .from('attempt_answers')
      .select(
        'id, attempt_id, question_id, response, is_correct, review_status, review_score, review_comment, updated_at',
      )
      .in('attempt_id', finishedIds)
      .order('updated_at', { ascending: false });

    const questionIds = Array.from(new Set((answerRows ?? []).map((r) => r.question_id)));
    const { data: questionRows } =
      questionIds.length > 0
        ? await adminClient
            .from('questions')
            .select('id, type, stem_json, tags')
            .in('id', questionIds)
        : { data: [] };

    const questionMap = new Map((questionRows ?? []).map((q) => [q.id, q]));
    const essayQuestionIds = (questionRows ?? [])
      .filter((q) => q.type === 'essay')
      .map((q) => q.id);

    const { data: rubricRows } =
      essayQuestionIds.length > 0
        ? await adminClient
            .from('question_keys')
            .select('question_id, rubric_json')
            .in('question_id', essayQuestionIds)
        : { data: [] };
    const rubricMap = new Map((rubricRows ?? []).map((r) => [r.question_id, r.rubric_json]));

    for (const ans of answerRows ?? []) {
      const q = questionMap.get(ans.question_id);
      if (!q) continue;

      if (q.type !== 'essay' && Array.isArray(q.tags)) {
        for (const tag of q.tags) {
          weakTagInputs.push({
            topicTag: tag,
            isCorrect: ans.is_correct,
          });
        }
      }

      if (q.type === 'essay') {
        const meta = finishedAttemptById.get(ans.attempt_id);
        if (!meta) continue;
        const unit = unitMap.get(meta.unitId);
        const item: TeacherEssayReviewItem = {
          answerId: ans.id,
          attemptId: ans.attempt_id,
          questionId: ans.question_id,
          unitId: meta.unitId,
          unitCode: unit?.code ?? 'UNIT',
          unitTitle: unit?.title ?? 'Unit belajar',
          level: meta.level,
          submittedAt: meta.submittedAt,
          promptText: extractTextFromJsonContent(q.stem_json) || 'Soal uraian',
          answerText: extractEssayResponseText(ans.response),
          tags: Array.isArray(q.tags) ? q.tags : [],
          reviewStatus: ans.review_status,
          reviewScore: ans.review_score,
          reviewComment: ans.review_comment,
          reviewedAt: ans.review_status === 'reviewed' ? ans.updated_at : null,
          rubricLevels: parseEssayRubricLevels(rubricMap.get(ans.question_id) ?? null),
        };

        if (ans.review_status === 'pending') {
          pendingEssays.push(item);
        } else if (ans.review_status === 'reviewed') {
          reviewedEssays.push(item);
        }
      }
    }
  }

  let achievedLevelsCount = 0;
  const unitRows: TeacherStudentUnitRow[] = regUnits.map((unit) => {
    const indicators = buildUnitLevelIndicators({
      progressRows: progressByUnit.get(unit.id) ?? [],
      unlockedLevels: unlockSetByUnit.get(unit.id) ?? new Set<MasteryLevelCode>(),
    });
    achievedLevelsCount += indicators.filter((ind) => ind.progressStatus === 'achieved').length;
    return {
      unitId: unit.id,
      code: unit.code,
      title: unit.title,
      grade: unit.grade,
      sortOrder: unit.sort_order,
      indicators,
      unlocks: unlockMetaByUnit.get(unit.id) ?? {},
      latestAttemptAt: latestAttemptByUnit.get(unit.id) ?? null,
    };
  });

  const recommendations: TeacherRecommendationItem[] = (recommendationsRes.data ?? []).map(
    (rec) => {
      const unit = unitMap.get(rec.unit_id);
      return {
        id: rec.id,
        unitId: rec.unit_id,
        unitCode: unit?.code ?? 'UNIT',
        unitTitle: unit?.title ?? 'Unit belajar',
        level: rec.level,
        note: rec.note,
        doneAt: rec.done_at,
        createdAt: rec.created_at,
      };
    },
  );

  const totalXp = (xpRes.data ?? []).reduce((sum, row) => sum + Number(row.amount), 0);
  const streak = computeStudyStreak(
    (studyDaysRes.data ?? []).map((row) => row.day),
    todayKey,
  );
  const latestCommentRow = (reportCommentsRes.data ?? [])[0] ?? null;

  return {
    ok: true,
    data: {
      student: access.student,
      teacherName: access.teacher?.fullName ?? null,
      isOwnerTeacher: access.isOwnerTeacher,
      canViewPrivateNotes: access.canViewPrivateNotes,
      timezone: runtime.timezone,
      masteryThreshold: runtime.masteryThreshold,
      totalXp,
      streak,
      achievedLevelsCount,
      totalPossibleLevels: regUnits.length * MASTERY_LEVEL_ORDER.length,
      weakTopics: aggregateWeakTopicTags(weakTagInputs, 5),
      unitRows,
      attempts,
      pendingEssays,
      reviewedEssays,
      recommendations,
      teacherNotes: access.canViewPrivateNotes
        ? (notesRes.data ?? []).map((n) => ({
            id: n.id,
            body: n.body,
            createdAt: n.created_at,
            updatedAt: n.updated_at,
          }))
        : [],
      recentExports: (exportsRes.data ?? []).map((exp) => ({
        id: exp.id,
        periodStart: exp.period_start,
        periodEnd: exp.period_end,
        generatedAt: exp.generated_at,
      })),
      latestReportComment: latestCommentRow
        ? {
            body: latestCommentRow.body,
            periodStart: latestCommentRow.period_start,
            periodEnd: latestCommentRow.period_end,
            updatedAt: latestCommentRow.updated_at,
          }
        : null,
    },
  };
}

/**
 * Membuat rekomendasi belajar guru untuk siswa bimbingan.
 */
export async function createStudentRecommendation(params: {
  adminClient: AdminSupabaseClient;
  actor: Pick<AuthenticatedProfile, 'id' | 'role' | 'isActive'>;
  studentId: string;
  unitId: string;
  level: MasteryLevelCode | null;
  note: string;
}): Promise<{ ok: true; recommendationId: string } | ServiceFailure> {
  const { adminClient, actor, studentId, unitId, level, note } = params;
  const access = await verifyTeacherStudentAccess({ adminClient, actor, studentId });
  if (!access.ok) return access;

  const { data: unitRow } = await adminClient
    .from('units')
    .select('id, code')
    .eq('id', unitId)
    .eq('status', 'published')
    .eq('track', 'REG')
    .maybeSingle();

  if (!unitRow) {
    return { ok: false, status: 404, error: 'Unit pembelajaran tidak ditemukan.' };
  }

  const effectiveTeacherId = access.isOwnerTeacher ? actor.id : access.teacher?.id;
  if (!effectiveTeacherId) {
    return {
      ok: false,
      status: 400,
      error: 'Siswa belum terhubung dengan guru aktif untuk membuat rekomendasi.',
    };
  }

  const { data: inserted, error } = await adminClient
    .from('recommendations')
    .insert({
      teacher_id: effectiveTeacherId,
      student_id: studentId,
      unit_id: unitId,
      level,
      note: note.trim(),
    })
    .select('id')
    .single();

  if (error || !inserted) {
    return { ok: false, status: 500, error: 'Gagal menyimpan rekomendasi belajar.' };
  }

  if (actor.role === 'superadmin') {
    await writeAuditLog(adminClient, {
      actorId: actor.id,
      action: 'teacher.recommendation.create',
      entity: 'recommendations',
      entityId: inserted.id,
      meta: { studentId, unitCode: unitRow.code, level },
    });
  }

  return { ok: true, recommendationId: inserted.id };
}

/**
 * Memperbarui atau menghapus rekomendasi belajar.
 */
export async function updateStudentRecommendation(params: {
  adminClient: AdminSupabaseClient;
  actor: Pick<AuthenticatedProfile, 'id' | 'role' | 'isActive'>;
  studentId: string;
  recommendationId: string;
  action: 'complete' | 'reopen' | 'delete';
}): Promise<{ ok: true } | ServiceFailure> {
  const { adminClient, actor, studentId, recommendationId, action } = params;
  const access = await verifyTeacherStudentAccess({ adminClient, actor, studentId });
  if (!access.ok) return access;

  const { data: existing } = await adminClient
    .from('recommendations')
    .select('id, teacher_id, student_id')
    .eq('id', recommendationId)
    .eq('student_id', studentId)
    .maybeSingle();

  if (!existing) {
    return { ok: false, status: 404, error: 'Rekomendasi tidak ditemukan.' };
  }

  if (action === 'delete') {
    const { error } = await adminClient.from('recommendations').delete().eq('id', recommendationId);
    if (error) {
      return { ok: false, status: 500, error: 'Gagal menghapus rekomendasi.' };
    }
  } else {
    const { error } = await adminClient
      .from('recommendations')
      .update({
        done_at: action === 'complete' ? new Date().toISOString() : null,
      })
      .eq('id', recommendationId);
    if (error) {
      return { ok: false, status: 500, error: 'Gagal memperbarui status rekomendasi.' };
    }
  }

  if (actor.role === 'superadmin') {
    await writeAuditLog(adminClient, {
      actorId: actor.id,
      action: `teacher.recommendation.${action}`,
      entity: 'recommendations',
      entityId: recommendationId,
      meta: { studentId },
    });
  }

  return { ok: true };
}

/**
 * Membuka lebih awal level penguasaan tertentu bagi siswa (`FR-TCH-4`, `D-03`).
 */
export async function unlockStudentLevel(params: {
  adminClient: AdminSupabaseClient;
  actor: Pick<AuthenticatedProfile, 'id' | 'role' | 'isActive'>;
  studentId: string;
  unitId: string;
  level: MasteryLevelCode;
}): Promise<{ ok: true; unlockId: string } | ServiceFailure> {
  const { adminClient, actor, studentId, unitId, level } = params;
  const access = await verifyTeacherStudentAccess({ adminClient, actor, studentId });
  if (!access.ok) return access;

  if (level === 'FND') {
    return {
      ok: false,
      status: 400,
      error: `${MASTERY_LEVEL_META.FND.title} selalu terbuka secara bawaan.`,
    };
  }

  const { data: unitRow } = await adminClient
    .from('units')
    .select('id, code')
    .eq('id', unitId)
    .eq('status', 'published')
    .eq('track', 'REG')
    .maybeSingle();

  if (!unitRow) {
    return { ok: false, status: 404, error: 'Unit pembelajaran tidak ditemukan.' };
  }

  const { data: existing } = await adminClient
    .from('level_unlocks')
    .select('id')
    .eq('student_id', studentId)
    .eq('unit_id', unitId)
    .eq('level', level)
    .maybeSingle();

  if (existing) {
    return { ok: true, unlockId: existing.id };
  }

  const { data: inserted, error } = await adminClient
    .from('level_unlocks')
    .insert({
      student_id: studentId,
      unit_id: unitId,
      level,
      unlocked_by: actor.id,
    })
    .select('id')
    .single();

  if (error || !inserted) {
    return { ok: false, status: 500, error: 'Gagal membuka level penguasaan.' };
  }

  if (actor.role === 'superadmin') {
    await writeAuditLog(adminClient, {
      actorId: actor.id,
      action: 'teacher.level_unlock.create',
      entity: 'level_unlocks',
      entityId: inserted.id,
      meta: { studentId, unitCode: unitRow.code, level },
    });
  }

  return { ok: true, unlockId: inserted.id };
}

/**
 * Mencabut pembukaan level manual guru.
 */
export async function revokeStudentLevelUnlock(params: {
  adminClient: AdminSupabaseClient;
  actor: Pick<AuthenticatedProfile, 'id' | 'role' | 'isActive'>;
  studentId: string;
  unlockId: string;
}): Promise<{ ok: true } | ServiceFailure> {
  const { adminClient, actor, studentId, unlockId } = params;
  const access = await verifyTeacherStudentAccess({ adminClient, actor, studentId });
  if (!access.ok) return access;

  const { data: existing } = await adminClient
    .from('level_unlocks')
    .select('id')
    .eq('id', unlockId)
    .eq('student_id', studentId)
    .maybeSingle();

  if (!existing) {
    return { ok: false, status: 404, error: 'Entri pembukaan level tidak ditemukan.' };
  }

  const { error } = await adminClient.from('level_unlocks').delete().eq('id', unlockId);
  if (error) {
    return { ok: false, status: 500, error: 'Gagal mencabut pembukaan level.' };
  }

  if (actor.role === 'superadmin') {
    await writeAuditLog(adminClient, {
      actorId: actor.id,
      action: 'teacher.level_unlock.revoke',
      entity: 'level_unlocks',
      entityId: unlockId,
      meta: { studentId },
    });
  }

  return { ok: true };
}

/**
 * Menyimpan catatan pribadi guru terhadap siswa.
 * STRICT PRIVACY: tidak pernah boleh diakses oleh siswa maupun superadmin (`PRD.md` bagian 8).
 */
export async function saveTeacherNote(params: {
  adminClient: AdminSupabaseClient;
  actor: Pick<AuthenticatedProfile, 'id' | 'role' | 'isActive'>;
  studentId: string;
  body: string;
}): Promise<{ ok: true; noteId: string } | ServiceFailure> {
  const { adminClient, actor, studentId, body } = params;
  const access = await verifyTeacherStudentAccess({ adminClient, actor, studentId });
  if (!access.ok) return access;

  if (!access.canViewPrivateNotes) {
    return {
      ok: false,
      status: 403,
      error: 'Catatan pribadi hanya dapat dibuat oleh guru pemilik siswa.',
    };
  }

  const trimmed = body.trim();
  if (trimmed.length === 0) {
    return { ok: false, status: 400, error: 'Isi catatan pribadi tidak boleh kosong.' };
  }

  const { data: inserted, error } = await adminClient
    .from('teacher_notes')
    .insert({
      teacher_id: actor.id,
      student_id: studentId,
      body: trimmed,
    })
    .select('id')
    .single();

  if (error || !inserted) {
    return { ok: false, status: 500, error: 'Gagal menyimpan catatan pribadi guru.' };
  }

  return { ok: true, noteId: inserted.id };
}

/**
 * Menghapus catatan pribadi milik guru pembuat catatan.
 */
export async function deleteTeacherNote(params: {
  adminClient: AdminSupabaseClient;
  actor: Pick<AuthenticatedProfile, 'id' | 'role' | 'isActive'>;
  studentId: string;
  noteId: string;
}): Promise<{ ok: true } | ServiceFailure> {
  const { adminClient, actor, studentId, noteId } = params;
  const access = await verifyTeacherStudentAccess({ adminClient, actor, studentId });
  if (!access.ok) return access;

  if (!access.canViewPrivateNotes) {
    return {
      ok: false,
      status: 403,
      error: 'Catatan pribadi hanya dapat dikelola oleh guru pemilik siswa.',
    };
  }

  const { data: deleted, error } = await adminClient
    .from('teacher_notes')
    .delete()
    .eq('id', noteId)
    .eq('student_id', studentId)
    .eq('teacher_id', actor.id)
    .select('id')
    .maybeSingle();

  if (error) {
    return { ok: false, status: 500, error: 'Gagal menghapus catatan pribadi.' };
  }
  if (!deleted) {
    return { ok: false, status: 404, error: 'Catatan pribadi tidak ditemukan.' };
  }

  return { ok: true };
}

/**
 * Menilai soal uraian dengan rubrik 1–3 dan komentar pembinaan (`FR-TCH-5`).
 * Sesuai `FR-MST-4` & `D-04`, tindakan ini TIDAK mengubah `attempts.score_pct` maupun `unit_level_progress.best_score_pct`.
 */
export async function reviewStudentEssay(params: {
  adminClient: AdminSupabaseClient;
  actor: Pick<AuthenticatedProfile, 'id' | 'role' | 'isActive'>;
  studentId: string;
  answerId: string;
  reviewScore: 1 | 2 | 3;
  reviewComment: string;
}): Promise<{ ok: true; answerId: string } | ServiceFailure> {
  const { adminClient, actor, studentId, answerId, reviewScore, reviewComment } = params;
  const access = await verifyTeacherStudentAccess({ adminClient, actor, studentId });
  if (!access.ok) return access;

  const { data: answerRow, error: answerError } = await adminClient
    .from('attempt_answers')
    .select('id, attempt_id, question_id')
    .eq('id', answerId)
    .maybeSingle();

  if (answerError || !answerRow) {
    return { ok: false, status: 404, error: 'Jawaban uraian tidak ditemukan.' };
  }

  const [attemptRes, questionRes] = await Promise.all([
    adminClient
      .from('attempts')
      .select('id, student_id, status')
      .eq('id', answerRow.attempt_id)
      .maybeSingle(),
    adminClient.from('questions').select('id, type').eq('id', answerRow.question_id).maybeSingle(),
  ]);

  if (!attemptRes.data || attemptRes.data.student_id !== studentId) {
    return { ok: false, status: 403, error: 'Jawaban tidak termasuk milik siswa ini.' };
  }
  if (attemptRes.data.status !== 'finished') {
    return {
      ok: false,
      status: 400,
      error: 'Hanya jawaban dari sesi yang telah diselesaikan yang dapat dinilai.',
    };
  }
  if (!questionRes.data || questionRes.data.type !== 'essay') {
    return { ok: false, status: 400, error: 'Penilaian rubrik hanya berlaku untuk soal uraian.' };
  }

  const { error: updateError } = await adminClient
    .from('attempt_answers')
    .update({
      review_status: 'reviewed',
      review_score: reviewScore,
      review_comment: reviewComment.trim(),
      reviewer_id: actor.id,
      updated_at: new Date().toISOString(),
    })
    .eq('id', answerId);

  if (updateError) {
    return { ok: false, status: 500, error: 'Gagal menyimpan penilaian uraian.' };
  }

  if (actor.role === 'superadmin') {
    await writeAuditLog(adminClient, {
      actorId: actor.id,
      action: 'teacher.essay.review',
      entity: 'attempt_answers',
      entityId: answerId,
      meta: { studentId, reviewScore },
    });
  }

  return { ok: true, answerId };
}
