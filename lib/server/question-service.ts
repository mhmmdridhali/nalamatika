import 'server-only';
import {
  contentDocumentSchema,
  createEmptyContentDocument,
  parseContentDocument,
  parseQuestionOptionContent,
  type ContentDocument,
  type InlineNode,
} from '@/lib/content/schema';
import {
  isAutomaticQuestionType,
  shouldResetQuestionStatus,
  validateStatusTransition,
  type ContentStatus,
  type QuestionType,
} from '@/lib/content/status';
import {
  answerSpecSchema,
  optionMetaMapSchema,
  type AnswerSpec,
  type ErrorType,
  type OptionMetaMap,
} from '@/lib/grading/types';
import { containsRawHtmlOrScript } from '@/lib/math/latex';
import { writeAuditLog } from '@/lib/server/audit';
import {
  canActorEditContent,
  canActorEditUnitById,
  canActorReadUnit,
  type BulkTransitionResult,
  type ContentActor,
  type ContentAdminClient,
  type ContentServiceResult,
} from '@/lib/server/content-service';
import type { Database, Json } from '@/lib/supabase/database.types';

export type MasteryLevel = Database['public']['Enums']['mastery_level'];

export interface TeacherQuestionOptionItem {
  id: string;
  sortOrder: number;
  content: InlineNode[];
  isCorrect: boolean;
  errorType: ErrorType | null;
  feedback: string | null;
}

export interface TeacherQuestionRubricLevel {
  score: 1 | 2 | 3;
  criteria: string;
}

export interface TeacherQuestionItem {
  id: string;
  unitId: string;
  activityId: string;
  level: MasteryLevel;
  type: QuestionType;
  stemJson: ContentDocument;
  maxPoints: number;
  partialCredit: boolean;
  shuffleOptions: boolean;
  tags: string[];
  status: ContentStatus;
  sortOrder: number;
  verifiedBy: string | null;
  verifiedAt: string | null;
  options: TeacherQuestionOptionItem[];
  answerSpec: AnswerSpec | null;
  explanationJson: ContentDocument | null;
  hintJson: ContentDocument | null;
  rubricLevels: TeacherQuestionRubricLevel[];
}

export interface QuestionOptionDraftInput {
  content: InlineNode[];
  isCorrect: boolean;
  errorType?: ErrorType | null;
  feedback?: string | null;
}

export interface QuestionUpsertInput {
  activityId: string;
  type: QuestionType;
  stemJson: ContentDocument;
  maxPoints: number;
  partialCredit: boolean;
  shuffleOptions: boolean;
  tags: string[];
  options: QuestionOptionDraftInput[];
  answerSpec: AnswerSpec | null;
  explanationJson: ContentDocument | null;
  hintJson: ContentDocument | null;
  rubricLevels: TeacherQuestionRubricLevel[];
}

const QUESTION_PERMISSION_ERROR =
  'Akun guru Anda belum memiliki izin menyunting soal. Hubungi pengelola utama untuk mengaktifkannya.';

function normalizeTags(rawTags: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const tag of rawTags) {
    const clean = tag
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-]/g, '');
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
    if (out.length >= 10) break;
  }
  return out;
}

function parseRubricLevels(raw: Json | null): TeacherQuestionRubricLevel[] {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return [];
  const levels = (raw as { levels?: unknown }).levels;
  if (!Array.isArray(levels)) return [];
  const parsed: TeacherQuestionRubricLevel[] = [];
  for (const item of levels) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as { score?: unknown; criteria?: unknown };
    if (
      (rec.score === 1 || rec.score === 2 || rec.score === 3) &&
      typeof rec.criteria === 'string'
    ) {
      parsed.push({ score: rec.score, criteria: rec.criteria });
    }
  }
  return parsed.sort((a, b) => a.score - b.score);
}

function buildQuestionSignature(input: {
  options: Array<{
    content: InlineNode[];
    isCorrect: boolean;
    errorType?: string | null;
    feedback?: string | null;
  }>;
  answerSpec: AnswerSpec | null;
  explanationJson: ContentDocument | null;
  hintJson: ContentDocument | null;
  rubricLevels: TeacherQuestionRubricLevel[];
}): string {
  return JSON.stringify({
    options: input.options,
    answerSpec: input.answerSpec,
    explanationJson: input.explanationJson,
    hintJson: input.hintJson,
    rubricLevels: input.rubricLevels,
  });
}

function validateQuestionBusinessRules(
  input: QuestionUpsertInput,
): { ok: true } | { ok: false; error: string } {
  const stemCheck = contentDocumentSchema.safeParse(input.stemJson);
  if (!stemCheck.success || stemCheck.data.blocks.length === 0) {
    return { ok: false, error: 'Teks pertanyaan soal masih kosong atau belum valid.' };
  }

  if (input.type === 'mcq' || input.type === 'mcq_complex') {
    if (input.options.length < 2) {
      return {
        ok: false,
        error: 'Soal pilihan ganda wajib memiliki minimal 2 opsi jawaban.',
      };
    }

    const hasEmptyOption = input.options.some(
      (opt) =>
        opt.content.length === 0 ||
        !opt.content.some(
          (n) => n.type === 'math' || (n.type === 'text' && n.text.trim().length > 0),
        ),
    );
    if (hasEmptyOption) {
      return { ok: false, error: 'Setiap opsi jawaban harus memiliki isi teks atau rumus.' };
    }

    const correctCount = input.options.filter((o) => o.isCorrect).length;
    if (input.type === 'mcq' && correctCount !== 1) {
      return {
        ok: false,
        error: 'Soal pilihan ganda harus memiliki tepat 1 jawaban benar.',
      };
    }
    if (input.type === 'mcq_complex' && correctCount < 1) {
      return {
        ok: false,
        error: 'Soal pilihan ganda kompleks harus memiliki minimal 1 jawaban benar.',
      };
    }
  }

  if (input.type === 'short_answer') {
    const parsedSpec = answerSpecSchema.safeParse(input.answerSpec);
    if (!parsedSpec.success || parsedSpec.data.fields.length === 0) {
      return {
        ok: false,
        error: 'Soal isian singkat wajib memiliki minimal 1 kotak jawaban dengan kunci sah.',
      };
    }
    for (const field of parsedSpec.data.fields) {
      if (containsRawHtmlOrScript(field.label) || field.accepted.some(containsRawHtmlOrScript)) {
        return {
          ok: false,
          error: 'Label atau jawaban isian tidak boleh mengandung tag HTML atau skrip.',
        };
      }
    }
  }

  if (input.type === 'essay') {
    const byScore = new Map<number, string>();
    for (const item of input.rubricLevels) {
      const clean = item.criteria.trim();
      if (containsRawHtmlOrScript(clean)) {
        return { ok: false, error: 'Kriteria rubrik tidak boleh mengandung tag HTML atau skrip.' };
      }
      if (clean) byScore.set(item.score, clean);
    }
    if (!byScore.has(1) || !byScore.has(2) || !byScore.has(3)) {
      return {
        ok: false,
        error: 'Soal uraian wajib mengisi rubrik 3 tingkat (1 Belum tepat, 2 Memadai, 3 Baik).',
      };
    }
  }

  if (input.type !== 'essay') {
    if (!input.explanationJson || input.explanationJson.blocks.length === 0) {
      return {
        ok: false,
        error: 'Soal otomatis wajib memiliki pembahasan langkah demi langkah.',
      };
    }
    const expCheck = contentDocumentSchema.safeParse(input.explanationJson);
    if (!expCheck.success) {
      return {
        ok: false,
        error: expCheck.error.issues[0]?.message ?? 'Struktur pembahasan soal tidak valid.',
      };
    }
  }

  if (input.hintJson && input.hintJson.blocks.length > 0) {
    const hintCheck = contentDocumentSchema.safeParse(input.hintJson);
    if (!hintCheck.success) {
      return {
        ok: false,
        error: hintCheck.error.issues[0]?.message ?? 'Struktur petunjuk soal tidak valid.',
      };
    }
  }

  return { ok: true };
}

function hydrateQuestionRows(params: {
  questions: Database['public']['Tables']['questions']['Row'][];
  options: Database['public']['Tables']['question_options']['Row'][];
  keys: Database['public']['Tables']['question_keys']['Row'][];
}): TeacherQuestionItem[] {
  const optionsByQuestion = new Map<
    string,
    Database['public']['Tables']['question_options']['Row'][]
  >();
  for (const opt of params.options) {
    const list = optionsByQuestion.get(opt.question_id) ?? [];
    list.push(opt);
    optionsByQuestion.set(opt.question_id, list);
  }

  const keyByQuestion = new Map<string, Database['public']['Tables']['question_keys']['Row']>();
  for (const keyRow of params.keys) {
    keyByQuestion.set(keyRow.question_id, keyRow);
  }

  return params.questions.map((q) => {
    const keyRow = keyByQuestion.get(q.id);
    const correctSet = new Set(keyRow?.correct_option_ids ?? []);
    const parsedMeta = keyRow?.option_meta
      ? optionMetaMapSchema.safeParse(keyRow.option_meta)
      : null;
    const optionMeta: OptionMetaMap = parsedMeta?.success ? parsedMeta.data : {};

    const rawOpts = (optionsByQuestion.get(q.id) ?? []).sort((a, b) => a.sort_order - b.sort_order);
    const hydratedOptions: TeacherQuestionOptionItem[] = rawOpts.map((opt) => {
      const meta = optionMeta[opt.id];
      return {
        id: opt.id,
        sortOrder: opt.sort_order,
        content: parseQuestionOptionContent(opt.content_json),
        isCorrect: correctSet.has(opt.id),
        errorType: meta?.error_type ?? null,
        feedback: meta?.feedback ?? null,
      };
    });

    const parsedSpec = keyRow?.answer_spec ? answerSpecSchema.safeParse(keyRow.answer_spec) : null;
    const stem = parseContentDocument(q.stem_json) ?? createEmptyContentDocument();
    const explanation = keyRow?.explanation_json
      ? parseContentDocument(keyRow.explanation_json)
      : null;
    const hint = keyRow?.hint_json ? parseContentDocument(keyRow.hint_json) : null;

    return {
      id: q.id,
      unitId: q.unit_id,
      activityId: q.activity_id,
      level: q.level,
      type: q.type,
      stemJson: stem,
      maxPoints: Number(q.max_points),
      partialCredit: q.partial_credit,
      shuffleOptions: q.shuffle_options,
      tags: q.tags ?? [],
      status: q.status,
      sortOrder: q.sort_order,
      verifiedBy: q.verified_by,
      verifiedAt: q.verified_at,
      options: hydratedOptions,
      answerSpec: parsedSpec?.success ? parsedSpec.data : null,
      explanationJson: explanation,
      hintJson: hint,
      rubricLevels: parseRubricLevels(keyRow?.rubric_json ?? null),
    };
  });
}

export async function listQuestionsForUnit(
  adminClient: ContentAdminClient,
  unitId: string,
  actor?: ContentActor,
): Promise<Record<string, TeacherQuestionItem[]>> {
  if (actor) {
    const { data: unit } = await adminClient
      .from('units')
      .select('id, visibility, created_by')
      .eq('id', unitId)
      .maybeSingle();

    if (!unit || !canActorReadUnit(actor, unit)) {
      return {};
    }
  }

  const { data: questions } = await adminClient
    .from('questions')
    .select('*')
    .eq('unit_id', unitId)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });

  const qList = questions ?? [];
  if (qList.length === 0) return {};

  const questionIds = qList.map((q) => q.id);
  const [optionsRes, keysRes] = await Promise.all([
    adminClient
      .from('question_options')
      .select('*')
      .in('question_id', questionIds)
      .order('sort_order', { ascending: true }),
    adminClient.from('question_keys').select('*').in('question_id', questionIds),
  ]);

  const hydrated = hydrateQuestionRows({
    questions: qList,
    options: optionsRes.data ?? [],
    keys: keysRes.data ?? [],
  });

  const grouped: Record<string, TeacherQuestionItem[]> = {};
  for (const item of hydrated) {
    const bucket = grouped[item.activityId] ?? [];
    bucket.push(item);
    grouped[item.activityId] = bucket;
  }
  return grouped;
}

export async function createQuestion(
  adminClient: ContentAdminClient,
  actor: ContentActor,
  input: QuestionUpsertInput,
): Promise<ContentServiceResult<{ id: string }>> {
  if (!(await canActorEditContent(adminClient, actor))) {
    return { ok: false, error: QUESTION_PERMISSION_ERROR };
  }

  const ruleCheck = validateQuestionBusinessRules(input);
  if (!ruleCheck.ok) {
    return ruleCheck;
  }

  const { data: activity } = await adminClient
    .from('activities')
    .select('id, unit_id, kind, level, status')
    .eq('id', input.activityId)
    .maybeSingle();

  if (!activity || activity.kind !== 'QUIZ' || !activity.level) {
    return { ok: false, error: 'Aktivitas kuis tujuan tidak ditemukan.' };
  }

  const ownerPerm = await canActorEditUnitById(adminClient, actor, activity.unit_id);
  if (!ownerPerm.ok) {
    return ownerPerm;
  }

  const { data: maxRows } = await adminClient
    .from('questions')
    .select('sort_order')
    .eq('activity_id', activity.id)
    .order('sort_order', { ascending: false })
    .limit(1);

  const nextSortOrder = ((maxRows?.[0]?.sort_order as number | undefined) ?? 0) + 1;
  const cleanTags = normalizeTags(input.tags);
  const nowIso = new Date().toISOString();
  const initialStatus: ContentStatus =
    activity.status === 'published'
      ? 'published'
      : activity.status === 'verified'
        ? 'verified'
        : 'draft';

  const { data: insertedQ, error: insertError } = await adminClient
    .from('questions')
    .insert({
      unit_id: activity.unit_id,
      activity_id: activity.id,
      level: activity.level,
      type: input.type,
      stem_json: input.stemJson as unknown as Json,
      max_points: input.maxPoints,
      partial_credit: input.partialCredit,
      shuffle_options: input.shuffleOptions,
      tags: cleanTags,
      status: initialStatus,
      verified_by: initialStatus === 'draft' ? null : actor.id,
      verified_at: initialStatus === 'draft' ? null : nowIso,
      sort_order: nextSortOrder,
      created_by: actor.id,
    })
    .select('id')
    .single();

  if (insertError || !insertedQ) {
    return { ok: false, error: 'Gagal menyimpan soal baru.' };
  }

  let correctOptionIds: string[] | null = null;
  let optionMeta: OptionMetaMap | null = null;

  if (input.type === 'mcq' || input.type === 'mcq_complex') {
    const { data: insertedOpts, error: optError } = await adminClient
      .from('question_options')
      .insert(
        input.options.map((opt, idx) => ({
          question_id: insertedQ.id,
          sort_order: idx + 1,
          content_json: { children: opt.content } as unknown as Json,
        })),
      )
      .select('id, sort_order');

    if (optError || !insertedOpts) {
      await adminClient.from('questions').delete().eq('id', insertedQ.id);
      return { ok: false, error: 'Gagal menyimpan opsi jawaban soal.' };
    }

    const sortedOpts = [...insertedOpts].sort((a, b) => a.sort_order - b.sort_order);
    correctOptionIds = [];
    const metaMap: OptionMetaMap = {};

    sortedOpts.forEach((optRow, idx) => {
      const draftOpt = input.options[idx];
      if (!draftOpt) return;
      if (draftOpt.isCorrect) {
        correctOptionIds!.push(optRow.id);
      }
      if (draftOpt.errorType || (draftOpt.feedback && draftOpt.feedback.trim())) {
        metaMap[optRow.id] = {
          ...(draftOpt.errorType ? { error_type: draftOpt.errorType } : {}),
          ...(draftOpt.feedback?.trim() ? { feedback: draftOpt.feedback.trim() } : {}),
        };
      }
    });

    if (Object.keys(metaMap).length > 0) {
      optionMeta = metaMap;
    }
  }

  const rubricJson =
    input.type === 'essay'
      ? ({
          levels: [...input.rubricLevels]
            .sort((a, b) => a.score - b.score)
            .map((r) => ({ score: r.score, criteria: r.criteria.trim() })),
        } as unknown as Json)
      : null;

  const { error: keyError } = await adminClient.from('question_keys').insert({
    question_id: insertedQ.id,
    correct_option_ids: correctOptionIds,
    answer_spec: input.type === 'short_answer' ? (input.answerSpec as unknown as Json) : null,
    option_meta: optionMeta as unknown as Json,
    explanation_json:
      input.explanationJson && input.explanationJson.blocks.length > 0
        ? (input.explanationJson as unknown as Json)
        : null,
    hint_json:
      input.hintJson && input.hintJson.blocks.length > 0
        ? (input.hintJson as unknown as Json)
        : null,
    rubric_json: rubricJson,
  });

  if (keyError) {
    await adminClient.from('questions').delete().eq('id', insertedQ.id);
    return { ok: false, error: 'Gagal menyimpan kunci dan pembahasan soal.' };
  }

  await writeAuditLog(adminClient, {
    actorId: actor.id,
    action: 'question_created',
    entity: 'questions',
    entityId: insertedQ.id,
    meta: { unitId: activity.unit_id, activityId: activity.id, type: input.type },
  });

  return { ok: true, data: { id: insertedQ.id } };
}

export async function updateQuestion(
  adminClient: ContentAdminClient,
  actor: ContentActor,
  questionId: string,
  input: QuestionUpsertInput,
): Promise<ContentServiceResult<{ resetToDraft: boolean }>> {
  if (!(await canActorEditContent(adminClient, actor))) {
    return { ok: false, error: QUESTION_PERMISSION_ERROR };
  }

  const ruleCheck = validateQuestionBusinessRules(input);
  if (!ruleCheck.ok) {
    return ruleCheck;
  }

  const [{ data: currentQ }, { data: currentOpts }, { data: currentKey }] = await Promise.all([
    adminClient.from('questions').select('*').eq('id', questionId).maybeSingle(),
    adminClient
      .from('question_options')
      .select('*')
      .eq('question_id', questionId)
      .order('sort_order', { ascending: true }),
    adminClient.from('question_keys').select('*').eq('question_id', questionId).maybeSingle(),
  ]);

  if (!currentQ) {
    return { ok: false, error: 'Soal tidak ditemukan.' };
  }

  const ownerPerm = await canActorEditUnitById(adminClient, actor, currentQ.unit_id);
  if (!ownerPerm.ok) {
    return ownerPerm;
  }

  const hydratedCurrent = hydrateQuestionRows({
    questions: [currentQ],
    options: currentOpts ?? [],
    keys: currentKey ? [currentKey] : [],
  })[0]!;

  const cleanTags = normalizeTags(input.tags);
  const oldSignature = buildQuestionSignature({
    options: hydratedCurrent.options.map((o) => ({
      content: o.content,
      isCorrect: o.isCorrect,
      errorType: o.errorType,
      feedback: o.feedback,
    })),
    answerSpec: hydratedCurrent.answerSpec,
    explanationJson: hydratedCurrent.explanationJson,
    hintJson: hydratedCurrent.hintJson,
    rubricLevels: hydratedCurrent.rubricLevels,
  });
  const newSignature = buildQuestionSignature({
    options: input.options.map((o) => ({
      content: o.content,
      isCorrect: o.isCorrect,
      errorType: o.errorType ?? null,
      feedback: o.feedback?.trim() || null,
    })),
    answerSpec: input.type === 'short_answer' ? input.answerSpec : null,
    explanationJson:
      input.explanationJson && input.explanationJson.blocks.length > 0
        ? input.explanationJson
        : null,
    hintJson: input.hintJson && input.hintJson.blocks.length > 0 ? input.hintJson : null,
    rubricLevels: input.type === 'essay' ? input.rubricLevels : [],
  });

  const resetToDraft = shouldResetQuestionStatus(
    {
      status: currentQ.status,
      type: currentQ.type,
      stemJson: currentQ.stem_json,
      maxPoints: Number(currentQ.max_points),
      partialCredit: currentQ.partial_credit,
      shuffleOptions: currentQ.shuffle_options,
      tags: currentQ.tags ?? [],
      answerPayloadSignature: oldSignature,
    },
    {
      type: input.type,
      stemJson: input.stemJson,
      maxPoints: input.maxPoints,
      partialCredit: input.partialCredit,
      shuffleOptions: input.shuffleOptions,
      tags: cleanTags,
      answerPayloadSignature: newSignature,
    },
  );

  const qUpdate: Database['public']['Tables']['questions']['Update'] = {
    type: input.type,
    stem_json: input.stemJson as unknown as Json,
    max_points: input.maxPoints,
    partial_credit: input.partialCredit,
    shuffle_options: input.shuffleOptions,
    tags: cleanTags,
  };

  if (resetToDraft) {
    qUpdate.status = 'draft';
    qUpdate.verified_by = null;
    qUpdate.verified_at = null;
  }

  const { error: updateErr } = await adminClient
    .from('questions')
    .update(qUpdate)
    .eq('id', questionId);

  if (updateErr) {
    return { ok: false, error: 'Gagal memperbarui soal.' };
  }

  // Replace options and update keys
  await adminClient.from('question_options').delete().eq('question_id', questionId);

  let correctOptionIds: string[] | null = null;
  let optionMeta: OptionMetaMap | null = null;

  if (input.type === 'mcq' || input.type === 'mcq_complex') {
    const { data: insertedOpts, error: optError } = await adminClient
      .from('question_options')
      .insert(
        input.options.map((opt, idx) => ({
          question_id: questionId,
          sort_order: idx + 1,
          content_json: { children: opt.content } as unknown as Json,
        })),
      )
      .select('id, sort_order');

    if (optError || !insertedOpts) {
      return { ok: false, error: 'Gagal memperbarui opsi jawaban soal.' };
    }

    const sortedOpts = [...insertedOpts].sort((a, b) => a.sort_order - b.sort_order);
    correctOptionIds = [];
    const metaMap: OptionMetaMap = {};

    sortedOpts.forEach((optRow, idx) => {
      const draftOpt = input.options[idx];
      if (!draftOpt) return;
      if (draftOpt.isCorrect) {
        correctOptionIds!.push(optRow.id);
      }
      if (draftOpt.errorType || (draftOpt.feedback && draftOpt.feedback.trim())) {
        metaMap[optRow.id] = {
          ...(draftOpt.errorType ? { error_type: draftOpt.errorType } : {}),
          ...(draftOpt.feedback?.trim() ? { feedback: draftOpt.feedback.trim() } : {}),
        };
      }
    });

    if (Object.keys(metaMap).length > 0) {
      optionMeta = metaMap;
    }
  }

  const rubricJson =
    input.type === 'essay'
      ? ({
          levels: [...input.rubricLevels]
            .sort((a, b) => a.score - b.score)
            .map((r) => ({ score: r.score, criteria: r.criteria.trim() })),
        } as unknown as Json)
      : null;

  const { error: keyErr } = await adminClient.from('question_keys').upsert(
    {
      question_id: questionId,
      correct_option_ids: correctOptionIds,
      answer_spec: input.type === 'short_answer' ? (input.answerSpec as unknown as Json) : null,
      option_meta: optionMeta as unknown as Json,
      explanation_json:
        input.explanationJson && input.explanationJson.blocks.length > 0
          ? (input.explanationJson as unknown as Json)
          : null,
      hint_json:
        input.hintJson && input.hintJson.blocks.length > 0
          ? (input.hintJson as unknown as Json)
          : null,
      rubric_json: rubricJson,
    },
    { onConflict: 'question_id' },
  );

  if (keyErr) {
    return { ok: false, error: 'Gagal memperbarui kunci dan pembahasan soal.' };
  }

  await writeAuditLog(adminClient, {
    actorId: actor.id,
    action: 'question_updated',
    entity: 'questions',
    entityId: questionId,
    meta: { unitId: currentQ.unit_id, activityId: currentQ.activity_id, resetToDraft },
  });

  return { ok: true, data: { resetToDraft } };
}

export async function reorderQuestion(
  adminClient: ContentAdminClient,
  actor: ContentActor,
  questionId: string,
  direction: 'up' | 'down',
): Promise<ContentServiceResult> {
  if (!(await canActorEditContent(adminClient, actor))) {
    return { ok: false, error: QUESTION_PERMISSION_ERROR };
  }

  const { data: target } = await adminClient
    .from('questions')
    .select('id, activity_id, unit_id')
    .eq('id', questionId)
    .maybeSingle();

  if (!target) {
    return { ok: false, error: 'Soal tidak ditemukan.' };
  }

  const ownerPerm = await canActorEditUnitById(adminClient, actor, target.unit_id);
  if (!ownerPerm.ok) {
    return ownerPerm;
  }

  const { data: list } = await adminClient
    .from('questions')
    .select('id, sort_order, created_at')
    .eq('activity_id', target.activity_id)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });

  const items = list ?? [];
  const idx = items.findIndex((q) => q.id === questionId);
  if (idx === -1) return { ok: false, error: 'Soal tidak ditemukan.' };

  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= items.length) {
    return { ok: true };
  }

  const reordered = [...items];
  const [moved] = reordered.splice(idx, 1);
  reordered.splice(swapIdx, 0, moved!);

  await Promise.all(
    reordered.map((q, position) =>
      adminClient
        .from('questions')
        .update({ sort_order: position + 1 })
        .eq('id', q.id),
    ),
  );

  await writeAuditLog(adminClient, {
    actorId: actor.id,
    action: 'question_reordered',
    entity: 'questions',
    entityId: questionId,
    meta: { activityId: target.activity_id, direction },
  });

  return { ok: true };
}

export async function duplicateQuestion(
  adminClient: ContentAdminClient,
  actor: ContentActor,
  questionId: string,
): Promise<ContentServiceResult<{ id: string }>> {
  if (!(await canActorEditContent(adminClient, actor))) {
    return { ok: false, error: QUESTION_PERMISSION_ERROR };
  }

  const [{ data: source }, { data: sourceOpts }, { data: sourceKey }] = await Promise.all([
    adminClient.from('questions').select('*').eq('id', questionId).maybeSingle(),
    adminClient
      .from('question_options')
      .select('*')
      .eq('question_id', questionId)
      .order('sort_order', { ascending: true }),
    adminClient.from('question_keys').select('*').eq('question_id', questionId).maybeSingle(),
  ]);

  if (!source) {
    return { ok: false, error: 'Soal sumber tidak ditemukan.' };
  }

  const ownerPerm = await canActorEditUnitById(adminClient, actor, source.unit_id);
  if (!ownerPerm.ok) {
    return ownerPerm;
  }

  const { data: maxRows } = await adminClient
    .from('questions')
    .select('sort_order')
    .eq('activity_id', source.activity_id)
    .order('sort_order', { ascending: false })
    .limit(1);

  const nextSortOrder = ((maxRows?.[0]?.sort_order as number | undefined) ?? 0) + 1;

  const { data: created, error } = await adminClient
    .from('questions')
    .insert({
      unit_id: source.unit_id,
      activity_id: source.activity_id,
      level: source.level,
      type: source.type,
      stem_json: source.stem_json,
      max_points: source.max_points,
      partial_credit: source.partial_credit,
      shuffle_options: source.shuffle_options,
      tags: source.tags,
      status: 'draft',
      sort_order: nextSortOrder,
      created_by: actor.id,
    })
    .select('id')
    .single();

  if (error || !created) {
    return { ok: false, error: 'Gagal menduplikasi soal.' };
  }

  const oldToNewOptId = new Map<string, string>();
  const oldOpts = sourceOpts ?? [];

  if (oldOpts.length > 0) {
    const { data: newOpts } = await adminClient
      .from('question_options')
      .insert(
        oldOpts.map((opt, idx) => ({
          question_id: created.id,
          sort_order: idx + 1,
          content_json: opt.content_json,
        })),
      )
      .select('id, sort_order');

    const sortedNew = [...(newOpts ?? [])].sort((a, b) => a.sort_order - b.sort_order);
    oldOpts.forEach((oldOpt, idx) => {
      const mapped = sortedNew[idx];
      if (mapped) oldToNewOptId.set(oldOpt.id, mapped.id);
    });
  }

  if (sourceKey) {
    const newCorrectIds = (sourceKey.correct_option_ids ?? [])
      .map((oldId) => oldToNewOptId.get(oldId))
      .filter((id): id is string => Boolean(id));

    let newOptionMeta: OptionMetaMap | null = null;
    if (sourceKey.option_meta && typeof sourceKey.option_meta === 'object') {
      const parsedMeta = optionMetaMapSchema.safeParse(sourceKey.option_meta);
      if (parsedMeta.success) {
        const remapped: OptionMetaMap = {};
        for (const [oldId, metaVal] of Object.entries(parsedMeta.data)) {
          const newId = oldToNewOptId.get(oldId);
          if (newId) remapped[newId] = metaVal;
        }
        if (Object.keys(remapped).length > 0) {
          newOptionMeta = remapped;
        }
      }
    }

    await adminClient.from('question_keys').insert({
      question_id: created.id,
      correct_option_ids: sourceKey.correct_option_ids ? newCorrectIds : null,
      answer_spec: sourceKey.answer_spec,
      option_meta: newOptionMeta as unknown as Json,
      explanation_json: sourceKey.explanation_json,
      hint_json: sourceKey.hint_json,
      rubric_json: sourceKey.rubric_json,
    });
  }

  await writeAuditLog(adminClient, {
    actorId: actor.id,
    action: 'question_duplicated',
    entity: 'questions',
    entityId: created.id,
    meta: { sourceQuestionId: questionId, activityId: source.activity_id },
  });

  return { ok: true, data: { id: created.id } };
}

export async function deleteQuestion(
  adminClient: ContentAdminClient,
  actor: ContentActor,
  questionId: string,
): Promise<ContentServiceResult> {
  if (!(await canActorEditContent(adminClient, actor))) {
    return { ok: false, error: QUESTION_PERMISSION_ERROR };
  }

  const { data: question } = await adminClient
    .from('questions')
    .select('id, unit_id, activity_id, type')
    .eq('id', questionId)
    .maybeSingle();

  if (!question) {
    return { ok: false, error: 'Soal tidak ditemukan.' };
  }

  const ownerPerm = await canActorEditUnitById(adminClient, actor, question.unit_id);
  if (!ownerPerm.ok) {
    return ownerPerm;
  }

  const { error } = await adminClient.from('questions').delete().eq('id', questionId);
  if (error) {
    return { ok: false, error: 'Gagal menghapus soal.' };
  }

  // Jaga invarian FR-CMS-2: jika kuis tidak lagi memiliki >=1 soal otomatis, kembalikan ke draft
  const [{ data: remaining }, { data: quizAct }] = await Promise.all([
    adminClient.from('questions').select('id, type').eq('activity_id', question.activity_id),
    adminClient
      .from('activities')
      .select('id, status')
      .eq('id', question.activity_id)
      .maybeSingle(),
  ]);

  const autoCount = (remaining ?? []).filter((q) => isAutomaticQuestionType(q.type)).length;
  if (autoCount < 1 && quizAct && quizAct.status !== 'draft') {
    await adminClient
      .from('activities')
      .update({ status: 'draft', verified_by: null, verified_at: null })
      .eq('id', quizAct.id);
  }

  await writeAuditLog(adminClient, {
    actorId: actor.id,
    action: 'question_deleted',
    entity: 'questions',
    entityId: questionId,
    meta: { unitId: question.unit_id, activityId: question.activity_id },
  });

  return { ok: true };
}

export async function transitionQuestionStatus(
  adminClient: ContentAdminClient,
  actor: ContentActor,
  questionId: string,
  nextStatus: ContentStatus,
  options?: { confirmVerification?: boolean },
): Promise<ContentServiceResult> {
  if (!(await canActorEditContent(adminClient, actor))) {
    return { ok: false, error: QUESTION_PERMISSION_ERROR };
  }

  const { data: question } = await adminClient
    .from('questions')
    .select('id, unit_id, activity_id, status')
    .eq('id', questionId)
    .maybeSingle();

  if (!question) {
    return { ok: false, error: 'Soal tidak ditemukan.' };
  }

  const ownerPerm = await canActorEditUnitById(adminClient, actor, question.unit_id);
  if (!ownerPerm.ok) {
    return ownerPerm;
  }

  const check = validateStatusTransition({
    entity: 'question',
    currentStatus: question.status,
    nextStatus,
    confirmVerification: options?.confirmVerification,
  });

  if (!check.ok) {
    return check;
  }

  const nowIso = new Date().toISOString();
  const patch: Database['public']['Tables']['questions']['Update'] = { status: nextStatus };

  if (nextStatus === 'draft') {
    patch.verified_by = null;
    patch.verified_at = null;
  } else if (nextStatus === 'verified') {
    patch.verified_by = actor.id;
    patch.verified_at = nowIso;
  } else if (nextStatus === 'published' && question.status === 'draft') {
    patch.verified_by = actor.id;
    patch.verified_at = nowIso;
  }

  const { error } = await adminClient.from('questions').update(patch).eq('id', questionId);
  if (error) {
    return { ok: false, error: 'Gagal memperbarui status soal.' };
  }

  await writeAuditLog(adminClient, {
    actorId: actor.id,
    action: 'question_status_changed',
    entity: 'questions',
    entityId: questionId,
    meta: {
      unitId: question.unit_id,
      activityId: question.activity_id,
      from: question.status,
      to: nextStatus,
    },
  });

  return { ok: true };
}

/**
 * Mengurutkan ulang daftar soal dalam aktivitas kuis berdasarkan array ID (BE-5).
 */
export async function reorderQuestionsByIds(
  adminClient: ContentAdminClient,
  actor: ContentActor,
  activityId: string,
  orderedIds: string[],
): Promise<ContentServiceResult> {
  const { data: activity } = await adminClient
    .from('activities')
    .select('id, unit_id')
    .eq('id', activityId)
    .maybeSingle();

  if (!activity) {
    return { ok: false, error: 'Aktivitas kuis tidak ditemukan.' };
  }

  const ownerPerm = await canActorEditUnitById(adminClient, actor, activity.unit_id);
  if (!ownerPerm.ok) {
    return ownerPerm;
  }

  const uniqueOrderedIds = [...new Set(orderedIds)];
  if (uniqueOrderedIds.length === 0) {
    return { ok: true };
  }

  const { data: list } = await adminClient
    .from('questions')
    .select('id, sort_order, created_at')
    .eq('activity_id', activityId)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });

  const items = list ?? [];
  if (items.length === 0) return { ok: true };

  const byId = new Map(items.map((q) => [q.id, q]));
  const orderedExisting = uniqueOrderedIds
    .map((id) => byId.get(id))
    .filter((q): q is NonNullable<typeof q> => Boolean(q));

  if (orderedExisting.length < 2) {
    return { ok: true };
  }

  const orderedSet = new Set(orderedExisting.map((q) => q.id));
  let cursor = 0;
  const finalList = items.map((q) => {
    if (orderedSet.has(q.id)) {
      const replacement = orderedExisting[cursor]!;
      cursor += 1;
      return replacement;
    }
    return q;
  });

  await Promise.all(
    finalList.map((q, position) =>
      adminClient
        .from('questions')
        .update({ sort_order: position + 1 })
        .eq('id', q.id),
    ),
  );

  await writeAuditLog(adminClient, {
    actorId: actor.id,
    action: 'questions_reordered_batch',
    entity: 'questions',
    entityId: activityId,
    meta: { activityId, count: orderedExisting.length },
  });

  return { ok: true };
}

/**
 * Mengubah status banyak soal sekaligus dalam aktivitas kuis (BE-6).
 */
export async function bulkTransitionQuestions(
  adminClient: ContentAdminClient,
  actor: ContentActor,
  activityId: string,
  questionIds: string[],
  nextStatus: ContentStatus,
  options?: { confirmVerification?: boolean },
): Promise<BulkTransitionResult> {
  const { data: activity } = await adminClient
    .from('activities')
    .select('id, unit_id')
    .eq('id', activityId)
    .maybeSingle();

  if (!activity) {
    return { ok: false, error: 'Aktivitas kuis tidak ditemukan.' };
  }

  const ownerPerm = await canActorEditUnitById(adminClient, actor, activity.unit_id);
  if (!ownerPerm.ok) {
    return ownerPerm;
  }

  const uniqueIds = [...new Set(questionIds)];
  if (uniqueIds.length === 0) {
    return { ok: true, updatedCount: 0, skippedCount: 0, errors: [] };
  }

  const { data: rows } = await adminClient
    .from('questions')
    .select('id, unit_id, activity_id, status')
    .eq('activity_id', activityId)
    .in('id', uniqueIds);

  const nowIso = new Date().toISOString();
  let updatedCount = 0;
  let skippedCount = 0;
  const errors: string[] = [];

  for (const question of rows ?? []) {
    if (question.status === nextStatus) {
      skippedCount += 1;
      continue;
    }

    const check = validateStatusTransition({
      entity: 'question',
      currentStatus: question.status,
      nextStatus,
      confirmVerification: options?.confirmVerification,
    });
    if (!check.ok) {
      skippedCount += 1;
      errors.push(check.error);
      continue;
    }

    const patch: Database['public']['Tables']['questions']['Update'] = { status: nextStatus };
    if (nextStatus === 'draft') {
      patch.verified_by = null;
      patch.verified_at = null;
    } else if (nextStatus === 'verified') {
      patch.verified_by = actor.id;
      patch.verified_at = nowIso;
    } else if (nextStatus === 'published' && question.status === 'draft') {
      patch.verified_by = actor.id;
      patch.verified_at = nowIso;
    }

    const { error } = await adminClient.from('questions').update(patch).eq('id', question.id);
    if (error) {
      skippedCount += 1;
      errors.push('Gagal memperbarui status salah satu soal.');
    } else {
      updatedCount += 1;
    }
  }

  if (updatedCount > 0) {
    await writeAuditLog(adminClient, {
      actorId: actor.id,
      action: 'questions_status_bulk_changed',
      entity: 'questions',
      entityId: activityId,
      meta: { activityId, to: nextStatus, updatedCount, skippedCount },
    });
  }

  return { ok: true, updatedCount, skippedCount, errors };
}
