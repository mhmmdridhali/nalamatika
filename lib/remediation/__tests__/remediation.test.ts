import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { computeRemediationQueue } from '../queue';
import {
  abandonRemediationSession,
  finishRemediationSession,
  getStudentRemediationBadge,
  getStudentRemediationOverview,
  startOrResumeRemediationSession,
  submitRemediationAnswer,
  type RemediationAdminClient,
} from '@/lib/server/remediation-service';

type Row = Record<string, unknown>;

interface MockRemediationDb {
  app_settings: Row[];
  units: Row[];
  activities: Row[];
  questions: Row[];
  question_options: Row[];
  question_keys: Row[];
  attempts: Row[];
  attempt_answers: Row[];
  unit_level_progress: Row[];
  remediation_sessions: Row[];
  remediation_answers: Row[];
  xp_events: Row[];
  study_days: Row[];
}

function createMockRemediationClient(initial?: Partial<MockRemediationDb>) {
  const state: MockRemediationDb = {
    app_settings: [
      { key: 'session_size', value: 8 },
      { key: 'mastery_threshold', value: 70 },
      { key: 'timezone', value: 'Asia/Makassar' },
      {
        key: 'xp_rewards',
        value: {
          correct_answer: 10,
          material_completed: 5,
          session_completed: 20,
          level_achieved: 50,
        },
      },
    ],
    units: [],
    activities: [],
    questions: [],
    question_options: [],
    question_keys: [],
    attempts: [],
    attempt_answers: [],
    unit_level_progress: [],
    remediation_sessions: [],
    remediation_answers: [],
    xp_events: [],
    study_days: [],
    ...initial,
  };

  let seq = 1;
  const nextUuid = () => `aaaaaaaa-aaaa-4aaa-8aaa-${String(seq++).padStart(12, '0')}`;

  function matches(
    row: Row,
    filters: Array<{ op: 'eq' | 'neq' | 'in' | 'gte'; col: string; val: unknown }>,
  ) {
    return filters.every((f) => {
      if (f.op === 'eq') return row[f.col] === f.val;
      if (f.op === 'neq') return row[f.col] !== f.val;
      if (f.op === 'in') return Array.isArray(f.val) && f.val.includes(row[f.col]);
      if (f.op === 'gte') return String(row[f.col] ?? '') >= String(f.val ?? '');
      return false;
    });
  }

  function makeQuery(table: keyof MockRemediationDb) {
    const filters: Array<{ op: 'eq' | 'neq' | 'in' | 'gte'; col: string; val: unknown }> = [];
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

      if (mode === 'upsert' && payload) {
        const items = Array.isArray(payload) ? payload : [payload];
        const upserted: Row[] = [];
        for (const item of items) {
          const existingIdx = rows.findIndex((r) =>
            onConflictCols.every((col) => r[col] === item[col]),
          );
          if (existingIdx >= 0) {
            Object.assign(rows[existingIdx]!, item);
            upserted.push({ ...rows[existingIdx]! });
          } else {
            const newRow = {
              id: (item.id as string | undefined) ?? nextUuid(),
              created_at: new Date().toISOString(),
              ...item,
            };
            rows.push(newRow);
            upserted.push({ ...newRow });
          }
        }
        return { data: upserted, error: null };
      }

      if (mode === 'insert' && payload) {
        const items = Array.isArray(payload) ? payload : [payload];
        const inserted: Row[] = [];
        for (const item of items) {
          if (
            table === 'remediation_sessions' &&
            item.status === 'in_progress' &&
            rows.some((r) => r.student_id === item.student_id && r.status === 'in_progress')
          ) {
            return { data: null, error: { code: '23505', message: 'duplicate in_progress' } };
          }
          if (
            table === 'remediation_answers' &&
            rows.some((r) => r.session_id === item.session_id && r.question_id === item.question_id)
          ) {
            return { data: null, error: { code: '23505', message: 'duplicate answer' } };
          }
          if (
            table === 'xp_events' &&
            rows.some(
              (r) =>
                r.student_id === item.student_id &&
                r.kind === item.kind &&
                r.ref_id === item.ref_id,
            )
          ) {
            return { data: null, error: { code: '23505', message: 'duplicate xp' } };
          }
          const newRow = {
            id: (item.id as string | undefined) ?? nextUuid(),
            started_at: new Date().toISOString(),
            created_at: new Date().toISOString(),
            ...item,
          };
          rows.push(newRow);
          inserted.push(newRow);
        }
        return { data: inserted, error: null };
      }

      if (mode === 'update' && payload && !Array.isArray(payload)) {
        const updated: Row[] = [];
        for (const row of rows) {
          if (matches(row, filters)) {
            Object.assign(row, payload);
            updated.push({ ...row });
          }
        }
        return { data: updated, error: null };
      }

      if (mode === 'delete') {
        state[table] = rows.filter((r) => !matches(r, filters));
        return { data: [], error: null };
      }

      let result = rows.filter((r) => matches(r, filters)).map((r) => ({ ...r }));
      for (const ord of [...orders].reverse()) {
        result.sort((a, b) => {
          const av = String(a[ord.col] ?? '');
          const bv = String(b[ord.col] ?? '');
          return ord.asc ? av.localeCompare(bv) : bv.localeCompare(av);
        });
      }
      if (limitNum !== null) {
        result = result.slice(0, limitNum);
      }
      return { data: result, error: null };
    };

    const builder: Record<string, unknown> = {
      select() {
        return builder;
      },
      insert(data: Row | Row[]) {
        mode = 'insert';
        payload = data;
        return builder;
      },
      upsert(data: Row | Row[], opts?: { onConflict?: string }) {
        mode = 'upsert';
        payload = data;
        onConflictCols = (opts?.onConflict ?? '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        return builder;
      },
      update(data: Row) {
        mode = 'update';
        payload = data;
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
      neq(col: string, val: unknown) {
        filters.push({ op: 'neq', col, val });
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
        orders.push({ col, asc: opts?.ascending ?? true });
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
      then(
        onFulfilled?: (val: {
          data: Row[] | null;
          error: { code?: string; message: string } | null;
        }) => unknown,
        onRejected?: (err: unknown) => unknown,
      ) {
        return run().then(onFulfilled, onRejected);
      },
    };

    return builder;
  }

  const client = {
    from(table: keyof MockRemediationDb) {
      return makeQuery(table);
    },
  } as unknown as RemediationAdminClient;

  return { client, state };
}

describe('computeRemediationQueue (pure queue builder)', () => {
  it('excludes essays and never-wrong questions, resolves on latest true, and reopens on subsequent wrong', () => {
    const summary = computeRemediationQueue(
      [
        {
          questionId: 'q1',
          unitId: 'u1',
          unitCode: 'X-01',
          unitTitle: 'Eksponen',
          grade: 10,
          level: 'FND',
          type: 'mcq',
        },
        {
          questionId: 'q2',
          unitId: 'u1',
          unitCode: 'X-01',
          unitTitle: 'Eksponen',
          grade: 10,
          level: 'APP',
          type: 'short_answer',
        },
        {
          questionId: 'q3',
          unitId: 'u2',
          unitCode: 'X-02',
          unitTitle: 'Logaritma',
          grade: 10,
          level: 'FND',
          type: 'mcq_complex',
        },
        {
          questionId: 'q4',
          unitId: 'u2',
          unitCode: 'X-02',
          unitTitle: 'Logaritma',
          grade: 10,
          level: 'MST',
          type: 'essay',
        },
      ],
      [
        // q1: wrong twice in attempts, then corrected in remediation -> resolved
        {
          questionId: 'q1',
          isCorrect: false,
          answeredAt: '2026-12-01T10:00:00Z',
          source: 'attempt',
        },
        {
          questionId: 'q1',
          isCorrect: false,
          answeredAt: '2026-12-02T10:00:00Z',
          source: 'attempt',
        },
        {
          questionId: 'q1',
          isCorrect: true,
          answeredAt: '2026-12-03T10:00:00Z',
          source: 'remediation',
        },
        // q2: answered right once, then wrong later -> unresolved
        {
          questionId: 'q2',
          isCorrect: true,
          answeredAt: '2026-12-01T10:00:00Z',
          source: 'attempt',
        },
        {
          questionId: 'q2',
          isCorrect: false,
          answeredAt: '2026-12-04T10:00:00Z',
          source: 'attempt',
        },
        // q3: wrong twice -> unresolved, higher wrongCount than q2
        {
          questionId: 'q3',
          isCorrect: false,
          answeredAt: '2026-12-01T11:00:00Z',
          source: 'attempt',
        },
        {
          questionId: 'q3',
          isCorrect: false,
          answeredAt: '2026-12-02T11:00:00Z',
          source: 'remediation',
        },
        // q4: essay wrong -> must be excluded
        {
          questionId: 'q4',
          isCorrect: false,
          answeredAt: '2026-12-01T12:00:00Z',
          source: 'attempt',
        },
      ],
    );

    expect(summary.totalUnresolved).toBe(2);
    expect(summary.totalResolved).toBe(1);
    expect(summary.unresolved.map((q) => q.questionId)).toEqual(['q3', 'q2']);
    expect(summary.resolved.map((q) => q.questionId)).toEqual(['q1']);
    expect(summary.unitBuckets).toEqual([
      {
        unitId: 'u1',
        unitCode: 'X-01',
        unitTitle: 'Eksponen',
        grade: 10,
        unresolvedCount: 1,
        resolvedCount: 1,
      },
      {
        unitId: 'u2',
        unitCode: 'X-02',
        unitTitle: 'Logaritma',
        grade: 10,
        unresolvedCount: 1,
        resolvedCount: 0,
      },
    ]);
  });
});

describe('remediation-service integration & anti-leakage / anti-farming', () => {
  function seedBaseDb() {
    const unitId = '10000000-0000-4000-8000-000000000001';
    const actId = '20000000-0000-4000-8000-000000000001';
    const qMcq = '30000000-0000-4000-8000-000000000001';
    const qShort = '30000000-0000-4000-8000-000000000002';
    const qEssay = '30000000-0000-4000-8000-000000000003';
    const optRight = '40000000-0000-4000-8000-000000000001';
    const optWrong = '40000000-0000-4000-8000-000000000002';
    const studentId = '50000000-0000-4000-8000-000000000001';
    const attemptId = '60000000-0000-4000-8000-000000000001';

    const { client, state } = createMockRemediationClient({
      units: [
        { id: unitId, code: 'X-01', grade: 10, title: 'Bilangan Berpangkat', status: 'published' },
      ],
      activities: [{ id: actId, unit_id: unitId, kind: 'QUIZ', status: 'published' }],
      questions: [
        {
          id: qMcq,
          unit_id: unitId,
          activity_id: actId,
          level: 'FND',
          type: 'mcq',
          stem_json: {
            version: 1,
            blocks: [{ type: 'paragraph', children: [{ type: 'text', text: '2^3 = ?' }] }],
          },
          max_points: 1,
          partial_credit: false,
          shuffle_options: false,
          status: 'published',
        },
        {
          id: qShort,
          unit_id: unitId,
          activity_id: actId,
          level: 'APP',
          type: 'short_answer',
          stem_json: {
            version: 1,
            blocks: [{ type: 'paragraph', children: [{ type: 'text', text: 'Nilai 5^2?' }] }],
          },
          max_points: 1,
          partial_credit: false,
          shuffle_options: false,
          status: 'published',
        },
        {
          id: qEssay,
          unit_id: unitId,
          activity_id: actId,
          level: 'MST',
          type: 'essay',
          stem_json: {
            version: 1,
            blocks: [{ type: 'paragraph', children: [{ type: 'text', text: 'Jelaskan!' }] }],
          },
          max_points: 3,
          partial_credit: false,
          shuffle_options: false,
          status: 'published',
        },
      ],
      question_options: [
        {
          id: optRight,
          question_id: qMcq,
          sort_order: 1,
          content_json: { children: [{ type: 'text', text: '8' }] },
        },
        {
          id: optWrong,
          question_id: qMcq,
          sort_order: 2,
          content_json: { children: [{ type: 'text', text: '6' }] },
        },
      ],
      question_keys: [
        {
          question_id: qMcq,
          correct_option_ids: [optRight],
          answer_spec: null,
          option_meta: { [optWrong]: { feedback: 'Hitung 2 kali 2 kali 2.' } },
          explanation_json: {
            version: 1,
            blocks: [
              { type: 'paragraph', children: [{ type: 'text', text: 'RAHASIA_PENJELASAN_MCQ' }] },
            ],
          },
        },
        {
          question_id: qShort,
          correct_option_ids: [],
          answer_spec: {
            fields: [
              {
                label: 'Nilai',
                answer_type: 'number',
                numeric_format: 'integer',
                accepted: ['25'],
                tolerance: 0,
              },
            ],
          },
          option_meta: null,
          explanation_json: {
            version: 1,
            blocks: [
              { type: 'paragraph', children: [{ type: 'text', text: 'RAHASIA_PENJELASAN_SHORT' }] },
            ],
          },
        },
      ],
      attempts: [{ id: attemptId, student_id: studentId, unit_id: unitId, score_pct: 0 }],
      attempt_answers: [
        {
          id: '70000000-0000-4000-8000-000000000001',
          attempt_id: attemptId,
          question_id: qMcq,
          is_correct: false,
          answered_at: new Date(Date.now() - 86_400_000).toISOString(),
        },
        {
          id: '70000000-0000-4000-8000-000000000002',
          attempt_id: attemptId,
          question_id: qShort,
          is_correct: false,
          answered_at: new Date(Date.now() - 86_340_000).toISOString(),
        },
        {
          id: '70000000-0000-4000-8000-000000000003',
          attempt_id: attemptId,
          question_id: qEssay,
          is_correct: false,
          answered_at: new Date(Date.now() - 86_280_000).toISOString(),
        },
      ],
      unit_level_progress: [
        {
          student_id: studentId,
          unit_id: unitId,
          level: 'FND',
          best_score_pct: 50,
          last_score_pct: 50,
          attempts_count: 1,
          status: 'in_progress',
        },
      ],
    });

    return { client, state, unitId, qMcq, qShort, optRight, optWrong, studentId, attemptId };
  }

  it('leaks zero keys before answering, resolves questions, awards idempotent XP, and leaves Mastery untouched', async () => {
    const { client, state, qMcq, qShort, optRight, optWrong, studentId, attemptId } = seedBaseDb();

    const badgeBefore = await getStudentRemediationBadge(client, studentId);
    expect(badgeBefore).toEqual({
      unresolvedCount: 2,
      resolvedCount: 0,
      hasActiveSession: false,
      topUnitCode: 'X-01',
      topUnitTitle: 'Bilangan Berpangkat',
    });

    const started = await startOrResumeRemediationSession(client, studentId, { unitCode: 'X-01' });
    expect(started.ok).toBe(true);
    if (!started.ok) return;

    const payloadJson = JSON.stringify(started.data);
    expect(payloadJson).not.toContain('RAHASIA_PENJELASAN_MCQ');
    expect(payloadJson).not.toContain('RAHASIA_PENJELASAN_SHORT');
    expect(payloadJson).not.toContain('correctOptionIds');
    expect(payloadJson).not.toContain('correct_option_ids');
    expect(payloadJson).not.toContain('Hitung 2 kali 2 kali 2.');
    // Ensure safe fields keep label but strip accepted: ['25']!
    expect(payloadJson).not.toContain('"25"');
    expect(started.data.questions).toHaveLength(2);

    // Resuming returns the exact same session
    const resumed = await startOrResumeRemediationSession(client, studentId, {});
    expect(resumed.ok).toBe(true);
    if (!resumed.ok) return;
    expect(resumed.data.sessionId).toBe(started.data.sessionId);
    expect(resumed.data.resumed).toBe(true);

    // Wrong student cannot submit to this session
    const wrongStudent = await submitRemediationAnswer(client, 'other-student', {
      sessionId: started.data.sessionId,
      questionId: qMcq,
      response: { type: 'mcq', selectedOptionId: optRight },
    });
    expect(wrongStudent.ok).toBe(false);

    // Answer qMcq correctly, qShort incorrectly first
    const ans1 = await submitRemediationAnswer(client, studentId, {
      sessionId: started.data.sessionId,
      questionId: qMcq,
      response: { type: 'mcq', selectedOptionId: optRight },
    });
    expect(ans1.ok).toBe(true);
    if (ans1.ok) {
      expect(ans1.data.isCorrect).toBe(true);
      expect(ans1.data.allAnswered).toBe(false);
    }

    // Prevent double submission on same question in same session
    const dupAns1 = await submitRemediationAnswer(client, studentId, {
      sessionId: started.data.sessionId,
      questionId: qMcq,
      response: { type: 'mcq', selectedOptionId: optWrong },
    });
    expect(dupAns1.ok).toBe(false);

    const ans2 = await submitRemediationAnswer(client, studentId, {
      sessionId: started.data.sessionId,
      questionId: qShort,
      response: { type: 'short_answer', values: ['10'] },
    });
    expect(ans2.ok).toBe(true);
    if (ans2.ok) {
      expect(ans2.data.isCorrect).toBe(false);
      expect(ans2.data.allAnswered).toBe(true);
    }

    const fin1 = await finishRemediationSession(client, studentId, {
      sessionId: started.data.sessionId,
    });
    expect(fin1.ok).toBe(true);
    if (!fin1.ok) return;

    expect(fin1.data.resolvedCount).toBe(1);
    expect(fin1.data.stillWrongCount).toBe(1);
    expect(fin1.data.remainingUnresolvedCount).toBe(1);
    expect(fin1.data.xpEarned).toBe(5); // half of 10 = 5 for 1 resolved question
    expect(fin1.data.questionsToReview).toHaveLength(1);
    expect(fin1.data.questionsToReview[0]!.questionId).toBe(qShort);

    // Mastery & attempt scores are completely untouched
    expect(state.attempts[0]!.score_pct).toBe(0);
    expect(state.unit_level_progress[0]!.best_score_pct).toBe(50);
    expect(state.unit_level_progress[0]!.status).toBe('in_progress');
    expect(state.study_days).toHaveLength(1);

    // Start second remediation session for remaining question qShort and solve it
    const started2 = await startOrResumeRemediationSession(client, studentId, {});
    expect(started2.ok).toBe(true);
    if (!started2.ok) return;
    expect(started2.data.questions.map((q) => q.id)).toEqual([qShort]);

    await submitRemediationAnswer(client, studentId, {
      sessionId: started2.data.sessionId,
      questionId: qShort,
      response: { type: 'short_answer', values: ['25'] },
    });
    const fin2 = await finishRemediationSession(client, studentId, {
      sessionId: started2.data.sessionId,
    });
    expect(fin2.ok).toBe(true);
    if (!fin2.ok) return;
    expect(fin2.data.resolvedCount).toBe(1);
    expect(fin2.data.remainingUnresolvedCount).toBe(0);
    expect(fin2.data.xpEarned).toBe(5);

    const overviewAfter = await getStudentRemediationOverview(client, studentId);
    expect(overviewAfter.totalUnresolved).toBe(0);
    expect(overviewAfter.totalResolved).toBe(2);

    // Verify anti-farming: if qMcq is missed again later in an attempt & re-remediated, XP is NOT awarded twice!
    state.attempt_answers.push({
      id: '70000000-0000-4000-8000-000000000099',
      attempt_id: attemptId,
      question_id: qMcq,
      is_correct: false,
      answered_at: new Date(Date.now() + 60_000).toISOString(),
    });
    const started3 = await startOrResumeRemediationSession(client, studentId, {});
    expect(started3.ok).toBe(true);
    if (!started3.ok) return;

    await submitRemediationAnswer(client, studentId, {
      sessionId: started3.data.sessionId,
      questionId: qMcq,
      response: { type: 'mcq', selectedOptionId: optRight },
    });
    const fin3 = await finishRemediationSession(client, studentId, {
      sessionId: started3.data.sessionId,
    });
    expect(fin3.ok).toBe(true);
    if (!fin3.ok) return;
    expect(fin3.data.resolvedCount).toBe(1);
    expect(fin3.data.xpEarned).toBe(0); // Idempotent anti-farming!

    const abandonRes = await abandonRemediationSession(client, studentId, {
      sessionId: started3.data.sessionId,
    });
    expect(abandonRes.ok).toBe(true);
  });
});
