import 'server-only';
import { randomInt } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  createEmptyContentDocument,
  inlineNodesToPlainText,
  parseContentDocument,
  parseQuestionOptionContent,
} from '@/lib/content/schema';
import { isAutomaticQuestionType } from '@/lib/content/status';
import {
  answerSpecSchema,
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
import {
  computeRemediationQueue,
  type RemediationHistoryEvent,
  type RemediationQuestionMeta,
  type RemediationQueueSummary,
  type RemediationUnitBucket,
} from '@/lib/remediation/queue';
import {
  awardXpEventsIdempotent,
  getMasteryRuntimeSettings,
  recordStudyDayActivity,
  type XpAwardInput,
} from '@/lib/server/progress-service';
import type {
  AnswerFeedbackPayload,
  AnsweredQuestionRecord,
  MasteryLevel,
  ReviewQuestionItem,
  SafeQuestionOption,
  SafeSessionQuestion,
  SafeShortAnswerField,
} from '@/lib/server/session-service';
import type { Database, Json } from '@/lib/supabase/database.types';

export type RemediationAdminClient = SupabaseClient<Database>;

export interface StoredRemediationQuestionItem {
  question_id: string;
  position: number;
  option_order: string[];
}

export interface StudentRemediationBadge {
  unresolvedCount: number;
  resolvedCount: number;
  hasActiveSession: boolean;
  topUnitCode: string | null;
  topUnitTitle: string | null;
}

export interface RemediationActiveSessionSummary {
  sessionId: string;
  unitId: string | null;
  unitCode: string | null;
  unitTitle: string | null;
  totalQuestions: number;
  answeredCount: number;
}

export interface RemediationOverviewData {
  totalUnresolved: number;
  totalResolved: number;
  unitBuckets: RemediationUnitBucket[];
  activeSession: RemediationActiveSessionSummary | null;
}

export interface SafeRemediationQuestion extends SafeSessionQuestion {
  unitCode: string;
  unitTitle: string;
  level: MasteryLevel;
}

export interface RemediationSummaryPayload {
  sessionId: string;
  unitCode: string | null;
  unitTitle: string | null;
  totalQuestions: number;
  resolvedCount: number;
  stillWrongCount: number;
  scorePct: number;
  xpEarned: number;
  xpAwardedQuestionsCount: number;
  remainingUnresolvedCount: number;
  questionsToReview: ReviewQuestionItem[];
}

export interface SafeRemediationSessionState {
  sessionId: string;
  unitId: string | null;
  unitCode: string | null;
  unitTitle: string | null;
  status: 'in_progress' | 'finished';
  resumed: boolean;
  totalQuestions: number;
  answeredCount: number;
  currentIndex: number;
  questions: SafeRemediationQuestion[];
  summary: RemediationSummaryPayload | null;
}

export type RemediationServiceResult<T> = { ok: true; data: T } | { ok: false; error: string };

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
  return Math.min(25, Math.max(1, Math.round(num)));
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

function parseStoredQuestionItems(raw: Json): StoredRemediationQuestionItem[] {
  if (!Array.isArray(raw)) return [];
  const items: StoredRemediationQuestionItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const rec = entry as Record<string, unknown>;
    if (typeof rec.question_id !== 'string') continue;
    const position =
      typeof rec.position === 'number' && Number.isFinite(rec.position)
        ? Math.max(1, Math.round(rec.position))
        : items.length + 1;
    const optionOrder = Array.isArray(rec.option_order)
      ? rec.option_order.filter((id): id is string => typeof id === 'string')
      : [];
    items.push({
      question_id: rec.question_id,
      position,
      option_order: optionOrder,
    });
  }
  return items.sort((a, b) => a.position - b.position);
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
    is_correct: boolean;
    points_awarded: number;
    error_type: ErrorType | null;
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

  const outcome: GradeOutcome = answerRow.is_correct
    ? 'correct'
    : Number(answerRow.points_awarded) > 0
      ? 'partial'
      : 'incorrect';

  let optionFeedback: string | null = null;
  if (questionType === 'mcq' && response.type === 'mcq' && !answerRow.is_correct) {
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
    maxPoints,
    reviewStatus: 'na',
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

async function loadStudentRemediationContext(
  adminClient: RemediationAdminClient,
  studentId: string,
): Promise<{
  queue: RemediationQueueSummary;
  unitById: Map<string, { id: string; code: string; title: string; grade: 10 | 11 | 12 }>;
  unitByCode: Map<string, { id: string; code: string; title: string; grade: 10 | 11 | 12 }>;
  shuffleMap: Map<string, boolean>;
  activeSessionRow: {
    id: string;
    unit_id: string | null;
    question_items: Json;
    total_questions: number;
  } | null;
}> {
  const [unitsRes, activitiesRes, questionsRes, attemptsRes, remAnswersRes, activeSessionRes] =
    await Promise.all([
      adminClient.from('units').select('id, code, grade, title').eq('status', 'published'),
      adminClient
        .from('activities')
        .select('id, unit_id')
        .eq('status', 'published')
        .eq('kind', 'QUIZ'),
      adminClient
        .from('questions')
        .select('id, unit_id, activity_id, level, type, shuffle_options')
        .eq('status', 'published')
        .neq('type', 'essay'),
      adminClient.from('attempts').select('id').eq('student_id', studentId),
      adminClient
        .from('remediation_answers')
        .select('question_id, is_correct, answered_at')
        .eq('student_id', studentId),
      adminClient
        .from('remediation_sessions')
        .select('id, unit_id, question_items, total_questions')
        .eq('student_id', studentId)
        .eq('status', 'in_progress')
        .order('started_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

  const unitById = new Map<
    string,
    { id: string; code: string; title: string; grade: 10 | 11 | 12 }
  >();
  const unitByCode = new Map<
    string,
    { id: string; code: string; title: string; grade: 10 | 11 | 12 }
  >();
  for (const u of unitsRes.data ?? []) {
    const grade = (u.grade === 11 || u.grade === 12 ? u.grade : 10) as 10 | 11 | 12;
    const item = { id: u.id, code: u.code, title: u.title, grade };
    unitById.set(u.id, item);
    unitByCode.set(u.code.toUpperCase(), item);
  }

  const publishedActivityIds = new Set((activitiesRes.data ?? []).map((a) => a.id));
  const questionMeta: RemediationQuestionMeta[] = [];
  const shuffleMap = new Map<string, boolean>();

  for (const q of questionsRes.data ?? []) {
    if (!publishedActivityIds.has(q.activity_id)) continue;
    const unit = unitById.get(q.unit_id);
    if (!unit) continue;
    if (!isAutomaticQuestionType(q.type)) continue;

    shuffleMap.set(q.id, Boolean(q.shuffle_options));
    questionMeta.push({
      questionId: q.id,
      unitId: unit.id,
      unitCode: unit.code,
      unitTitle: unit.title,
      grade: unit.grade,
      level: q.level,
      type: q.type,
    });
  }

  const attemptIds = (attemptsRes.data ?? []).map((a) => a.id);
  const events: RemediationHistoryEvent[] = [];

  if (attemptIds.length > 0) {
    const { data: attemptAnswers } = await adminClient
      .from('attempt_answers')
      .select('question_id, is_correct, answered_at')
      .in('attempt_id', attemptIds);

    for (const ans of attemptAnswers ?? []) {
      if (typeof ans.is_correct !== 'boolean') continue;
      events.push({
        questionId: ans.question_id,
        isCorrect: ans.is_correct,
        answeredAt: ans.answered_at,
        source: 'attempt',
      });
    }
  }

  for (const rem of remAnswersRes.data ?? []) {
    events.push({
      questionId: rem.question_id,
      isCorrect: rem.is_correct,
      answeredAt: rem.answered_at,
      source: 'remediation',
    });
  }

  const queue = computeRemediationQueue(questionMeta, events);

  return {
    queue,
    unitById,
    unitByCode,
    shuffleMap,
    activeSessionRow: activeSessionRes.data ?? null,
  };
}

/**
 * Mengambil lencana ringkas antrean soal keliru untuk beranda `/belajar` dan `/kemajuan`.
 */
export async function getStudentRemediationBadge(
  adminClient: RemediationAdminClient,
  studentId: string,
): Promise<StudentRemediationBadge> {
  const ctx = await loadStudentRemediationContext(adminClient, studentId);
  const topBucket = ctx.queue.unitBuckets.find((b) => b.unresolvedCount > 0) ?? null;

  return {
    unresolvedCount: ctx.queue.totalUnresolved,
    resolvedCount: ctx.queue.totalResolved,
    hasActiveSession: Boolean(ctx.activeSessionRow),
    topUnitCode: topBucket?.unitCode ?? null,
    topUnitTitle: topBucket?.unitTitle ?? null,
  };
}

/**
 * Mengambil data lobi lengkap `/belajar/remedial` (antrean per bab, status tuntas, dan sesi aktif).
 */
export async function getStudentRemediationOverview(
  adminClient: RemediationAdminClient,
  studentId: string,
): Promise<RemediationOverviewData> {
  const ctx = await loadStudentRemediationContext(adminClient, studentId);

  let activeSession: RemediationActiveSessionSummary | null = null;
  if (ctx.activeSessionRow) {
    const { data: answeredRows } = await adminClient
      .from('remediation_answers')
      .select('id')
      .eq('session_id', ctx.activeSessionRow.id);
    const items = parseStoredQuestionItems(ctx.activeSessionRow.question_items);
    const unit = ctx.activeSessionRow.unit_id
      ? (ctx.unitById.get(ctx.activeSessionRow.unit_id) ?? null)
      : null;

    activeSession = {
      sessionId: ctx.activeSessionRow.id,
      unitId: ctx.activeSessionRow.unit_id,
      unitCode: unit?.code ?? null,
      unitTitle: unit?.title ?? null,
      totalQuestions: items.length || ctx.activeSessionRow.total_questions,
      answeredCount: (answeredRows ?? []).length,
    };
  }

  return {
    totalUnresolved: ctx.queue.totalUnresolved,
    totalResolved: ctx.queue.totalResolved,
    unitBuckets: ctx.queue.unitBuckets,
    activeSession,
  };
}

async function hydrateRemediationSessionState(
  adminClient: RemediationAdminClient,
  studentId: string,
  params: {
    sessionId: string;
    unitId: string | null;
    unitCode: string | null;
    unitTitle: string | null;
    status: 'in_progress' | 'finished';
    resumed: boolean;
    storedItems: StoredRemediationQuestionItem[];
  },
): Promise<RemediationServiceResult<SafeRemediationSessionState>> {
  const { sessionId, unitId, unitCode, unitTitle, status, resumed, storedItems } = params;
  const questionIds = storedItems.map((item) => item.question_id);

  if (questionIds.length === 0) {
    return { ok: false, error: 'Daftar soal sesi remedial kosong.' };
  }

  const [questionsRes, optionsRes, answersRes, unitsRes] = await Promise.all([
    adminClient
      .from('questions')
      .select('id, unit_id, level, type, stem_json, max_points, partial_credit')
      .in('id', questionIds),
    adminClient
      .from('question_options')
      .select('id, question_id, sort_order, content_json')
      .in('question_id', questionIds)
      .order('sort_order', { ascending: true }),
    adminClient
      .from('remediation_answers')
      .select('question_id, response, is_correct, points_awarded, error_type')
      .eq('session_id', sessionId)
      .eq('student_id', studentId),
    adminClient.from('units').select('id, code, title'),
  ]);

  const unitMap = new Map(
    (unitsRes.data ?? []).map((u) => [u.id, { code: u.code, title: u.title }]),
  );
  const questionMap = new Map((questionsRes.data ?? []).map((q) => [q.id, q]));
  const answerMap = new Map((answersRes.data ?? []).map((a) => [a.question_id, a]));

  const optionsByQuestion = new Map<
    string,
    Array<{ id: string; sort_order: number; content_json: Json }>
  >();
  for (const opt of optionsRes.data ?? []) {
    const list = optionsByQuestion.get(opt.question_id) ?? [];
    list.push(opt);
    optionsByQuestion.set(opt.question_id, list);
  }

  const shortIds = (questionsRes.data ?? [])
    .filter((q) => q.type === 'short_answer')
    .map((q) => q.id);
  const answeredIds = Array.from(answerMap.keys());
  const keysNeededIds = Array.from(new Set([...shortIds, ...answeredIds]));

  const keyMap = new Map<
    string,
    {
      question_id: string;
      correct_option_ids: string[] | null;
      answer_spec: Json | null;
      option_meta: Json | null;
      explanation_json: Json | null;
    }
  >();

  if (keysNeededIds.length > 0) {
    const { data: keyRows } = await adminClient
      .from('question_keys')
      .select('question_id, correct_option_ids, answer_spec, option_meta, explanation_json')
      .in('question_id', keysNeededIds);
    for (const k of keyRows ?? []) {
      keyMap.set(k.question_id, k);
    }
  }

  const safeQuestions: SafeRemediationQuestion[] = storedItems
    .map((item) => {
      const q = questionMap.get(item.question_id);
      if (!q) return null;
      const uMeta = unitMap.get(q.unit_id) ?? { code: 'BAB', title: '' };
      const keyRow = keyMap.get(q.id) ?? null;
      const answerRow = answerMap.get(q.id) ?? null;

      return {
        id: q.id,
        position: item.position,
        type: q.type,
        stem: parseContentDocument(q.stem_json) ?? createEmptyContentDocument(),
        maxPoints: Number(q.max_points ?? 1),
        partialCredit: q.partial_credit,
        options:
          q.type === 'mcq' || q.type === 'mcq_complex'
            ? orderOptionsForQuestion(optionsByQuestion.get(q.id) ?? [], item.option_order)
            : [],
        fields: q.type === 'short_answer' ? toSafeFields(keyRow?.answer_spec ?? null) : [],
        answered: answerRow
          ? buildAnsweredRecord({
              questionType: q.type,
              maxPoints: Number(q.max_points ?? 1),
              partialCredit: q.partial_credit,
              answerRow,
              // Kunci/pembahasan hanya dimuat bila jawaban sudah disimpan
              keyRow,
            })
          : null,
        unitCode: uMeta.code,
        unitTitle: uMeta.title,
        level: q.level,
      };
    })
    .filter((item): item is SafeRemediationQuestion => item !== null);

  if (safeQuestions.length === 0) {
    return { ok: false, error: 'Soal pada sesi remedial ini sudah tidak tersedia.' };
  }

  const firstUnansweredIdx = safeQuestions.findIndex((q) => q.answered === null);
  const currentIndex = firstUnansweredIdx === -1 ? safeQuestions.length - 1 : firstUnansweredIdx;

  let summary: RemediationSummaryPayload | null = null;
  if (status === 'finished') {
    const fin = await finishRemediationSession(adminClient, studentId, { sessionId });
    if (fin.ok) summary = fin.data;
  }

  return {
    ok: true,
    data: {
      sessionId,
      unitId,
      unitCode,
      unitTitle,
      status,
      resumed,
      totalQuestions: safeQuestions.length,
      answeredCount: safeQuestions.filter((q) => q.answered !== null).length,
      currentIndex,
      questions: safeQuestions,
      summary,
    },
  };
}

/**
 * Memulai atau melanjutkan sesi latihan remedial soal yang pernah salah.
 * Menjamin nol kebocoran kunci jawaban/pembahasan sebelum soal dijawab.
 */
export async function startOrResumeRemediationSession(
  adminClient: RemediationAdminClient,
  studentId: string,
  input: { unitCode?: string | null; forceNew?: boolean } = {},
): Promise<RemediationServiceResult<SafeRemediationSessionState>> {
  const { unitCode, forceNew = false } = input;
  const requestedCode = unitCode?.trim().toUpperCase() || null;

  const ctx = await loadStudentRemediationContext(adminClient, studentId);
  let targetUnit: { id: string; code: string; title: string } | null = null;
  if (requestedCode) {
    const matched = ctx.unitByCode.get(requestedCode);
    if (!matched) {
      return { ok: false, error: 'Bab yang dipilih belum diterbitkan atau tidak ditemukan.' };
    }
    targetUnit = { id: matched.id, code: matched.code, title: matched.title };
  }

  const existing = ctx.activeSessionRow;
  if (existing) {
    const matchesFilter = requestedCode === null || existing.unit_id === (targetUnit?.id ?? null);
    if (!forceNew && matchesFilter) {
      const unitMeta = existing.unit_id ? (ctx.unitById.get(existing.unit_id) ?? null) : null;
      return hydrateRemediationSessionState(adminClient, studentId, {
        sessionId: existing.id,
        unitId: existing.unit_id,
        unitCode: unitMeta?.code ?? null,
        unitTitle: unitMeta?.title ?? null,
        status: 'in_progress',
        resumed: true,
        storedItems: parseStoredQuestionItems(existing.question_items),
      });
    }

    const { error: abandonErr } = await adminClient
      .from('remediation_sessions')
      .update({ status: 'abandoned' })
      .eq('id', existing.id)
      .eq('student_id', studentId);

    if (abandonErr) {
      return { ok: false, error: 'Gagal menutup sesi remedial sebelumnya.' };
    }
  }

  const settingRes = await adminClient
    .from('app_settings')
    .select('value')
    .eq('key', 'session_size')
    .maybeSingle();

  const sessionSize = parseSessionSize(settingRes.data?.value);
  const filteredPool = targetUnit
    ? ctx.queue.unresolved.filter((item) => item.unitId === targetUnit.id)
    : ctx.queue.unresolved;

  if (filteredPool.length === 0) {
    return {
      ok: false,
      error: targetUnit
        ? `Tidak ada soal keliru yang perlu diulang pada bab ${targetUnit.code}.`
        : 'Hebat! Tidak ada soal keliru yang menunggu latihan remedial.',
    };
  }

  const selectedEntries = filteredPool.slice(0, sessionSize);
  const selectedIds = selectedEntries.map((item) => item.questionId);

  const { data: optRows } = await adminClient
    .from('question_options')
    .select('id, question_id, sort_order')
    .in('question_id', selectedIds)
    .order('sort_order', { ascending: true });

  const optIdsByQuestion = new Map<string, string[]>();
  for (const row of optRows ?? []) {
    const list = optIdsByQuestion.get(row.question_id) ?? [];
    list.push(row.id);
    optIdsByQuestion.set(row.question_id, list);
  }

  const storedItems: StoredRemediationQuestionItem[] = selectedEntries.map((entry, idx) => {
    const rawIds = optIdsByQuestion.get(entry.questionId) ?? [];
    const shouldShuffle = ctx.shuffleMap.get(entry.questionId) ?? false;
    const optionOrder = shouldShuffle ? cryptoShuffle(rawIds) : rawIds;
    return {
      question_id: entry.questionId,
      position: idx + 1,
      option_order: optionOrder,
    };
  });

  const { data: insertedSession, error: insertErr } = await adminClient
    .from('remediation_sessions')
    .insert({
      student_id: studentId,
      unit_id: targetUnit?.id ?? null,
      status: 'in_progress',
      question_items: storedItems as unknown as Json,
      total_questions: storedItems.length,
      resolved_count: 0,
    })
    .select('id, unit_id, question_items')
    .single();

  if (insertErr || !insertedSession) {
    if (insertErr?.code === '23505') {
      const { data: raceExisting } = await adminClient
        .from('remediation_sessions')
        .select('id, unit_id, question_items')
        .eq('student_id', studentId)
        .eq('status', 'in_progress')
        .maybeSingle();

      if (raceExisting) {
        const uMeta = raceExisting.unit_id
          ? (ctx.unitById.get(raceExisting.unit_id) ?? null)
          : null;
        return hydrateRemediationSessionState(adminClient, studentId, {
          sessionId: raceExisting.id,
          unitId: raceExisting.unit_id,
          unitCode: uMeta?.code ?? null,
          unitTitle: uMeta?.title ?? null,
          status: 'in_progress',
          resumed: true,
          storedItems: parseStoredQuestionItems(raceExisting.question_items),
        });
      }
    }
    return { ok: false, error: 'Gagal membuat sesi latihan remedial.' };
  }

  return hydrateRemediationSessionState(adminClient, studentId, {
    sessionId: insertedSession.id,
    unitId: targetUnit?.id ?? null,
    unitCode: targetUnit?.code ?? null,
    unitTitle: targetUnit?.title ?? null,
    status: 'in_progress',
    resumed: false,
    storedItems,
  });
}

/**
 * Menilai satu jawaban siswa pada sesi remedial dan menyimpannya ke `remediation_answers`.
 */
export async function submitRemediationAnswer(
  adminClient: RemediationAdminClient,
  studentId: string,
  input: {
    sessionId: string;
    questionId: string;
    response: StudentResponse;
  },
): Promise<RemediationServiceResult<AnswerFeedbackPayload>> {
  const { sessionId, questionId, response } = input;

  const { data: session } = await adminClient
    .from('remediation_sessions')
    .select('id, student_id, status, question_items')
    .eq('id', sessionId)
    .maybeSingle();

  if (!session || session.student_id !== studentId) {
    return { ok: false, error: 'Sesi latihan remedial tidak ditemukan.' };
  }

  if (session.status !== 'in_progress') {
    return { ok: false, error: 'Sesi latihan remedial ini sudah selesai atau dihentikan.' };
  }

  const storedItems = parseStoredQuestionItems(session.question_items);
  if (!storedItems.some((item) => item.question_id === questionId)) {
    return { ok: false, error: 'Soal ini tidak termasuk dalam sesi remedial aktif Anda.' };
  }

  // Batas laju ringan per siswa
  const oneMinuteAgo = new Date(Date.now() - 60_000).toISOString();
  const { data: recentAnswers } = await adminClient
    .from('remediation_answers')
    .select('id')
    .eq('student_id', studentId)
    .gte('answered_at', oneMinuteAgo);

  if ((recentAnswers ?? []).length >= MAX_ANSWERS_PER_MINUTE) {
    return {
      ok: false,
      error: 'Terlalu banyak kiriman jawaban dalam waktu singkat. Tunggu sebentar lalu coba lagi.',
    };
  }

  const { data: existingAnswer } = await adminClient
    .from('remediation_answers')
    .select('id')
    .eq('session_id', sessionId)
    .eq('question_id', questionId)
    .maybeSingle();

  if (existingAnswer) {
    return { ok: false, error: 'Soal ini sudah dijawab pada sesi remedial ini.' };
  }

  const [{ data: question }, { data: options }, { data: keyRow }] = await Promise.all([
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

  if (!question || question.type === 'essay') {
    return { ok: false, error: 'Data soal otomatis tidak ditemukan.' };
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

  const isCorrectBool = grade.isCorrect === true;

  const { error: insertErr } = await adminClient.from('remediation_answers').insert({
    session_id: sessionId,
    student_id: studentId,
    question_id: questionId,
    response: response as unknown as Json,
    is_correct: isCorrectBool,
    points_awarded: grade.pointsAwarded,
    error_type: grade.errorType,
    answered_at: new Date().toISOString(),
  });

  if (insertErr) {
    if (insertErr.code === '23505') {
      return { ok: false, error: 'Soal ini sudah dijawab pada sesi remedial ini.' };
    }
    return { ok: false, error: 'Gagal menyimpan jawaban latihan remedial.' };
  }

  const { data: sessionAnswers } = await adminClient
    .from('remediation_answers')
    .select('id')
    .eq('session_id', sessionId);

  const allAnswered = (sessionAnswers ?? []).length >= storedItems.length;

  return {
    ok: true,
    data: {
      questionId,
      outcome: grade.outcome,
      isCorrect: isCorrectBool,
      pointsAwarded: grade.pointsAwarded,
      maxPoints: grade.maxPoints,
      reviewStatus: 'na',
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
 * Menyelesaikan sesi remedial, mencatat hari belajar, memberi XP anti-farming (1x per soal teratasi),
 * dan TIDAK mengubah skor `attempts` maupun `unit_level_progress`.
 */
export async function finishRemediationSession(
  adminClient: RemediationAdminClient,
  studentId: string,
  input: { sessionId: string },
): Promise<RemediationServiceResult<RemediationSummaryPayload>> {
  const { sessionId } = input;

  const { data: session } = await adminClient
    .from('remediation_sessions')
    .select('id, student_id, unit_id, status, question_items, total_questions, resolved_count')
    .eq('id', sessionId)
    .maybeSingle();

  if (!session || session.student_id !== studentId) {
    return { ok: false, error: 'Sesi latihan remedial tidak ditemukan.' };
  }

  if (session.status === 'abandoned') {
    return { ok: false, error: 'Sesi latihan remedial ini sudah dihentikan.' };
  }

  const storedItems = parseStoredQuestionItems(session.question_items);
  const questionIds = storedItems.map((item) => item.question_id);

  const [answersRes, questionsRes, optionsRes, keysRes, unitRes, runtimeSettings] =
    await Promise.all([
      adminClient
        .from('remediation_answers')
        .select('id, question_id, response, is_correct, points_awarded')
        .eq('session_id', sessionId)
        .eq('student_id', studentId),
      adminClient.from('questions').select('id, type, stem_json, max_points').in('id', questionIds),
      adminClient
        .from('question_options')
        .select('id, question_id, sort_order, content_json')
        .in('question_id', questionIds)
        .order('sort_order', { ascending: true }),
      adminClient
        .from('question_keys')
        .select('question_id, correct_option_ids, answer_spec, explanation_json')
        .in('question_id', questionIds),
      session.unit_id
        ? adminClient
            .from('units')
            .select('id, code, title')
            .eq('id', session.unit_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      getMasteryRuntimeSettings(adminClient),
    ]);

  const answers = answersRes.data ?? [];
  if (session.status === 'in_progress' && answers.length < storedItems.length) {
    return { ok: false, error: 'Masih ada soal yang belum dijawab pada sesi remedial ini.' };
  }

  const resolvedCount = answers.filter((a) => a.is_correct).length;
  const totalQuestions = storedItems.length;
  const stillWrongCount = Math.max(0, totalQuestions - resolvedCount);
  const scorePct =
    totalQuestions > 0 ? Math.round((resolvedCount / totalQuestions) * 10000) / 100 : 0;

  let xpEarned = 0;
  let xpAwardedQuestionsCount = 0;

  if (session.status === 'in_progress') {
    const now = new Date();
    const nowIso = now.toISOString();

    const { data: transitioned, error: updateErr } = await adminClient
      .from('remediation_sessions')
      .update({
        status: 'finished',
        finished_at: nowIso,
        resolved_count: resolvedCount,
      })
      .eq('id', sessionId)
      .eq('student_id', studentId)
      .eq('status', 'in_progress')
      .select('id');

    if (updateErr) {
      return { ok: false, error: 'Gagal menyimpan ringkasan sesi remedial.' };
    }

    if ((transitioned ?? []).length > 0) {
      const perQuestionXp = Math.max(1, Math.round(runtimeSettings.xpRewards.correct_answer / 2));
      const xpInputs: XpAwardInput[] = answers
        .filter((ans) => ans.is_correct)
        .map((ans) => ({
          kind: 'correct_answer',
          amount: perQuestionXp,
          // ref_id unik per (student, kind, question) agar tetap idempoten & anti-farming
          refType: 'remediation_resolved',
          refId: `remediation:${ans.question_id}`,
        }));

      const [xpSummary] = await Promise.all([
        awardXpEventsIdempotent(adminClient, studentId, xpInputs),
        recordStudyDayActivity(adminClient, studentId, runtimeSettings.timezone, now),
      ]);

      xpEarned = xpSummary.totalAwarded;
      xpAwardedQuestionsCount = xpSummary.awardedByKind.correct_answer.count;
    }
  } else {
    // Sesi sudah `finished`: hitung XP yang pernah tercatat untuk soal dalam sesi ini secara aman
    const remRefIds = answers
      .filter((a) => a.is_correct)
      .map((a) => `remediation:${a.question_id}`);
    if (remRefIds.length > 0) {
      const { data: recordedXp } = await adminClient
        .from('xp_events')
        .select('amount')
        .eq('student_id', studentId)
        .eq('ref_type', 'remediation_resolved')
        .in('ref_id', remRefIds);

      for (const evt of recordedXp ?? []) {
        xpEarned += Number(evt.amount ?? 0);
        xpAwardedQuestionsCount += 1;
      }
    }
  }

  const questionMap = new Map((questionsRes.data ?? []).map((q) => [q.id, q]));
  const answerMap = new Map(answers.map((a) => [a.question_id, a]));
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

  const questionsToReview: ReviewQuestionItem[] = [];
  for (const item of storedItems) {
    const q = questionMap.get(item.question_id);
    const ans = answerMap.get(item.question_id);
    if (!q || !ans || ans.is_correct || q.type === 'essay') continue;

    const outcome: GradeOutcome = Number(ans.points_awarded) > 0 ? 'partial' : 'incorrect';
    const key = keyMap.get(q.id);
    const resp = parseStoredResponse(ans.response, q.type);
    const opts = optionsByQuestion.get(q.id) ?? [];
    const optTextMap = new Map(
      opts.map((o) => [o.id, inlineNodesToPlainText(parseQuestionOptionContent(o.content_json))]),
    );

    let yourAnswerText = '—';
    let correctAnswerText = '—';

    if (q.type === 'mcq' && resp.type === 'mcq') {
      yourAnswerText = optTextMap.get(resp.selectedOptionId) ?? '—';
      correctAnswerText =
        (key?.correct_option_ids ?? []).map((id) => optTextMap.get(id) ?? id).join(', ') || '—';
    } else if (q.type === 'mcq_complex' && resp.type === 'mcq_complex') {
      yourAnswerText =
        resp.selectedOptionIds.map((id) => optTextMap.get(id) ?? id).join('; ') || 'Tidak ada';
      correctAnswerText =
        (key?.correct_option_ids ?? []).map((id) => optTextMap.get(id) ?? id).join('; ') || '—';
    } else if (q.type === 'short_answer' && resp.type === 'short_answer') {
      const spec = parseAnswerSpec(key?.answer_spec ?? null);
      if (spec) {
        yourAnswerText = spec.fields
          .map((f, idx) => `${f.label}: ${resp.values[idx]?.trim() || 'kosong'}`)
          .join(' · ');
        correctAnswerText = spec.fields
          .map((f) => `${f.label}: ${f.accepted[0] ?? '—'}`)
          .join(' · ');
      }
    }

    questionsToReview.push({
      questionId: q.id,
      position: item.position,
      type: q.type,
      stem: parseContentDocument(q.stem_json) ?? createEmptyContentDocument(),
      outcome,
      yourAnswerText,
      correctAnswerText,
      explanation: parseContentDocument(key?.explanation_json ?? null),
    });
  }

  const remainingCtx = await loadStudentRemediationContext(adminClient, studentId);

  return {
    ok: true,
    data: {
      sessionId,
      unitCode: unitRes.data?.code ?? null,
      unitTitle: unitRes.data?.title ?? null,
      totalQuestions,
      resolvedCount,
      stillWrongCount,
      scorePct,
      xpEarned,
      xpAwardedQuestionsCount,
      remainingUnresolvedCount: remainingCtx.queue.totalUnresolved,
      questionsToReview,
    },
  };
}

/**
 * Menghentikan sesi remedial `in_progress` agar siswa bisa memulai antrean lain.
 */
export async function abandonRemediationSession(
  adminClient: RemediationAdminClient,
  studentId: string,
  input: { sessionId: string },
): Promise<RemediationServiceResult<{ abandoned: boolean }>> {
  const { sessionId } = input;
  const { data: session } = await adminClient
    .from('remediation_sessions')
    .select('id, student_id, status')
    .eq('id', sessionId)
    .maybeSingle();

  if (!session || session.student_id !== studentId) {
    return { ok: false, error: 'Sesi latihan remedial tidak ditemukan.' };
  }

  if (session.status !== 'in_progress') {
    return { ok: true, data: { abandoned: false } };
  }

  const { error } = await adminClient
    .from('remediation_sessions')
    .update({ status: 'abandoned' })
    .eq('id', sessionId)
    .eq('student_id', studentId)
    .eq('status', 'in_progress');

  if (error) {
    return { ok: false, error: 'Gagal menghentikan sesi latihan remedial.' };
  }

  return { ok: true, data: { abandoned: true } };
}
