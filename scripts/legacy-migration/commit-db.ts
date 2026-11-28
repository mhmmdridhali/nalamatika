import type { SupabaseClient } from '@supabase/supabase-js';
import type { MigrationPlan } from './types.ts';

export interface CommitDbResult {
  jobId: string;
  activitiesInserted: number;
  activitiesSkippedExisting: number;
  questionsInserted: number;
  questionsSkippedExisting: number;
}

/**
 * Menyimpan hasil rencana migrasi ke database Supabase secara idempoten berdasarkan `legacy_ref`.
 * Seluruh aktivitas & soal baru wajib berstatus `draft`; `units.status` tidak diubah.
 */
export async function commitLegacyMigrationToDb(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any, 'public', any>,
  plan: MigrationPlan,
  actorId: string,
): Promise<CommitDbResult> {
  if (plan.errors.length > 0) {
    throw new Error(
      `Tidak dapat commit migrasi karena masih ada ${plan.errors.length} kesalahan validasi.`,
    );
  }

  // 1. Muat peta unit (code -> id) dan aktivitas QUIZ (unit_id:level -> activity_id)
  const { data: unitsData, error: unitsError } = await supabase.from('units').select('id, code');
  if (unitsError || !unitsData) {
    throw new Error(`Gagal memuat tabel units: ${unitsError?.message ?? 'unknown'}`);
  }

  const unitIdByCode = new Map<string, string>();
  for (const row of unitsData) {
    unitIdByCode.set(String(row.code).toUpperCase(), String(row.id));
  }

  const { data: quizData, error: quizError } = await supabase
    .from('activities')
    .select('id, unit_id, level')
    .eq('kind', 'QUIZ');
  if (quizError || !quizData) {
    throw new Error(`Gagal memuat aktivitas QUIZ: ${quizError?.message ?? 'unknown'}`);
  }

  const quizIdByUnitLevel = new Map<string, string>();
  for (const row of quizData) {
    if (row.level) {
      quizIdByUnitLevel.set(`${row.unit_id}:${row.level}`, String(row.id));
    }
  }

  // 2. Muat legacy_ref yang sudah ada agar idempoten
  const { data: existingActs } = await supabase
    .from('activities')
    .select('legacy_ref')
    .not('legacy_ref', 'is', null);
  const existingActRefs = new Set((existingActs ?? []).map((r) => String(r.legacy_ref)));

  const { data: existingQs } = await supabase
    .from('questions')
    .select('legacy_ref')
    .not('legacy_ref', 'is', null);
  const existingQRefs = new Set((existingQs ?? []).map((r) => String(r.legacy_ref)));

  // Hitung sort_order berikutnya per unit untuk aktivitas non-QUIZ
  const { data: nonQuizActs } = await supabase
    .from('activities')
    .select('unit_id, sort_order')
    .neq('kind', 'QUIZ');
  const maxActSortByUnit = new Map<string, number>();
  for (const row of nonQuizActs ?? []) {
    const uid = String(row.unit_id);
    const cur = maxActSortByUnit.get(uid) ?? 0;
    const val = Number(row.sort_order ?? 0);
    if (val > cur) maxActSortByUnit.set(uid, val);
  }

  // Hitung sort_order berikutnya per activity QUIZ
  const { data: existingQuestionSorts } = await supabase
    .from('questions')
    .select('activity_id, sort_order');
  const maxQSortByAct = new Map<string, number>();
  for (const row of existingQuestionSorts ?? []) {
    const aid = String(row.activity_id);
    const cur = maxQSortByAct.get(aid) ?? 0;
    const val = Number(row.sort_order ?? 0);
    if (val > cur) maxQSortByAct.set(aid, val);
  }

  let activitiesInserted = 0;
  let activitiesSkippedExisting = 0;

  for (const act of plan.activities) {
    if (existingActRefs.has(act.legacyRef)) {
      activitiesSkippedExisting++;
      continue;
    }

    const unitId = unitIdByCode.get(act.unitCode.toUpperCase());
    if (!unitId) {
      throw new Error(`Unit "${act.unitCode}" tidak ditemukan di database.`);
    }

    const nextSort = (maxActSortByUnit.get(unitId) ?? 0) + 1;
    maxActSortByUnit.set(unitId, nextSort);

    const { error: insertActErr } = await supabase.from('activities').insert({
      unit_id: unitId,
      subunit_code: act.subunitCode,
      kind: act.kind,
      level: null,
      title: act.title,
      sort_order: nextSort,
      est_minutes: act.estMinutes,
      content_json: act.contentJson,
      content_schema_version: 1,
      widget_key: act.widgetKey,
      video_url: null,
      status: 'draft',
      legacy_ref: act.legacyRef,
    });

    if (insertActErr) {
      throw new Error(`Gagal menyimpan aktivitas ${act.legacyRef}: ${insertActErr.message}`);
    }

    existingActRefs.add(act.legacyRef);
    activitiesInserted++;
  }

  let questionsInserted = 0;
  let questionsSkippedExisting = 0;

  for (const q of plan.questions) {
    if (existingQRefs.has(q.legacyRef)) {
      questionsSkippedExisting++;
      continue;
    }

    const unitId = unitIdByCode.get(q.unitCode.toUpperCase());
    if (!unitId) {
      throw new Error(`Unit "${q.unitCode}" untuk soal ${q.legacyRef} tidak ditemukan.`);
    }

    const quizId = quizIdByUnitLevel.get(`${unitId}:${q.level}`);
    if (!quizId) {
      throw new Error(
        `Aktivitas QUIZ untuk unit "${q.unitCode}" level "${q.level}" tidak ditemukan.`,
      );
    }

    const nextQSort = (maxQSortByAct.get(quizId) ?? 0) + 1;
    maxQSortByAct.set(quizId, nextQSort);

    const { data: insertedQ, error: insertQErr } = await supabase
      .from('questions')
      .insert({
        unit_id: unitId,
        activity_id: quizId,
        level: q.level,
        type: q.type,
        stem_json: q.stemJson,
        max_points: q.maxPoints,
        partial_credit: q.partialCredit,
        shuffle_options: q.shuffleOptions,
        tags: q.tags,
        status: 'draft',
        sort_order: nextQSort,
        legacy_ref: q.legacyRef,
      })
      .select('id')
      .single();

    if (insertQErr || !insertedQ) {
      throw new Error(`Gagal menyimpan soal ${q.legacyRef}: ${insertQErr?.message ?? 'unknown'}`);
    }

    const questionId = String(insertedQ.id);

    try {
      const correctOptionIds: string[] = [];

      if (q.options.length > 0) {
        const optionRows = q.options.map((opt, idx) => ({
          question_id: questionId,
          sort_order: idx + 1,
          content_json: opt.contentJson,
        }));

        const { data: insertedOpts, error: optsErr } = await supabase
          .from('question_options')
          .insert(optionRows)
          .select('id, sort_order')
          .order('sort_order', { ascending: true });

        if (optsErr || !insertedOpts) {
          throw new Error(`Gagal menyimpan opsi ${q.legacyRef}: ${optsErr?.message ?? 'unknown'}`);
        }

        for (let i = 0; i < insertedOpts.length; i++) {
          if (q.options[i]?.isCorrect) {
            correctOptionIds.push(String(insertedOpts[i]!.id));
          }
        }
      }

      const { error: keyErr } = await supabase.from('question_keys').insert({
        question_id: questionId,
        correct_option_ids: q.type === 'mcq' || q.type === 'mcq_complex' ? correctOptionIds : null,
        answer_spec: q.type === 'short_answer' ? q.answerSpec : null,
        option_meta: null,
        explanation_json: q.explanationJson,
        hint_json: null,
        rubric_json: null,
      });

      if (keyErr) {
        throw new Error(`Gagal menyimpan kunci ${q.legacyRef}: ${keyErr.message}`);
      }
    } catch (childErr) {
      // Bersihkan baris soal yatim jika anak gagal
      await supabase.from('questions').delete().eq('id', questionId);
      throw childErr;
    }

    existingQRefs.add(q.legacyRef);
    questionsInserted++;
  }

  const jobSummary = {
    source: 'legacy-migration-m8',
    activitiesInserted,
    activitiesSkippedExisting,
    questionsInserted,
    questionsSkippedExisting,
    droppedCount: plan.summary.droppedCount,
    needsReviewActivitiesCount: plan.summary.needsReviewActivitiesCount,
    needsReviewQuestionsCount: plan.summary.needsReviewQuestionsCount,
    importxLessonsTotal: plan.summary.importx.lessonsTotal,
    importxQuestionsTotal: plan.summary.importx.questionsTotal,
    ekspologActivitiesTotal: plan.summary.ekspolog.activitiesTotal,
    ekspologQuestionsTotal: plan.summary.ekspolog.questionsTotal,
  };

  const { data: jobRow, error: jobErr } = await supabase
    .from('import_jobs')
    .insert({
      created_by: actorId,
      source: 'text',
      status: 'committed',
      summary: jobSummary,
      errors: [],
    })
    .select('id')
    .single();

  if (jobErr || !jobRow) {
    throw new Error(`Gagal mencatat import_jobs: ${jobErr?.message ?? 'unknown'}`);
  }

  const jobId = String(jobRow.id);

  const { error: auditErr } = await supabase.from('audit_log').insert({
    actor_id: actorId,
    action: 'legacy_content_migrated',
    entity: 'import_jobs',
    entity_id: jobId,
    meta: jobSummary,
  });

  if (auditErr) {
    throw new Error(`Gagal mencatat audit_log: ${auditErr.message}`);
  }

  return {
    jobId,
    activitiesInserted,
    activitiesSkippedExisting,
    questionsInserted,
    questionsSkippedExisting,
  };
}
