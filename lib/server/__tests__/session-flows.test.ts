import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import {
  finishQuizSession,
  startOrResumeQuizSession,
  submitQuestionAnswer,
  type SessionAdminClient,
} from '../session-service';
import {
  completeContentActivity,
  getStudentUnitDetailByCode,
  listPublishedUnitsForStudent,
  type LearningAdminClient,
} from '../student-learning-service';

type Row = Record<string, unknown>;

interface MockSessionDb {
  app_settings: Row[];
  units: Row[];
  unit_prerequisites: Row[];
  activities: Row[];
  questions: Row[];
  question_options: Row[];
  question_keys: Row[];
  activity_progress: Row[];
  attempts: Row[];
  attempt_questions: Row[];
  attempt_answers: Row[];
  unit_level_progress: Row[];
}

function createMockSessionClient(initial?: Partial<MockSessionDb>) {
  const state: MockSessionDb = {
    app_settings: [{ key: 'session_size', value: 8 }],
    units: [],
    unit_prerequisites: [],
    activities: [],
    questions: [],
    question_options: [],
    question_keys: [],
    activity_progress: [],
    attempts: [],
    attempt_questions: [],
    attempt_answers: [],
    unit_level_progress: [],
    ...initial,
  };

  let seq = 1;
  const nextUuid = () => `99999999-9999-4999-8999-${String(seq++).padStart(12, '0')}`;

  function matches(
    row: Row,
    filters: Array<{ op: 'eq' | 'in' | 'gte'; col: string; val: unknown }>,
  ) {
    return filters.every((f) => {
      if (f.op === 'eq') return row[f.col] === f.val;
      if (f.op === 'in') return Array.isArray(f.val) && f.val.includes(row[f.col]);
      if (f.op === 'gte') return String(row[f.col] ?? '') >= String(f.val ?? '');
      return false;
    });
  }

  function makeQuery(table: keyof MockSessionDb) {
    const filters: Array<{ op: 'eq' | 'in' | 'gte'; col: string; val: unknown }> = [];
    let mode: 'select' | 'insert' | 'upsert' | 'update' | 'delete' = 'select';
    let payload: Row | Row[] | null = null;
    let onConflictCols: string[] = [];
    const orders: Array<{ col: string; asc: boolean }> = [];
    let limitNum: number | null = null;

    const run = async (): Promise<{
      data: Row[] | null;
      error: { code?: string; message: string } | null;
    }> => {
      const rows = state[table];

      if (mode === 'insert' && payload) {
        const items = Array.isArray(payload) ? payload : [payload];
        const inserted: Row[] = [];
        for (const item of items) {
          if (
            table === 'attempt_answers' &&
            rows.some((r) => r.attempt_id === item.attempt_id && r.question_id === item.question_id)
          ) {
            return { data: null, error: { code: '23505', message: 'duplicate key value' } };
          }
          const copy: Row = {
            id: item.id ?? nextUuid(),
            created_at: new Date().toISOString(),
            ...item,
          };
          rows.push(copy);
          inserted.push(copy);
        }
        return { data: inserted, error: null };
      }

      if (mode === 'upsert' && payload && !Array.isArray(payload)) {
        const singlePayload = payload;
        const existing = rows.find((r) => onConflictCols.every((c) => r[c] === singlePayload[c]));
        if (existing) {
          Object.assign(existing, singlePayload);
          return { data: [existing], error: null };
        }
        const copy: Row = { id: nextUuid(), ...singlePayload };
        rows.push(copy);
        return { data: [copy], error: null };
      }

      if (mode === 'update' && payload && !Array.isArray(payload)) {
        const matched = rows.filter((r) => matches(r, filters));
        for (const row of matched) Object.assign(row, payload);
        return { data: matched, error: null };
      }

      if (mode === 'delete') {
        const removed: Row[] = [];
        const kept: Row[] = [];
        for (const r of rows) {
          if (matches(r, filters)) removed.push(r);
          else kept.push(r);
        }
        state[table] = kept;
        return { data: removed, error: null };
      }

      let result = rows.filter((r) => matches(r, filters));
      if (orders.length > 0) {
        result = [...result].sort((a, b) => {
          for (const ord of orders) {
            const av = a[ord.col];
            const bv = b[ord.col];
            if (typeof av === 'number' && typeof bv === 'number') {
              if (av !== bv) return ord.asc ? av - bv : bv - av;
            } else {
              const cmp = String(av ?? '').localeCompare(String(bv ?? ''));
              if (cmp !== 0) return ord.asc ? cmp : -cmp;
            }
          }
          return 0;
        });
      }
      if (limitNum !== null) result = result.slice(0, limitNum);
      return { data: result, error: null };
    };

    const builder = {
      select() {
        return builder;
      },
      insert(val: Row | Row[]) {
        mode = 'insert';
        payload = val;
        return builder;
      },
      upsert(val: Row, opts?: { onConflict?: string }) {
        mode = 'upsert';
        payload = val;
        onConflictCols = (opts?.onConflict ?? '').split(',').map((s) => s.trim());
        return builder;
      },
      update(val: Row) {
        mode = 'update';
        payload = val;
        return builder;
      },
      delete() {
        mode = 'delete';
        return builder;
      },
      eq(col: string, val: unknown) {
        filters.push({ op: 'eq', col, val });
        return builder;
      },
      in(col: string, val: unknown[]) {
        filters.push({ op: 'in', col, val });
        return builder;
      },
      gte(col: string, val: unknown) {
        filters.push({ op: 'gte', col, val });
        return builder;
      },
      order(col: string, opts?: { ascending?: boolean }) {
        orders.push({ col, asc: opts?.ascending !== false });
        return builder;
      },
      limit(n: number) {
        limitNum = n;
        return builder;
      },
      async maybeSingle() {
        const res = await run();
        return { data: res.data?.[0] ?? null, error: res.error };
      },
      async single() {
        const res = await run();
        return { data: res.data?.[0] ?? null, error: res.error };
      },
      then(onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) {
        return run().then(onFulfilled, onRejected);
      },
    };

    return builder;
  }

  return {
    state,
    client: {
      from: (table: keyof MockSessionDb) => makeQuery(table),
    } as unknown as SessionAdminClient & LearningAdminClient,
  };
}

const STUDENT_1 = '11111111-1111-4111-8111-111111111111';
const STUDENT_2 = '22222222-2222-4222-8222-222222222222';
const UNIT_ID = '33333333-3333-4333-8333-333333333333';
const MAT_ID = '44444444-4444-4444-8444-444444444401';
const QUIZ_ID = '44444444-4444-4444-8444-444444444402';
const Q1 = '55555555-5555-4555-8555-555555555501';
const Q2 = '55555555-5555-4555-8555-555555555502';
const Q3 = '55555555-5555-4555-8555-555555555503';
const Q4 = '55555555-5555-4555-8555-555555555504';
const O1_OK = '66666666-6666-4666-8666-666666666601';
const O1_BAD = '66666666-6666-4666-8666-666666666602';

function buildFixtureDb() {
  return createMockSessionClient({
    app_settings: [{ key: 'session_size', value: 8 }],
    units: [
      {
        id: UNIT_ID,
        code: 'X-01',
        grade: 10,
        title: 'Eksponen',
        summary: 'Sifat pangkat',
        learning_objectives: ['Memahami sifat eksponen'],
        est_minutes: 30,
        sort_order: 1,
        status: 'published',
      },
    ],
    activities: [
      {
        id: MAT_ID,
        unit_id: UNIT_ID,
        kind: 'MAT',
        level: null,
        subunit_code: 'X-01.01',
        title: 'Materi Dasar',
        sort_order: 1,
        est_minutes: 10,
        content_json: {
          version: 1,
          blocks: [{ type: 'paragraph', children: [{ type: 'text', text: 'Pangkat dasar' }] }],
        },
        video_url: null,
        status: 'published',
      },
      {
        id: QUIZ_ID,
        unit_id: UNIT_ID,
        kind: 'QUIZ',
        level: 'MST',
        subunit_code: null,
        title: 'Tantangan Mastery',
        sort_order: 2,
        est_minutes: 20,
        content_json: null,
        video_url: null,
        status: 'published',
      },
    ],
    questions: [
      {
        id: Q1,
        unit_id: UNIT_ID,
        activity_id: QUIZ_ID,
        level: 'MST',
        type: 'mcq',
        stem_json: {
          version: 1,
          blocks: [{ type: 'paragraph', children: [{ type: 'text', text: '2^3 = ?' }] }],
        },
        max_points: 1,
        partial_credit: false,
        shuffle_options: true,
        sort_order: 1,
        status: 'published',
      },
      {
        id: Q2,
        unit_id: UNIT_ID,
        activity_id: QUIZ_ID,
        level: 'MST',
        type: 'short_answer',
        stem_json: {
          version: 1,
          blocks: [{ type: 'paragraph', children: [{ type: 'text', text: 'Isi x dan y' }] }],
        },
        max_points: 1,
        partial_credit: false,
        shuffle_options: false,
        sort_order: 2,
        status: 'published',
      },
      {
        id: Q3,
        unit_id: UNIT_ID,
        activity_id: QUIZ_ID,
        level: 'MST',
        type: 'essay',
        stem_json: {
          version: 1,
          blocks: [{ type: 'paragraph', children: [{ type: 'text', text: 'Jelaskan alasanmu' }] }],
        },
        max_points: 3,
        partial_credit: false,
        shuffle_options: false,
        sort_order: 3,
        status: 'published',
      },
    ],
    question_options: [
      {
        id: O1_OK,
        question_id: Q1,
        sort_order: 1,
        content_json: { children: [{ type: 'text', text: '8' }] },
      },
      {
        id: O1_BAD,
        question_id: Q1,
        sort_order: 2,
        content_json: { children: [{ type: 'text', text: '6' }] },
      },
    ],
    question_keys: [
      {
        question_id: Q1,
        correct_option_ids: [O1_OK],
        answer_spec: null,
        option_meta: {
          [O1_BAD]: {
            error_type: 'calculation',
            feedback: 'SECRETSHOULDNOTLEAK_FEEDBACK: kamu mengalikan 2 dengan 3.',
          },
        },
        explanation_json: {
          version: 1,
          blocks: [
            {
              type: 'paragraph',
              children: [{ type: 'text', text: 'SECRETSHOULDNOTLEAK_EXPL: 2*2*2 = 8.' }],
            },
          ],
        },
        rubric_json: null,
      },
      {
        question_id: Q2,
        correct_option_ids: null,
        answer_spec: {
          fields: [
            { label: 'x', answer_type: 'number', accepted: ['SECRETSHOULDNOTLEAK_NUM', '0.5'] },
            {
              label: 'y',
              answer_type: 'expression',
              accepted: ['log_2(8)'],
            },
          ],
        },
        option_meta: null,
        explanation_json: {
          version: 1,
          blocks: [
            {
              type: 'paragraph',
              children: [{ type: 'text', text: 'SECRETSHOULDNOTLEAK_SHORT_EXPL' }],
            },
          ],
        },
        rubric_json: null,
      },
      {
        question_id: Q3,
        correct_option_ids: null,
        answer_spec: null,
        option_meta: null,
        explanation_json: null,
        rubric_json: { levels: [{ score: 3, criteria: 'SECRETSHOULDNOTLEAK_RUBRIC' }] },
      },
    ],
  });
}

describe('Session flows & zero key leakage (M4, FR-GRD-1..4)', () => {
  it('never leaks keys, accepted answers, feedback, rubric, or explanations before a question is answered', async () => {
    const db = buildFixtureDb();

    const started = await startOrResumeQuizSession(db.client, STUDENT_1, {
      activityId: QUIZ_ID,
    });
    expect(started.ok).toBe(true);
    if (!started.ok) return;

    const serialized = JSON.stringify(started.data);
    expect(serialized).not.toContain('correct_option_ids');
    expect(serialized).not.toContain('correctOptionIds');
    expect(serialized).not.toContain('answer_spec');
    expect(serialized).not.toContain('accepted');
    expect(serialized).not.toContain('tolerance');
    expect(serialized).not.toContain('option_meta');
    expect(serialized).not.toContain('rubric_json');
    expect(serialized).not.toContain('SECRETSHOULDNOTLEAK');

    // Short answer fields only contain label, answerType, numericFormat
    const shortQ = started.data.questions.find((q) => q.type === 'short_answer');
    expect(shortQ?.fields).toEqual([
      { label: 'x', answerType: 'number', numericFormat: 'any' },
      { label: 'y', answerType: 'expression', numericFormat: 'any' },
    ]);
  });

  it('caps session questions to session_size from app_settings', async () => {
    const db = buildFixtureDb();
    db.state.app_settings = [{ key: 'session_size', value: 2 }];
    db.state.questions.push({
      id: Q4,
      unit_id: UNIT_ID,
      activity_id: QUIZ_ID,
      level: 'MST',
      type: 'mcq',
      stem_json: {
        version: 1,
        blocks: [{ type: 'paragraph', children: [{ type: 'text', text: 'Extra' }] }],
      },
      max_points: 1,
      partial_credit: false,
      shuffle_options: false,
      sort_order: 4,
      status: 'published',
    });

    const started = await startOrResumeQuizSession(db.client, STUDENT_1, { activityId: QUIZ_ID });
    expect(started.ok).toBe(true);
    if (started.ok) {
      expect(started.data.totalQuestions).toBe(2);
    }
  });

  it('resumes in_progress session at first unanswered question and supports forceNew (abandoned)', async () => {
    const db = buildFixtureDb();

    const s1 = await startOrResumeQuizSession(db.client, STUDENT_1, { activityId: QUIZ_ID });
    expect(s1.ok).toBe(true);
    if (!s1.ok) return;

    const firstQ = s1.data.questions[0]!;
    const ansRes = await submitQuestionAnswer(db.client, STUDENT_1, {
      attemptId: s1.data.attemptId,
      questionId: firstQ.id,
      response:
        firstQ.type === 'mcq'
          ? { type: 'mcq', selectedOptionId: O1_OK }
          : firstQ.type === 'short_answer'
            ? { type: 'short_answer', values: ['1/2', 'log_(2)(8)'] }
            : { type: 'essay', text: 'Penalaran' },
    });
    expect(ansRes.ok).toBe(true);

    // Resume automatically lands on index 1 and keeps only answered question revealed
    const resumed = await startOrResumeQuizSession(db.client, STUDENT_1, { activityId: QUIZ_ID });
    expect(resumed.ok).toBe(true);
    if (!resumed.ok) return;
    expect(resumed.data.attemptId).toBe(s1.data.attemptId);
    expect(resumed.data.resumed).toBe(true);
    expect(resumed.data.currentIndex).toBe(1);
    expect(resumed.data.questions[0]?.answered).not.toBeNull();
    expect(resumed.data.questions[1]?.answered).toBeNull();
    expect(resumed.data.questions[2]?.answered).toBeNull();

    // Unanswered questions in resumed payload still have zero leakage
    const unansweredOnly = JSON.stringify(resumed.data.questions.slice(1));
    expect(unansweredOnly).not.toContain('SECRETSHOULDNOTLEAK');

    // forceNew marks old attempt as abandoned and creates a new attempt
    const restarted = await startOrResumeQuizSession(db.client, STUDENT_1, {
      activityId: QUIZ_ID,
      forceNew: true,
    });
    expect(restarted.ok).toBe(true);
    if (!restarted.ok) return;
    expect(restarted.data.attemptId).not.toBe(s1.data.attemptId);
    expect(restarted.data.resumed).toBe(false);
    const oldAttempt = db.state.attempts.find((a) => a.id === s1.data.attemptId);
    expect(oldAttempt?.status).toBe('abandoned');
  });

  it('prevents re-answering a locked question, isolates students, and excludes essay from scorePct', async () => {
    const db = buildFixtureDb();

    const started = await startOrResumeQuizSession(db.client, STUDENT_1, { activityId: QUIZ_ID });
    expect(started.ok).toBe(true);
    if (!started.ok) return;

    // Student 2 cannot submit or finish Student 1 attempt
    const intruder = await submitQuestionAnswer(db.client, STUDENT_2, {
      attemptId: started.data.attemptId,
      questionId: Q1,
      response: { type: 'mcq', selectedOptionId: O1_OK },
    });
    expect(intruder.ok).toBe(false);

    // Answer Q1 wrong (gets optionFeedback & explanation), Q2 right, Q3 essay
    const r1 = await submitQuestionAnswer(db.client, STUDENT_1, {
      attemptId: started.data.attemptId,
      questionId: Q1,
      response: { type: 'mcq', selectedOptionId: O1_BAD },
    });
    expect(r1.ok).toBe(true);
    if (r1.ok) {
      expect(r1.data.outcome).toBe('incorrect');
      expect(r1.data.optionFeedback).toContain('mengalikan 2 dengan 3');
      expect(r1.data.correctOptionIds).toEqual([O1_OK]);
    }

    // Re-answering Q1 is blocked
    const dup = await submitQuestionAnswer(db.client, STUDENT_1, {
      attemptId: started.data.attemptId,
      questionId: Q1,
      response: { type: 'mcq', selectedOptionId: O1_OK },
    });
    expect(dup.ok).toBe(false);

    // Finishing early before all questions answered is blocked
    const earlyFinish = await finishQuizSession(db.client, STUDENT_1, {
      attemptId: started.data.attemptId,
    });
    expect(earlyFinish.ok).toBe(false);

    const r2 = await submitQuestionAnswer(db.client, STUDENT_1, {
      attemptId: started.data.attemptId,
      questionId: Q2,
      response: { type: 'short_answer', values: ['1/2', 'log_(2)(8)'] },
    });
    expect(r2.ok).toBe(true);
    if (r2.ok) expect(r2.data.outcome).toBe('correct');

    const r3 = await submitQuestionAnswer(db.client, STUDENT_1, {
      attemptId: started.data.attemptId,
      questionId: Q3,
      response: { type: 'essay', text: 'Karena fungsi eksponen selalu positif.' },
    });
    expect(r3.ok).toBe(true);
    if (r3.ok) {
      expect(r3.data.outcome).toBe('pending_review');
      expect(r3.data.allAnswered).toBe(true);
    }

    const finished = await finishQuizSession(db.client, STUDENT_1, {
      attemptId: started.data.attemptId,
    });
    expect(finished.ok).toBe(true);
    if (!finished.ok) return;

    // 1 of 2 automatic questions correct -> 50% (essay does NOT dilute denominator)
    expect(finished.data.scorePoints).toBe(1);
    expect(finished.data.maxPoints).toBe(2);
    expect(finished.data.scorePct).toBe(50);
    expect(finished.data.pendingEssayCount).toBe(1);
    expect(finished.data.questionsToReview).toHaveLength(1);
    expect(finished.data.questionsToReview[0]?.questionId).toBe(Q1);
  });

  it('tracks content activity completion (FR-LRN-3) and lists units cleanly for S1/S2', async () => {
    const db = buildFixtureDb();

    const completed = await completeContentActivity(db.client, STUDENT_1, MAT_ID);
    expect(completed).toEqual({
      ok: true,
      unitCode: 'X-01',
      nextActivityId: QUIZ_ID,
    });

    const list = await listPublishedUnitsForStudent(db.client, STUDENT_1);
    expect(list.units).toHaveLength(1);
    expect(list.units[0]?.code).toBe('X-01');

    const detail = await getStudentUnitDetailByCode(db.client, STUDENT_1, 'x-01');
    expect(detail).not.toBeNull();
    expect(detail?.activities[0]?.completed).toBe(true);
    expect(detail?.nextActivityId).toBe(QUIZ_ID);
  });
});
