import 'server-only';
import { randomInt } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { buildReviewAnswerDisplay } from '@/lib/content/review-answer';
import {
  createEmptyContentDocument,
  parseContentDocument,
  parseQuestionOptionContent,
  type ContentDocument,
  type InlineNode,
} from '@/lib/content/schema';
import { isAutomaticQuestionType } from '@/lib/content/status';
import {
  answerSpecSchema,
  computeAttemptSummary,
  gradeQuestion,
  optionMetaMapSchema,
  type AnswerSpec,
  type ErrorType,
  type FieldGradeResult,
  type GradeOutcome,
  type OptionMetaMap,
  type QuestionType,
  type StudentResponse,
} from '@/lib/grading';
import { computeNextLevelProgress, getNextMasteryLevel, MASTERY_LEVEL_META } from '@/lib/mastery';
import {
  awardXpEventsIdempotent,
  checkLevelAccessForStudent,
  completeMatchingRecommendations,
  getMasteryRuntimeSettings,
  recordStudyDayActivity,
  type XpAwardInput,
} from '@/lib/server/progress-service';
import {
  getStudentActiveTeacherId,
  isStudentAllowedToAccessUnit,
} from '@/lib/server/student-learning-service';
import type { Database, Json } from '@/lib/supabase/database.types';

export type SessionAdminClient = SupabaseClient<Database>;
export type MasteryLevel = Database['public']['Enums']['mastery_level'];
export type UnitLevelStatus = Database['public']['Enums']['unit_level_status'];

/**
 * DTO aman untuk kotak isian yang dikirim ke klien SEBELUM soal dijawab.
 * Dilarang keras menyertakan `accepted` atau `tolerance`.
 */
export interface SafeShortAnswerField {
  label: string;
  answerType: 'number' | 'text' | 'expression';
  numericFormat: 'any' | 'integer';
}

/**
 * DTO aman untuk opsi pilihan ganda (tanpa penanda benar/salah atau option_meta).
 */
export interface SafeQuestionOption {
  id: string;
  content: InlineNode[];
}

export interface AnswerFeedbackPayload {
  questionId: string;
  outcome: GradeOutcome;
  isCorrect: boolean | null;
  pointsAwarded: number;
  maxPoints: number;
  reviewStatus: 'na' | 'pending' | 'reviewed';
  errorType: ErrorType | null;
  optionFeedback: string | null;
  correctOptionIds: string[];
  fieldResults?: FieldGradeResult[];
  explanation: ContentDocument | null;
  allAnswered: boolean;
}

export interface AnsweredQuestionRecord extends Omit<AnswerFeedbackPayload, 'allAnswered'> {
  response: StudentResponse;
}

export interface SafeSessionQuestion {
  id: string;
  position: number;
  type: QuestionType;
  stem: ContentDocument;
  maxPoints: number;
  partialCredit: boolean;
  options: SafeQuestionOption[];
  fields: SafeShortAnswerField[];
  answered: AnsweredQuestionRecord | null;
}

export interface ReviewQuestionItem {
  questionId: string;
  position: number;
  type: QuestionType;
  stem: ContentDocument;
  outcome: GradeOutcome;
  yourAnswerText: string;
  correctAnswerText: string;
  yourAnswerNodes: InlineNode[];
  correctAnswerNodes: InlineNode[];
  explanation: ContentDocument | null;
}

export interface SessionSummaryPayload {
  attemptId: string;
  unitCode: string;
  unitTitle: string;
  activityTitle: string;
  level: MasteryLevel;
  scorePoints: number;
  maxPoints: number;
  scorePct: number;
  autoTotal: number;
  correctCount: number;
  partialCount: number;
  incorrectCount: number;
  pendingEssayCount: number;
  questionsToReview: ReviewQuestionItem[];
  nextActivity: {
    id: string;
    title: string;
    kind: Database['public']['Enums']['activity_kind'];
  } | null;
  xpEarned: number;
  xpBreakdown: {
    correctAnswersCount: number;
    correctAnswersXp: number;
    sessionCompletedXp: number;
    levelAchievedXp: number;
  };
  indicatorChange: {
    level: MasteryLevel;
    previousStatus: UnitLevelStatus;
    currentStatus: UnitLevelStatus;
    bestScorePct: number;
    threshold: number;
    newlyAchieved: boolean;
    unlockedNextLevel: MasteryLevel | null;
  };
  completedRecommendationsCount: number;
}

export interface SafeSessionState {
  attemptId: string;
  activityId: string;
  unitId: string;
  unitCode: string;
  unitTitle: string;
  activityTitle: string;
  level: MasteryLevel;
  status: 'in_progress' | 'finished';
  resumed: boolean;
  totalQuestions: number;
  answeredCount: number;
  currentIndex: number;
  questions: SafeSessionQuestion[];
  summary: SessionSummaryPayload | null;
}

export type SessionServiceResult<T> = { ok: true; data: T } | { ok: false; error: string };

const MAX_ANSWERS_PER_MINUTE = 30;
const DEFAULT_SESSION_SIZE = 8;

function cryptoShuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

function parseSessionSize(raw: Json | undefined): number {
  const num = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : NaN;
  if (!Number.isFinite(num)) return DEFAULT_SESSION_SIZE;
  return Math.min(50, Math.max(1, Math.round(num)));
}

function parseOptionOrder(raw: Json | null): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === 'string');
}

function parseAnswerSpec(raw: Json | null): AnswerSpec | null {
  if (!raw) return null;
  const parsed = answerSpecSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

function parseOptionMeta(raw: Json | null): OptionMetaMap | null {
  if (!raw) return null;
  const parsed = optionMetaMapSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

function toSafeFields(answerSpecRaw: Json | null): SafeShortAnswerField[] {
  const parsed = parseAnswerSpec(answerSpecRaw);
  if (!parsed) return [];
  return parsed.fields.map((field) => ({
    label: field.label,
    answerType: field.answer_type,
    numericFormat: field.numeric_format ?? 'any',
  }));
}

function parseStoredResponse(raw: Json, type: QuestionType): StudentResponse {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const rec = raw as Record<string, unknown>;
    if (type === 'mcq' && typeof rec.selectedOptionId === 'string') {
      return { type: 'mcq', selectedOptionId: rec.selectedOptionId };
    }
    if (type === 'mcq_complex' && Array.isArray(rec.selectedOptionIds)) {
      return {
        type: 'mcq_complex',
        selectedOptionIds: rec.selectedOptionIds.filter((x): x is string => typeof x === 'string'),
      };
    }
    if (type === 'short_answer' && Array.isArray(rec.values)) {
      return {
        type: 'short_answer',
        values: rec.values.map((x) => (typeof x === 'string' ? x : '')),
      };
    }
    if (type === 'essay' && typeof rec.text === 'string') {
      return { type: 'essay', text: rec.text };
    }
  }
  if (type === 'mcq') return { type: 'mcq', selectedOptionId: '' };
  if (type === 'mcq_complex') return { type: 'mcq_complex', selectedOptionIds: [] };
  if (type === 'short_answer') return { type: 'short_answer', values: [] };
  return { type: 'essay', text: '' };
}

function orderOptionsForQuestion(
  rawOptions: Array<{ id: string; sort_order: number; content_json: Json }>,
  optionOrder: string[],
): SafeQuestionOption[] {
  const byId = new Map(
    rawOptions.map((opt) => [
      opt.id,
      { id: opt.id, content: parseQuestionOptionContent(opt.content_json) },
    ]),
  );

  const ordered: SafeQuestionOption[] = [];
  const seen = new Set<string>();
  for (const id of optionOrder) {
    const found = byId.get(id);
    if (found && !seen.has(id)) {
      ordered.push(found);
      seen.add(id);
    }
  }

  for (const opt of rawOptions) {
    if (!seen.has(opt.id)) {
      const found = byId.get(opt.id);
      if (found) ordered.push(found);
    }
  }

  return ordered;
}

function buildAnsweredRecord(params: {
  questionType: QuestionType;
  maxPoints: number;
  partialCredit: boolean;
  answerRow: {
    question_id: string;
    response: Json;
    is_correct: boolean | null;
    points_awarded: number;
    error_type: ErrorType | null;
    review_status: 'na' | 'pending' | 'reviewed';
  };
  keyRow: {
    correct_option_ids: string[] | null;
    answer_spec: Json | null;
    option_meta: Json | null;
    explanation_json: Json | null;
  } | null;
}): AnsweredQuestionRecord {
  const { questionType, maxPoints, partialCredit, answerRow, keyRow } = params;
  const response = parseStoredResponse(answerRow.response, questionType);
  const answerSpec = parseAnswerSpec(keyRow?.answer_spec ?? null);
  const optionMeta = parseOptionMeta(keyRow?.option_meta ?? null);

  let outcome: GradeOutcome = 'incorrect';
  if (questionType === 'essay') {
    outcome = 'pending_review';
  } else if (answerRow.is_correct === true) {
    outcome = 'correct';
  } else if (Number(answerRow.points_awarded) > 0) {
    outcome = 'partial';
  }

  let optionFeedback: string | null = null;
  if (questionType === 'mcq' && response.type === 'mcq' && answerRow.is_correct === false) {
    optionFeedback = optionMeta?.[response.selectedOptionId]?.feedback?.trim() || null;
  }

  let fieldResults: FieldGradeResult[] | undefined;
  if (questionType === 'short_answer' && response.type === 'short_answer' && answerSpec) {
    const regraded = gradeQuestion({
      type: 'short_answer',
      maxPoints,
      partialCredit,
      answerSpec,
      response,
    });
    fieldResults = regraded.fieldResults;
  }

  return {
    questionId: answerRow.question_id,
    response,
    outcome,
    isCorrect: answerRow.is_correct,
    pointsAwarded: Number(answerRow.points_awarded),
    maxPoints: questionType === 'essay' ? 0 : maxPoints,
    reviewStatus: answerRow.review_status,
    errorType: answerRow.error_type,
    optionFeedback,
    correctOptionIds:
      questionType === 'mcq' || questionType === 'mcq_complex'
        ? (keyRow?.correct_option_ids ?? [])
        : [],
    fieldResults,
    explanation: parseContentDocument(keyRow?.explanation_json ?? null),
  };
}

/**
 * Memulai sesi baru atau melanjutkan sesi `in_progress` untuk aktivitas QUIZ (`FR-GRD-1`).
 * Menjamin nol kebocoran kunci/pembahasan untuk soal yang belum dijawab.
 */
export interface PrefetchedQuizMeta {
  unit: {
    id: string;
    code: string;
    title: string;
  };
  activity: {
    id: string;
    unit_id: string;
    kind: 'QUIZ';
    level: MasteryLevel;
    title: string;
  };
}

export async function startOrResumeQuizSession(
  adminClient: SessionAdminClient,
  studentId: string,
  input: { activityId: string; forceNew?: boolean; prefetched?: PrefetchedQuizMeta },
): Promise<SessionServiceResult<SafeSessionState>> {
  const { activityId, forceNew = false, prefetched } = input;

  let unit: { id: string; code: string; title: string };
  let activity: {
    id: string;
    unit_id: string;
    kind: 'QUIZ';
    level: MasteryLevel;
    title: string;
  };

  if (prefetched && prefetched.activity.id === activityId) {
    unit = prefetched.unit;
    activity = prefetched.activity;
  } else {
    const { data: actRow } = await adminClient
      .from('activities')
      .select('id, unit_id, kind, level, title, status')
      .eq('id', activityId)
      .maybeSingle();

    if (!actRow || actRow.status !== 'published' || actRow.kind !== 'QUIZ' || !actRow.level) {
      return { ok: false, error: 'Sesi latihan tidak ditemukan atau belum diterbitkan.' };
    }

    const [unitRes, activeTeacherId] = await Promise.all([
      adminClient
        .from('units')
        .select('id, code, title, status, visibility, created_by')
        .eq('id', actRow.unit_id)
        .maybeSingle(),
      getStudentActiveTeacherId(adminClient, studentId),
    ]);

    const unitRow = unitRes.data;
    if (!unitRow || unitRow.status !== 'published') {
      return { ok: false, error: 'Unit belum diterbitkan.' };
    }
    if (!isStudentAllowedToAccessUnit(unitRow, activeTeacherId)) {
      return { ok: false, error: 'Bab tidak tersedia untuk akun Anda.' };
    }

    unit = { id: unitRow.id, code: unitRow.code, title: unitRow.title };
    activity = {
      id: actRow.id,
      unit_id: actRow.unit_id,
      kind: 'QUIZ',
      level: actRow.level,
      title: actRow.title,
    };
  }

  // Paralelkan pemeriksaan kunci level (`FR-MST-3`) dengan lookup sesi berjalan
  const [access, existingRes] = await Promise.all([
    checkLevelAccessForStudent(adminClient, studentId, unit.id, activity.level),
    adminClient
      .from('attempts')
      .select('id, activity_id, unit_id, level, status')
      .eq('student_id', studentId)
      .eq('activity_id', activityId)
      .eq('status', 'in_progress')
      .maybeSingle(),
  ]);

  if (!access.unlocked) {
    return {
      ok: false,
      error: `${MASTERY_LEVEL_META[activity.level].fullLabel} masih terkunci. ${access.lockReason ?? 'Selesaikan level sebelumnya dulu'}.`,
    };
  }

  const existingInProgress = existingRes.data;

  if (existingInProgress && forceNew) {
    const { error: abandonErr } = await adminClient
      .from('attempts')
      .update({ status: 'abandoned' })
      .eq('id', existingInProgress.id)
      .eq('student_id', studentId);

    if (abandonErr) {
      return { ok: false, error: 'Gagal menghentikan sesi sebelumnya.' };
    }
  } else if (existingInProgress && !forceNew) {
    return hydrateInProgressAttemptWithRetry(adminClient, {
      attemptId: existingInProgress.id,
      activityId: activity.id,
      unitId: unit.id,
      unitCode: unit.code,
      unitTitle: unit.title,
      activityTitle: activity.title,
      level: activity.level,
      status: 'in_progress',
      resumed: true,
    });
  }

  // Mulai sesi baru: baca session_size & bank soal published
  const [settingRes, bankRes] = await Promise.all([
    adminClient.from('app_settings').select('value').eq('key', 'session_size').maybeSingle(),
    adminClient
      .from('questions')
      .select('id, type, stem_json, max_points, partial_credit, shuffle_options, sort_order')
      .eq('activity_id', activity.id)
      .eq('status', 'published')
      .order('sort_order', { ascending: true }),
  ]);

  const allPublished = bankRes.data ?? [];
  if (allPublished.length === 0) {
    return { ok: false, error: 'Belum ada soal terbit pada latihan ini.' };
  }

  const sessionSize = parseSessionSize(settingRes.data?.value);
  let selectedQuestions = cryptoShuffle(allPublished).slice(0, sessionSize);

  // Pastikan minimal 1 soal otomatis masuk jika bank > sessionSize dan ada soal otomatis (D-04)
  const autoPool = allPublished.filter((q) => isAutomaticQuestionType(q.type));
  if (autoPool.length > 0 && !selectedQuestions.some((q) => isAutomaticQuestionType(q.type))) {
    const guaranteedAuto = cryptoShuffle(autoPool)[0]!;
    selectedQuestions = cryptoShuffle([
      guaranteedAuto,
      ...selectedQuestions.slice(0, sessionSize - 1),
    ]);
  }

  const selectedIds = selectedQuestions.map((q) => q.id);
  const autoMaxPoints = selectedQuestions
    .filter((q) => q.type !== 'essay')
    .reduce((acc, q) => acc + Number(q.max_points ?? 1), 0);

  const [optionsRes, keysMetaRes] = await Promise.all([
    adminClient
      .from('question_options')
      .select('id, question_id, sort_order, content_json')
      .in('question_id', selectedIds)
      .order('sort_order', { ascending: true }),
    // Hanya mengambil answer_spec untuk tipe short_answer demi membangun label kotak kosong (accepted dibuang!)
    adminClient
      .from('question_keys')
      .select('question_id, answer_spec')
      .in(
        'question_id',
        selectedQuestions.filter((q) => q.type === 'short_answer').map((q) => q.id),
      ),
  ]);

  const optionsByQuestion = new Map<
    string,
    Array<{ id: string; sort_order: number; content_json: Json }>
  >();
  for (const opt of optionsRes.data ?? []) {
    const list = optionsByQuestion.get(opt.question_id) ?? [];
    list.push(opt);
    optionsByQuestion.set(opt.question_id, list);
  }

  const fieldsByQuestion = new Map<string, SafeShortAnswerField[]>();
  for (const row of keysMetaRes.data ?? []) {
    fieldsByQuestion.set(row.question_id, toSafeFields(row.answer_spec));
  }

  const { data: insertedAttempt, error: attemptInsertErr } = await adminClient
    .from('attempts')
    .insert({
      student_id: studentId,
      activity_id: activity.id,
      unit_id: unit.id,
      level: activity.level,
      status: 'in_progress',
      feedback_mode: 'immediate',
      max_points: autoMaxPoints,
      score_points: 0,
      score_pct: 0,
    })
    .select('id')
    .single();

  if (attemptInsertErr || !insertedAttempt) {
    if (attemptInsertErr?.code === '23505') {
      const { data: concurrentInProgress } = await adminClient
        .from('attempts')
        .select('id')
        .eq('student_id', studentId)
        .eq('activity_id', activityId)
        .eq('status', 'in_progress')
        .maybeSingle();

      if (concurrentInProgress) {
        const hydrated = await hydrateInProgressAttemptWithRetry(adminClient, {
          attemptId: concurrentInProgress.id,
          activityId: activity.id,
          unitId: unit.id,
          unitCode: unit.code,
          unitTitle: unit.title,
          activityTitle: activity.title,
          level: activity.level,
          status: 'in_progress',
          resumed: false,
        });
        if (hydrated.ok) {
          return {
            ok: true,
            data: { ...hydrated.data, resumed: hydrated.data.answeredCount > 0 },
          };
        }
      }
    }
    return { ok: false, error: 'Gagal memulai sesi latihan baru.' };
  }

  const attemptQuestionRows: Database['public']['Tables']['attempt_questions']['Insert'][] = [];
  const safeQuestions: SafeSessionQuestion[] = selectedQuestions.map((q, index) => {
    const rawOpts = optionsByQuestion.get(q.id) ?? [];
    const orderedIds =
      q.type === 'mcq' || q.type === 'mcq_complex'
        ? q.shuffle_options
          ? cryptoShuffle(rawOpts.map((o) => o.id))
          : rawOpts.map((o) => o.id)
        : [];

    attemptQuestionRows.push({
      attempt_id: insertedAttempt.id,
      question_id: q.id,
      position: index + 1,
      option_order: orderedIds.length > 0 ? orderedIds : null,
    });

    return {
      id: q.id,
      position: index + 1,
      type: q.type,
      stem: parseContentDocument(q.stem_json) ?? createEmptyContentDocument(),
      maxPoints: q.type === 'essay' ? 0 : Number(q.max_points ?? 1),
      partialCredit: q.partial_credit,
      options: orderOptionsForQuestion(rawOpts, orderedIds),
      fields: q.type === 'short_answer' ? (fieldsByQuestion.get(q.id) ?? []) : [],
      answered: null,
    };
  });

  const { error: aqErr } = await adminClient.from('attempt_questions').insert(attemptQuestionRows);
  if (aqErr) {
    await adminClient.from('attempts').delete().eq('id', insertedAttempt.id);
    return { ok: false, error: 'Gagal menyusun daftar soal sesi.' };
  }

  // Tandai indikator level sebagai `in_progress` bila belum ada progres sama sekali
  const { data: existingProgress } = await adminClient
    .from('unit_level_progress')
    .select('status')
    .eq('student_id', studentId)
    .eq('unit_id', unit.id)
    .eq('level', activity.level)
    .maybeSingle();

  if (!existingProgress) {
    await adminClient.from('unit_level_progress').upsert(
      {
        student_id: studentId,
        unit_id: unit.id,
        level: activity.level,
        status: 'in_progress',
        best_score_pct: 0,
        last_score_pct: 0,
        attempts_count: 0,
      },
      { onConflict: 'student_id,unit_id,level' },
    );
  }

  return {
    ok: true,
    data: {
      attemptId: insertedAttempt.id,
      activityId: activity.id,
      unitId: unit.id,
      unitCode: unit.code,
      unitTitle: unit.title,
      activityTitle: activity.title,
      level: activity.level,
      status: 'in_progress',
      resumed: false,
      totalQuestions: safeQuestions.length,
      answeredCount: 0,
      currentIndex: 0,
      questions: safeQuestions,
      summary: null,
    },
  };
}

async function hydrateInProgressAttemptWithRetry(
  adminClient: SessionAdminClient,
  meta: Parameters<typeof hydrateSessionState>[1],
): Promise<SessionServiceResult<SafeSessionState>> {
  let lastResult: SessionServiceResult<SafeSessionState> = {
    ok: false,
    error: 'Sesi latihan tidak memiliki soal.',
  };
  for (let attempt = 0; attempt < 6; attempt += 1) {
    lastResult = await hydrateSessionState(adminClient, meta);
    if (lastResult.ok || attempt === 5) {
      return lastResult;
    }
    await new Promise((resolve) => setTimeout(resolve, 60));
  }
  return lastResult;
}

async function hydrateSessionState(
  adminClient: SessionAdminClient,
  meta: {
    attemptId: string;
    activityId: string;
    unitId: string;
    unitCode: string;
    unitTitle: string;
    activityTitle: string;
    level: MasteryLevel;
    status: 'in_progress' | 'finished';
    resumed: boolean;
  },
): Promise<SessionServiceResult<SafeSessionState>> {
  const [aqRes, ansRes] = await Promise.all([
    adminClient
      .from('attempt_questions')
      .select('question_id, position, option_order')
      .eq('attempt_id', meta.attemptId)
      .order('position', { ascending: true }),
    adminClient
      .from('attempt_answers')
      .select('question_id, response, is_correct, points_awarded, error_type, review_status')
      .eq('attempt_id', meta.attemptId),
  ]);

  const attemptQuestions = aqRes.data ?? [];
  if (attemptQuestions.length === 0) {
    return { ok: false, error: 'Sesi latihan tidak memiliki soal.' };
  }

  const questionIds = attemptQuestions.map((aq) => aq.question_id);
  const answerByQuestion = new Map((ansRes.data ?? []).map((a) => [a.question_id, a]));
  const answeredIds = [...answerByQuestion.keys()];

  const [questionsRes, optionsRes, keysForAnsweredOrShortRes] = await Promise.all([
    adminClient
      .from('questions')
      .select('id, type, stem_json, max_points, partial_credit')
      .in('id', questionIds),
    adminClient
      .from('question_options')
      .select('id, question_id, sort_order, content_json')
      .in('question_id', questionIds)
      .order('sort_order', { ascending: true }),
    // Hanya mengambil keys lengkap untuk soal yang SUDAH dijawab, plus answer_spec (tanpa accepted) untuk short_answer belum dijawab
    adminClient
      .from('question_keys')
      .select('question_id, correct_option_ids, answer_spec, option_meta, explanation_json')
      .in('question_id', questionIds),
  ]);

  const questionMap = new Map((questionsRes.data ?? []).map((q) => [q.id, q]));
  const optionsByQuestion = new Map<
    string,
    Array<{ id: string; sort_order: number; content_json: Json }>
  >();
  for (const opt of optionsRes.data ?? []) {
    const list = optionsByQuestion.get(opt.question_id) ?? [];
    list.push(opt);
    optionsByQuestion.set(opt.question_id, list);
  }

  const keysMap = new Map((keysForAnsweredOrShortRes.data ?? []).map((k) => [k.question_id, k]));

  const safeQuestions: SafeSessionQuestion[] = [];
  for (const aq of attemptQuestions) {
    const q = questionMap.get(aq.question_id);
    if (!q) continue;

    const rawOpts = optionsByQuestion.get(q.id) ?? [];
    const orderedIds = parseOptionOrder(aq.option_order);
    const keyRow = keysMap.get(q.id) ?? null;
    const answerRow = answerByQuestion.get(q.id) ?? null;

    // PENTING: Hanya sertakan `answered` (kunci & pembahasan) jika soal ini SUDAH dijawab!
    const answered =
      answerRow && answeredIds.includes(q.id)
        ? buildAnsweredRecord({
            questionType: q.type,
            maxPoints: Number(q.max_points ?? 1),
            partialCredit: q.partial_credit,
            answerRow,
            keyRow,
          })
        : null;

    safeQuestions.push({
      id: q.id,
      position: aq.position,
      type: q.type,
      stem: parseContentDocument(q.stem_json) ?? createEmptyContentDocument(),
      maxPoints: q.type === 'essay' ? 0 : Number(q.max_points ?? 1),
      partialCredit: q.partial_credit,
      options: orderOptionsForQuestion(rawOpts, orderedIds),
      fields: q.type === 'short_answer' ? toSafeFields(keyRow?.answer_spec ?? null) : [],
      answered,
    });
  }

  const firstUnansweredIndex = safeQuestions.findIndex((q) => q.answered === null);
  const currentIndex =
    firstUnansweredIndex === -1 ? Math.max(0, safeQuestions.length - 1) : firstUnansweredIndex;

  return {
    ok: true,
    data: {
      attemptId: meta.attemptId,
      activityId: meta.activityId,
      unitId: meta.unitId,
      unitCode: meta.unitCode,
      unitTitle: meta.unitTitle,
      activityTitle: meta.activityTitle,
      level: meta.level,
      status: meta.status,
      resumed: meta.resumed,
      totalQuestions: safeQuestions.length,
      answeredCount: safeQuestions.filter((q) => q.answered !== null).length,
      currentIndex,
      questions: safeQuestions,
      summary: null,
    },
  };
}

/**
 * Menilai satu soal dalam sesi dan menyimpan jawaban (`FR-GRD-2`, `FR-GRD-4`).
 * Mengunci soal agar tidak bisa dijawab ulang di sesi yang sama.
 */
export async function submitQuestionAnswer(
  adminClient: SessionAdminClient,
  studentId: string,
  input: {
    attemptId: string;
    questionId: string;
    response: StudentResponse;
  },
): Promise<SessionServiceResult<AnswerFeedbackPayload>> {
  const { attemptId, questionId, response } = input;

  // Gabungkan 7 pembacaan independen menjadi 1 round-trip paralel sebelum validasi ketat
  const [attemptRes, studentAttemptsRes, aqRes, existingAnsRes, questionRes, optionsRes, keyRes] =
    await Promise.all([
      adminClient
        .from('attempts')
        .select('id, student_id, status')
        .eq('id', attemptId)
        .maybeSingle(),
      adminClient.from('attempts').select('id').eq('student_id', studentId),
      adminClient
        .from('attempt_questions')
        .select('question_id')
        .eq('attempt_id', attemptId)
        .eq('question_id', questionId)
        .maybeSingle(),
      adminClient
        .from('attempt_answers')
        .select('id')
        .eq('attempt_id', attemptId)
        .eq('question_id', questionId)
        .maybeSingle(),
      adminClient
        .from('questions')
        .select('id, type, max_points, partial_credit')
        .eq('id', questionId)
        .maybeSingle(),
      adminClient.from('question_options').select('id').eq('question_id', questionId),
      adminClient
        .from('question_keys')
        .select('correct_option_ids, answer_spec, option_meta, explanation_json')
        .eq('question_id', questionId)
        .maybeSingle(),
    ]);

  const attempt = attemptRes.data;
  if (!attempt || attempt.student_id !== studentId) {
    return { ok: false, error: 'Sesi latihan tidak ditemukan.' };
  }

  if (attempt.status !== 'in_progress') {
    return { ok: false, error: 'Sesi latihan ini sudah selesai atau dihentikan.' };
  }

  if (!aqRes.data) {
    return { ok: false, error: 'Soal ini tidak termasuk dalam sesi aktif Anda.' };
  }

  if (existingAnsRes.data) {
    return { ok: false, error: 'Soal ini sudah dijawab pada sesi ini.' };
  }

  const question = questionRes.data;
  const options = optionsRes.data;
  const keyRow = keyRes.data;

  if (!question) {
    return { ok: false, error: 'Data soal tidak ditemukan.' };
  }

  if (response.type !== question.type) {
    return { ok: false, error: 'Format jawaban tidak cocok dengan tipe soal.' };
  }

  const validOptionIds = new Set((options ?? []).map((o) => o.id));
  if (response.type === 'mcq' && !validOptionIds.has(response.selectedOptionId)) {
    return { ok: false, error: 'Pilihan jawaban tidak valid untuk soal ini.' };
  }
  if (
    response.type === 'mcq_complex' &&
    response.selectedOptionIds.some((id) => !validOptionIds.has(id))
  ) {
    return { ok: false, error: 'Terdapat pilihan yang tidak valid untuk soal ini.' };
  }

  // Batas laju ringan per siswa (PRD bagian 8)
  const studentAttemptIds = (studentAttemptsRes.data ?? []).map((a) => a.id);
  if (studentAttemptIds.length > 0) {
    const oneMinuteAgo = new Date(Date.now() - 60_000).toISOString();
    const { data: recentAnswers } = await adminClient
      .from('attempt_answers')
      .select('id')
      .in('attempt_id', studentAttemptIds)
      .gte('answered_at', oneMinuteAgo);
    if ((recentAnswers ?? []).length >= MAX_ANSWERS_PER_MINUTE) {
      return {
        ok: false,
        error:
          'Terlalu banyak kiriman jawaban dalam waktu singkat. Tunggu sebentar lalu coba lagi.',
      };
    }
  }

  const answerSpec = parseAnswerSpec(keyRow?.answer_spec ?? null);
  const optionMeta = parseOptionMeta(keyRow?.option_meta ?? null);

  const grade = gradeQuestion({
    type: question.type,
    maxPoints: Number(question.max_points ?? 1),
    partialCredit: question.partial_credit,
    correctOptionIds: keyRow?.correct_option_ids ?? null,
    answerSpec,
    optionMeta,
    response,
  });

  const { error: insertErr } = await adminClient.from('attempt_answers').insert({
    attempt_id: attemptId,
    question_id: questionId,
    response: response as unknown as Json,
    is_correct: grade.isCorrect,
    points_awarded: grade.pointsAwarded,
    error_type: grade.errorType,
    answered_at: new Date().toISOString(),
    review_status: grade.reviewStatus,
  });

  if (insertErr) {
    if (insertErr.code === '23505') {
      return { ok: false, error: 'Soal ini sudah dijawab pada sesi ini.' };
    }
    return { ok: false, error: 'Gagal menyimpan jawaban ke server.' };
  }

  const [{ data: totalAq }, { data: totalAns }] = await Promise.all([
    adminClient.from('attempt_questions').select('question_id').eq('attempt_id', attemptId),
    adminClient.from('attempt_answers').select('id').eq('attempt_id', attemptId),
  ]);

  const allAnswered = (totalAns ?? []).length >= (totalAq ?? []).length;

  return {
    ok: true,
    data: {
      questionId,
      outcome: grade.outcome,
      isCorrect: grade.isCorrect,
      pointsAwarded: grade.pointsAwarded,
      maxPoints: grade.maxPoints,
      reviewStatus: grade.reviewStatus,
      errorType: grade.errorType,
      optionFeedback: grade.optionFeedback,
      correctOptionIds:
        question.type === 'mcq' || question.type === 'mcq_complex'
          ? (keyRow?.correct_option_ids ?? [])
          : [],
      fieldResults: grade.fieldResults,
      explanation: parseContentDocument(keyRow?.explanation_json ?? null),
      allAnswered,
    },
  };
}

/**
 * Menyelesaikan sesi kuis, menghitung skor akhir otomatis (tanpa essay), dan menyusun ringkasan S4 (`FR-GRD-3`).
 */
export async function finishQuizSession(
  adminClient: SessionAdminClient,
  studentId: string,
  input: { attemptId: string },
): Promise<SessionServiceResult<SessionSummaryPayload>> {
  const { attemptId } = input;

  const { data: attempt } = await adminClient
    .from('attempts')
    .select('id, student_id, activity_id, unit_id, level, status')
    .eq('id', attemptId)
    .maybeSingle();

  if (!attempt || attempt.student_id !== studentId) {
    return { ok: false, error: 'Sesi latihan tidak ditemukan.' };
  }

  if (attempt.status === 'abandoned') {
    return { ok: false, error: 'Sesi latihan ini telah dihentikan.' };
  }

  const [
    unitRes,
    activityRes,
    aqRes,
    ansRes,
    unitActivitiesRes,
    runtimeSettings,
    existingLevelProgRes,
  ] = await Promise.all([
    adminClient.from('units').select('code, title').eq('id', attempt.unit_id).maybeSingle(),
    adminClient
      .from('activities')
      .select('id, title, sort_order')
      .eq('id', attempt.activity_id)
      .maybeSingle(),
    adminClient
      .from('attempt_questions')
      .select('question_id, position, option_order')
      .eq('attempt_id', attemptId)
      .order('position', { ascending: true }),
    adminClient
      .from('attempt_answers')
      .select('id, question_id, response, is_correct, points_awarded, review_status')
      .eq('attempt_id', attemptId),
    adminClient
      .from('activities')
      .select('id, title, kind, level, sort_order')
      .eq('unit_id', attempt.unit_id)
      .eq('status', 'published')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    getMasteryRuntimeSettings(adminClient),
    adminClient
      .from('unit_level_progress')
      .select('status, best_score_pct, attempts_count, achieved_at')
      .eq('student_id', studentId)
      .eq('unit_id', attempt.unit_id)
      .eq('level', attempt.level)
      .maybeSingle(),
  ]);

  const attemptQuestions = aqRes.data ?? [];
  const attemptAnswers = ansRes.data ?? [];

  if (attempt.status === 'in_progress' && attemptAnswers.length < attemptQuestions.length) {
    return { ok: false, error: 'Masih ada soal yang belum dijawab pada sesi ini.' };
  }

  const questionIds = attemptQuestions.map((aq) => aq.question_id);
  const [questionsRes, optionsRes, keysRes] = await Promise.all([
    adminClient
      .from('questions')
      .select('id, type, stem_json, max_points, partial_credit')
      .in('id', questionIds),
    adminClient
      .from('question_options')
      .select('id, question_id, sort_order, content_json')
      .in('question_id', questionIds)
      .order('sort_order', { ascending: true }),
    adminClient
      .from('question_keys')
      .select('question_id, correct_option_ids, answer_spec, explanation_json')
      .in('question_id', questionIds),
  ]);

  const questionMap = new Map((questionsRes.data ?? []).map((q) => [q.id, q]));
  const answerMap = new Map(attemptAnswers.map((a) => [a.question_id, a]));
  const keyMap = new Map((keysRes.data ?? []).map((k) => [k.question_id, k]));

  const optionsByQuestion = new Map<
    string,
    Array<{ id: string; sort_order: number; content_json: Json }>
  >();
  for (const opt of optionsRes.data ?? []) {
    const list = optionsByQuestion.get(opt.question_id) ?? [];
    list.push(opt);
    optionsByQuestion.set(opt.question_id, list);
  }

  const summaryItems = attemptQuestions
    .map((aq) => {
      const q = questionMap.get(aq.question_id);
      const ans = answerMap.get(aq.question_id);
      if (!q || !ans) return null;
      return {
        type: q.type,
        maxPoints: Number(q.max_points ?? 1),
        pointsAwarded: Number(ans.points_awarded ?? 0),
        isCorrect: ans.is_correct,
        reviewStatus: ans.review_status,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const computed = computeAttemptSummary(summaryItems);
  const now = new Date();
  const nowIso = now.toISOString();

  const existingLevelProg = existingLevelProgRes.data ?? null;
  let indicatorChange: SessionSummaryPayload['indicatorChange'] = {
    level: attempt.level,
    previousStatus: existingLevelProg?.status ?? 'not_started',
    currentStatus: existingLevelProg?.status ?? 'in_progress',
    bestScorePct: Number(existingLevelProg?.best_score_pct ?? computed.scorePct),
    threshold: runtimeSettings.masteryThreshold,
    newlyAchieved: false,
    unlockedNextLevel: null,
  };
  let xpEarned = 0;
  let xpBreakdown: SessionSummaryPayload['xpBreakdown'] = {
    correctAnswersCount: 0,
    correctAnswersXp: 0,
    sessionCompletedXp: 0,
    levelAchievedXp: 0,
  };
  let completedRecommendationsCount = 0;

  if (attempt.status === 'in_progress') {
    const { data: transitioned, error: finishErr } = await adminClient
      .from('attempts')
      .update({
        status: 'finished',
        finished_at: nowIso,
        score_points: computed.scorePoints,
        max_points: computed.maxPoints,
        score_pct: computed.scorePct,
      })
      .eq('id', attemptId)
      .eq('student_id', studentId)
      .eq('status', 'in_progress')
      .select('id');

    if (finishErr) {
      return { ok: false, error: 'Gagal menyimpan hasil akhir sesi.' };
    }

    if ((transitioned ?? []).length > 0) {
      const nextProgress = computeNextLevelProgress({
        existing: existingLevelProg,
        scorePct: computed.scorePct,
        threshold: runtimeSettings.masteryThreshold,
        nowIso,
      });

      await adminClient.from('unit_level_progress').upsert(
        {
          student_id: studentId,
          unit_id: attempt.unit_id,
          level: attempt.level,
          best_score_pct: nextProgress.bestScorePct,
          last_score_pct: nextProgress.lastScorePct,
          attempts_count: nextProgress.attemptsCount,
          status: nextProgress.status,
          achieved_at: nextProgress.achievedAt,
        },
        { onConflict: 'student_id,unit_id,level' },
      );

      const xpInputs: XpAwardInput[] = [];
      for (const ans of attemptAnswers) {
        if (ans.is_correct === true) {
          xpInputs.push({
            kind: 'correct_answer',
            amount: runtimeSettings.xpRewards.correct_answer,
            refType: 'attempt_answer',
            refId: ans.id,
          });
        }
      }
      xpInputs.push({
        kind: 'session_completed',
        amount: runtimeSettings.xpRewards.session_completed,
        refType: 'attempt',
        refId: attemptId,
      });
      if (nextProgress.newlyAchieved) {
        xpInputs.push({
          kind: 'level_achieved',
          amount: runtimeSettings.xpRewards.level_achieved,
          refType: 'unit_level',
          refId: `${attempt.unit_id}:${attempt.level}`,
        });
      }

      const [xpSummary, , completedRecIds] = await Promise.all([
        awardXpEventsIdempotent(adminClient, studentId, xpInputs),
        recordStudyDayActivity(adminClient, studentId, runtimeSettings.timezone, now),
        nextProgress.status === 'achieved'
          ? completeMatchingRecommendations(adminClient, {
              studentId,
              unitId: attempt.unit_id,
              achievedLevel: attempt.level,
              nowIso,
            })
          : Promise.resolve([] as string[]),
      ]);

      completedRecommendationsCount = completedRecIds.length;
      xpEarned = xpSummary.totalAwarded;
      xpBreakdown = {
        correctAnswersCount: xpSummary.awardedByKind.correct_answer.count,
        correctAnswersXp: xpSummary.awardedByKind.correct_answer.amount,
        sessionCompletedXp: xpSummary.awardedByKind.session_completed.amount,
        levelAchievedXp: xpSummary.awardedByKind.level_achieved.amount,
      };

      let unlockedNextLevel: MasteryLevel | null = null;
      if (nextProgress.newlyAchieved) {
        const candidateNext = getNextMasteryLevel(attempt.level);
        if (candidateNext) {
          const { data: existingUnlock } = await adminClient
            .from('level_unlocks')
            .select('id')
            .eq('student_id', studentId)
            .eq('unit_id', attempt.unit_id)
            .eq('level', candidateNext)
            .maybeSingle();
          if (!existingUnlock) {
            unlockedNextLevel = candidateNext;
          }
        }
      }

      indicatorChange = {
        level: attempt.level,
        previousStatus: nextProgress.previousStatus,
        currentStatus: nextProgress.status,
        bestScorePct: nextProgress.bestScorePct,
        threshold: runtimeSettings.masteryThreshold,
        newlyAchieved: nextProgress.newlyAchieved,
        unlockedNextLevel,
      };
    }
  } else {
    // Sesi sudah `finished`: baca ulang event XP terkait sesi ini secara aman tanpa menulis ulang
    const refIds = [attemptId, ...attemptAnswers.map((a) => a.id)];
    const { data: recordedXp } = await adminClient
      .from('xp_events')
      .select('kind, amount, ref_id')
      .eq('student_id', studentId)
      .in('ref_id', refIds);

    for (const evt of recordedXp ?? []) {
      xpEarned += Number(evt.amount ?? 0);
      if (evt.kind === 'correct_answer') {
        xpBreakdown.correctAnswersCount += 1;
        xpBreakdown.correctAnswersXp += Number(evt.amount ?? 0);
      } else if (evt.kind === 'session_completed') {
        xpBreakdown.sessionCompletedXp += Number(evt.amount ?? 0);
      }
    }
  }

  const questionsToReview: ReviewQuestionItem[] = [];
  for (const aq of attemptQuestions) {
    const q = questionMap.get(aq.question_id);
    const ans = answerMap.get(aq.question_id);
    if (!q || !ans || q.type === 'essay') continue;

    const outcome: GradeOutcome =
      ans.is_correct === true
        ? 'correct'
        : Number(ans.points_awarded) > 0
          ? 'partial'
          : 'incorrect';
    if (outcome === 'correct') continue;

    const key = keyMap.get(q.id);
    const resp = parseStoredResponse(ans.response, q.type);
    const opts = optionsByQuestion.get(q.id) ?? [];
    const optionNodesById = new Map(
      opts.map((o) => [o.id, parseQuestionOptionContent(o.content_json)]),
    );
    const reviewDisplay = buildReviewAnswerDisplay({
      questionType: q.type,
      optionNodesById,
      correctOptionIds: key?.correct_option_ids ?? [],
      answerSpec: q.type === 'short_answer' ? parseAnswerSpec(key?.answer_spec ?? null) : null,
      response: resp,
    });

    questionsToReview.push({
      questionId: q.id,
      position: aq.position,
      type: q.type,
      stem: parseContentDocument(q.stem_json) ?? createEmptyContentDocument(),
      outcome,
      yourAnswerText: reviewDisplay.yourAnswerText,
      correctAnswerText: reviewDisplay.correctAnswerText,
      yourAnswerNodes: reviewDisplay.yourAnswerNodes,
      correctAnswerNodes: reviewDisplay.correctAnswerNodes,
      explanation: parseContentDocument(key?.explanation_json ?? null),
    });
  }

  const unitActList = unitActivitiesRes.data ?? [];
  const currentIdx = unitActList.findIndex((a) => a.id === attempt.activity_id);
  const nextRaw = currentIdx >= 0 ? (unitActList[currentIdx + 1] ?? null) : null;

  let nextActivity: SessionSummaryPayload['nextActivity'] = nextRaw
    ? { id: nextRaw.id, title: nextRaw.title, kind: nextRaw.kind }
    : null;
  if (nextRaw && nextRaw.kind === 'QUIZ' && nextRaw.level) {
    const nextAccess = await checkLevelAccessForStudent(
      adminClient,
      studentId,
      attempt.unit_id,
      nextRaw.level,
    );
    if (!nextAccess.unlocked) {
      nextActivity = null;
    }
  }

  return {
    ok: true,
    data: {
      attemptId,
      unitCode: unitRes.data?.code ?? '',
      unitTitle: unitRes.data?.title ?? '',
      activityTitle: activityRes.data?.title ?? '',
      level: attempt.level,
      scorePoints: computed.scorePoints,
      maxPoints: computed.maxPoints,
      scorePct: computed.scorePct,
      autoTotal: computed.autoTotal,
      correctCount: computed.correctCount,
      partialCount: computed.partialCount,
      incorrectCount: computed.incorrectCount,
      pendingEssayCount: computed.pendingEssayCount,
      questionsToReview,
      nextActivity,
      xpEarned,
      xpBreakdown,
      indicatorChange,
      completedRecommendationsCount,
    },
  };
}
