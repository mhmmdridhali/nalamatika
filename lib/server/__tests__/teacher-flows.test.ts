import { describe, expect, it, vi } from 'vitest';
import type { AdminSupabaseClient } from '@/lib/server/teacher-service';

vi.mock('server-only', () => ({}));

import {
  getTeacherDashboardData,
  getTeacherStudentDetail,
  reviewStudentEssay,
  saveTeacherNote,
  unlockStudentLevel,
  verifyTeacherStudentAccess,
} from '@/lib/server/teacher-service';

type TableStore = Record<string, Array<Record<string, unknown>>>;

function createMockAdminClient(initialStore: TableStore) {
  const store: TableStore = structuredClone(initialStore);
  const mutations: Array<{ table: string; op: 'insert' | 'update' | 'delete'; payload?: unknown }> =
    [];

  function makeBuilder(table: string) {
    const rows = [...(store[table] ?? [])];
    const filters: Array<(row: Record<string, unknown>) => boolean> = [];
    let pendingOp: 'select' | 'insert' | 'update' | 'delete' = 'select';
    let pendingPayload: Record<string, unknown> | null = null;
    let maxRows: number | null = null;

    function applyFilters(list: Array<Record<string, unknown>>) {
      let out = list.filter((row) => filters.every((fn) => fn(row)));
      if (maxRows !== null) {
        out = out.slice(0, maxRows);
      }
      return out;
    }

    function execute() {
      const targetRows = store[table] ?? [];
      if (pendingOp === 'insert' && pendingPayload) {
        const created = {
          id: `${table}-new-${targetRows.length + 1}`,
          created_at: '2026-11-28T10:00:00Z',
          updated_at: '2026-11-28T10:00:00Z',
          ...pendingPayload,
        };
        targetRows.push(created);
        store[table] = targetRows;
        mutations.push({ table, op: 'insert', payload: pendingPayload });
        return { data: [created], error: null };
      }

      if (pendingOp === 'update' && pendingPayload) {
        const matched = applyFilters(targetRows);
        for (const row of matched) {
          Object.assign(row, pendingPayload);
        }
        mutations.push({ table, op: 'update', payload: pendingPayload });
        return { data: matched, error: null };
      }

      if (pendingOp === 'delete') {
        const matched = new Set(applyFilters(targetRows));
        store[table] = targetRows.filter((row) => !matched.has(row));
        mutations.push({ table, op: 'delete' });
        return { data: Array.from(matched), error: null };
      }

      return { data: applyFilters(rows), error: null };
    }

    const builder = {
      select() {
        return builder;
      },
      insert(payload: Record<string, unknown>) {
        pendingOp = 'insert';
        pendingPayload = payload;
        return builder;
      },
      update(payload: Record<string, unknown>) {
        pendingOp = 'update';
        pendingPayload = payload;
        return builder;
      },
      delete() {
        pendingOp = 'delete';
        return builder;
      },
      eq(col: string, val: unknown) {
        filters.push((row) => row[col] === val);
        return builder;
      },
      in(col: string, vals: unknown[]) {
        filters.push((row) => vals.includes(row[col]));
        return builder;
      },
      gte(col: string, val: unknown) {
        filters.push((row) => String(row[col] ?? '') >= String(val));
        return builder;
      },
      order() {
        return builder;
      },
      limit(n: number) {
        maxRows = n;
        return builder;
      },
      async maybeSingle() {
        const res = execute();
        return { data: res.data[0] ?? null, error: res.error };
      },
      async single() {
        const res = execute();
        return { data: res.data[0] ?? null, error: res.error };
      },
      then<TResult1 = { data: Array<Record<string, unknown>>; error: null }>(
        onfulfilled?:
          ((value: { data: Array<Record<string, unknown>>; error: null }) => TResult1) | null,
      ) {
        const res = execute();
        return Promise.resolve(res).then(onfulfilled ?? undefined);
      },
    };

    void rows;
    return builder;
  }

  const client = {
    from(table: string) {
      return makeBuilder(table);
    },
  } as unknown as AdminSupabaseClient;

  return { client, store, mutations };
}

const TEACHER_1_ID = '11111111-1111-4111-8111-111111111111';
const TEACHER_2_ID = '22222222-2222-4222-8222-222222222222';
const SUPERADMIN_ID = '33333333-3333-4333-8333-333333333333';
const STUDENT_ID = '44444444-4444-4444-8444-444444444444';
const UNIT_ID = '55555555-5555-4555-8555-555555555555';
const ATTEMPT_ID = '66666666-6666-4666-8666-666666666666';
const QUESTION_ESSAY_ID = '77777777-7777-4777-8777-777777777777';
const ANSWER_ESSAY_ID = '88888888-8888-4888-8888-888888888888';

function buildFixtureStore(): TableStore {
  return {
    app_settings: [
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
    profiles: [
      {
        id: TEACHER_1_ID,
        full_name: 'Guru Satu',
        role: 'teacher',
        is_active: true,
      },
      {
        id: TEACHER_2_ID,
        full_name: 'Guru Dua',
        role: 'teacher',
        is_active: true,
      },
      {
        id: SUPERADMIN_ID,
        full_name: 'Admin Utama',
        role: 'superadmin',
        is_active: true,
      },
      {
        id: STUDENT_ID,
        full_name: 'Rina Putri',
        role: 'student',
        is_active: true,
      },
    ],
    teacher_students: [
      {
        id: 'link-1',
        teacher_id: TEACHER_1_ID,
        student_id: STUDENT_ID,
        status: 'active',
        joined_at: '2026-11-01T00:00:00Z',
      },
    ],
    units: [
      {
        id: UNIT_ID,
        code: 'X-01',
        title: 'Eksponen',
        grade: 10,
        sort_order: 1,
        track: 'REG',
        status: 'published',
      },
    ],
    unit_level_progress: [
      {
        unit_id: UNIT_ID,
        student_id: STUDENT_ID,
        level: 'FND',
        status: 'achieved',
        best_score_pct: 80,
        last_score_pct: 80,
        attempts_count: 1,
        achieved_at: '2026-11-27T08:00:00Z',
      },
    ],
    level_unlocks: [],
    study_days: [{ student_id: STUDENT_ID, day: '2026-11-27' }],
    xp_events: [{ student_id: STUDENT_ID, amount: 90, created_at: '2026-11-27T08:00:00Z' }],
    attempts: [
      {
        id: ATTEMPT_ID,
        student_id: STUDENT_ID,
        unit_id: UNIT_ID,
        level: 'FND',
        status: 'finished',
        score_pct: 80,
        score_points: 4,
        max_points: 5,
        started_at: '2026-11-27T07:50:00Z',
        finished_at: '2026-11-27T08:00:00Z',
      },
    ],
    attempt_answers: [
      {
        id: ANSWER_ESSAY_ID,
        attempt_id: ATTEMPT_ID,
        question_id: QUESTION_ESSAY_ID,
        response: { type: 'essay', text: 'Karena a^n / a^n = 1.' },
        is_correct: null,
        review_status: 'pending',
        review_score: null,
        review_comment: null,
        reviewer_id: null,
        updated_at: '2026-11-27T08:00:00Z',
      },
    ],
    questions: [
      {
        id: QUESTION_ESSAY_ID,
        type: 'essay',
        stem_json: {
          version: 1,
          blocks: [
            { type: 'paragraph', children: [{ type: 'text', text: 'Jelaskan mengapa 2^0 = 1.' }] },
          ],
        },
        tags: ['eksponen-nol'],
      },
    ],
    question_keys: [
      {
        question_id: QUESTION_ESSAY_ID,
        rubric_json: {
          levels: [
            { score: 1, criteria: 'Belum tepat' },
            { score: 2, criteria: 'Cukup' },
            { score: 3, criteria: 'Lengkap' },
          ],
        },
      },
    ],
    recommendations: [],
    teacher_notes: [
      {
        id: 'note-1',
        teacher_id: TEACHER_1_ID,
        student_id: STUDENT_ID,
        body: 'Catatan sangat rahasia milik Guru Satu.',
        created_at: '2026-11-27T09:00:00Z',
        updated_at: '2026-11-27T09:00:00Z',
      },
    ],
    report_exports: [],
    report_comments: [],
    audit_log: [],
  };
}

describe('teacher-service access control, essay rubric isolation, and private notes', () => {
  it('blocks another teacher from reading student access and protects teacher_notes from superadmin', async () => {
    const { client } = createMockAdminClient(buildFixtureStore());

    const crossTeacher = await verifyTeacherStudentAccess({
      adminClient: client,
      actor: { id: TEACHER_2_ID, role: 'teacher', isActive: true },
      studentId: STUDENT_ID,
    });
    expect(crossTeacher).toMatchObject({ ok: false, status: 403 });

    const ownerDetail = await getTeacherStudentDetail({
      adminClient: client,
      actor: { id: TEACHER_1_ID, role: 'teacher', isActive: true },
      studentId: STUDENT_ID,
    });
    expect(ownerDetail.ok).toBe(true);
    if (ownerDetail.ok) {
      expect(ownerDetail.data.canViewPrivateNotes).toBe(true);
      expect(ownerDetail.data.teacherNotes).toHaveLength(1);
    }

    const adminDetail = await getTeacherStudentDetail({
      adminClient: client,
      actor: { id: SUPERADMIN_ID, role: 'superadmin', isActive: true },
      studentId: STUDENT_ID,
    });
    expect(adminDetail.ok).toBe(true);
    if (adminDetail.ok) {
      expect(adminDetail.data.canViewPrivateNotes).toBe(false);
      expect(adminDetail.data.teacherNotes).toEqual([]);
    }

    const adminWriteNote = await saveTeacherNote({
      adminClient: client,
      actor: { id: SUPERADMIN_ID, role: 'superadmin', isActive: true },
      studentId: STUDENT_ID,
      body: 'Admin tidak boleh menulis catatan pribadi.',
    });
    expect(adminWriteNote).toMatchObject({ ok: false, status: 403 });
  });

  it('grades essay rubric 1..3 without ever altering attempts.score_pct or unit_level_progress', async () => {
    const { client, store, mutations } = createMockAdminClient(buildFixtureStore());

    const result = await reviewStudentEssay({
      adminClient: client,
      actor: { id: TEACHER_1_ID, role: 'teacher', isActive: true },
      studentId: STUDENT_ID,
      answerId: ANSWER_ESSAY_ID,
      reviewScore: 3,
      reviewComment: 'Penjelasan sudah sangat baik dan runtut.',
    });

    expect(result).toEqual({ ok: true, answerId: ANSWER_ESSAY_ID });
    expect(store.attempt_answers?.[0]).toMatchObject({
      id: ANSWER_ESSAY_ID,
      review_status: 'reviewed',
      review_score: 3,
      review_comment: 'Penjelasan sudah sangat baik dan runtut.',
      reviewer_id: TEACHER_1_ID,
    });
    expect(store.attempts?.[0]?.score_pct).toBe(80);
    expect(store.unit_level_progress?.[0]?.best_score_pct).toBe(80);
    expect(
      mutations.some(
        (m) =>
          m.table === 'attempts' || m.table === 'unit_level_progress' || m.table === 'xp_events',
      ),
    ).toBe(false);
  });

  it('prevents manually unlocking FND and allows unlocking ADV for owner teacher', async () => {
    const { client, store } = createMockAdminClient(buildFixtureStore());

    const fndReject = await unlockStudentLevel({
      adminClient: client,
      actor: { id: TEACHER_1_ID, role: 'teacher', isActive: true },
      studentId: STUDENT_ID,
      unitId: UNIT_ID,
      level: 'FND',
    });
    expect(fndReject).toMatchObject({ ok: false, status: 400 });

    const advUnlock = await unlockStudentLevel({
      adminClient: client,
      actor: { id: TEACHER_1_ID, role: 'teacher', isActive: true },
      studentId: STUDENT_ID,
      unitId: UNIT_ID,
      level: 'ADV',
    });
    expect(advUnlock.ok).toBe(true);
    expect(store.level_unlocks).toHaveLength(1);
    expect(store.level_unlocks?.[0]).toMatchObject({
      student_id: STUDENT_ID,
      unit_id: UNIT_ID,
      level: 'ADV',
      unlocked_by: TEACHER_1_ID,
    });
  });

  it('aggregates 7-day activity and Level 1-4 mastery distribution on teacher dashboard (BE-1)', async () => {
    const store = buildFixtureStore();
    store.teacher_settings = [
      {
        teacher_id: TEACHER_1_ID,
        invite_code: 'ABCD1234',
        invite_enabled: true,
        code_rotated_at: '2026-11-20T00:00:00Z',
        can_edit_content: true,
      },
    ];
    const { client } = createMockAdminClient(store);

    const dashboard = await getTeacherDashboardData({
      adminClient: client,
      teacherId: TEACHER_1_ID,
    });

    expect(dashboard.activeStudentsCount).toBe(1);
    expect(dashboard.pendingEssaysCount).toBe(1);
    expect(dashboard.dailyActivity7d).toHaveLength(7);
    expect(dashboard.levelDistribution).toHaveLength(4);
    expect(dashboard.levelDistribution[0]).toMatchObject({
      level: 'FND',
      achievedCount: 1,
      totalSlots: 1,
    });
  });
});
