import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { formatBulkTransitionDescription } from '@/lib/content/status';

import {
  bulkTransitionActivities,
  bulkTransitionUnits,
  createActivity,
  createUnit,
  deleteActivity,
  deleteUnit,
  duplicateUnit,
  listUnitsForTeacher,
  reorderActivitiesByIds,
  reorderUnitsByIds,
  transitionActivityStatus,
  transitionUnitStatus,
  updateActivity,
  updateUnit,
  updateUnitVisibility,
  type ContentActor,
  type ContentAdminClient,
} from '../content-service';
import {
  getPublicPublishedUnitByCode,
  listPublicPublishedUnits,
  type PublicContentClient,
} from '../public-content-service';
import { createQuestion } from '../question-service';
import {
  getStudentUnitDetailByCode,
  listPublishedUnitsForStudent,
  type LearningAdminClient,
} from '../student-learning-service';

type Row = Record<string, unknown>;

interface MockDbState {
  teacher_settings: Row[];
  teacher_students: Row[];
  app_settings: Row[];
  units: Row[];
  unit_prerequisites: Row[];
  activities: Row[];
  questions: Row[];
  question_options: Row[];
  question_keys: Row[];
  unit_level_progress: Row[];
  level_unlocks: Row[];
  recommendations: Row[];
  attempts: Row[];
  xp_events: Row[];
  study_days: Row[];
  activity_progress: Row[];
  audit_log: Row[];
  profiles: Row[];
}

function createMockContentClient(initial?: Partial<MockDbState>) {
  const state: MockDbState = {
    teacher_settings: [],
    teacher_students: [],
    app_settings: [
      { key: 'timezone', value: 'Asia/Makassar' },
      { key: 'mastery_threshold', value: 70 },
    ],
    units: [],
    unit_prerequisites: [],
    activities: [],
    questions: [],
    question_options: [],
    question_keys: [],
    unit_level_progress: [],
    level_unlocks: [],
    recommendations: [],
    attempts: [],
    xp_events: [],
    study_days: [],
    activity_progress: [],
    audit_log: [],
    profiles: [],
    ...initial,
  };

  const queriedTables: string[] = [];
  let seq = 1;
  const nextUuid = () => `00000000-0000-4000-9000-${String(seq++).padStart(12, '0')}`;

  function matches(
    row: Row,
    filters: Array<{ op: 'eq' | 'neq' | 'in'; col: string; val: unknown }>,
  ) {
    return filters.every((f) => {
      if (f.op === 'eq') return row[f.col] === f.val;
      if (f.op === 'neq') return row[f.col] !== f.val;
      if (f.op === 'in') return Array.isArray(f.val) && f.val.includes(row[f.col]);
      return false;
    });
  }

  function makeQuery(table: keyof MockDbState) {
    queriedTables.push(table);
    const filters: Array<{ op: 'eq' | 'neq' | 'in'; col: string; val: unknown }> = [];
    let mode: 'select' | 'insert' | 'update' | 'delete' = 'select';
    let payload: Row | Row[] | null = null;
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
          const copy: Row = {
            id: item.id ?? nextUuid(),
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            ...item,
          };
          rows.push(copy);
          inserted.push(copy);

          // Simulate DB trigger creating 4 QUIZ rows when inserting into units
          if (table === 'units') {
            for (const lvl of ['FND', 'APP', 'ADV', 'MST']) {
              state.activities.push({
                id: nextUuid(),
                unit_id: copy.id,
                kind: 'QUIZ',
                level: lvl,
                title: `Latihan ${lvl}`,
                sort_order: 101,
                est_minutes: 15,
                status: 'draft',
                content_json: null,
                content_schema_version: 1,
                widget_key: null,
                video_url: null,
                subunit_code: null,
                verified_by: null,
                verified_at: null,
              });
            }
          }
        }
        return { data: inserted, error: null };
      }

      if (mode === 'update' && payload && !Array.isArray(payload)) {
        const matched = rows.filter((r) => matches(r, filters));
        for (const row of matched) {
          Object.assign(row, payload);
        }
        return { data: matched, error: null };
      }

      if (mode === 'delete') {
        const kept: Row[] = [];
        const removed: Row[] = [];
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
            const av = String(a[ord.col] ?? '');
            const bv = String(b[ord.col] ?? '');
            if (av !== bv) {
              return ord.asc ? av.localeCompare(bv) : bv.localeCompare(av);
            }
          }
          return 0;
        });
      }
      if (limitNum !== null) {
        result = result.slice(0, limitNum);
      }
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
      neq(col: string, val: unknown) {
        filters.push({ op: 'neq', col, val });
        return builder;
      },
      in(col: string, val: unknown[]) {
        filters.push({ op: 'in', col, val });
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
      then(onFulfilled: (val: unknown) => unknown, onRejected?: (err: unknown) => unknown) {
        return run().then(onFulfilled, onRejected);
      },
    };

    return builder;
  }

  return {
    state,
    queriedTables,
    client: {
      from: (table: keyof MockDbState) => makeQuery(table),
    } as unknown as ContentAdminClient & PublicContentClient & LearningAdminClient,
  };
}

const TEACHER_EDITOR: ContentActor = {
  id: '11111111-1111-4111-8111-111111111111',
  role: 'teacher',
  isActive: true,
};

const TEACHER_READ_ONLY: ContentActor = {
  id: '22222222-2222-4222-8222-222222222222',
  role: 'teacher',
  isActive: true,
};

describe('CMS content service & public isolation (M3)', () => {
  it('enforces can_edit_content permission (D-06)', async () => {
    const db = createMockContentClient({
      teacher_settings: [
        { teacher_id: TEACHER_EDITOR.id, can_edit_content: true },
        { teacher_id: TEACHER_READ_ONLY.id, can_edit_content: false },
      ],
      units: [
        {
          id: 'u1',
          code: 'X-01',
          grade: 10,
          track: 'REG',
          title: 'Eksponen',
          summary: 'Dasar',
          learning_objectives: [],
          est_minutes: 30,
          sort_order: 1,
          status: 'draft',
          is_public: true,
          year_label: null,
        },
      ],
    });

    const denied = await transitionUnitStatus(db.client, TEACHER_READ_ONLY, 'u1', 'verified');
    expect(denied.ok).toBe(false);

    const allowed = await transitionUnitStatus(db.client, TEACHER_EDITOR, 'u1', 'verified');
    expect(allowed.ok).toBe(true);
    expect(db.state.audit_log.some((l) => l.action === 'unit_status_changed')).toBe(true);
  });

  it('enforces draft -> verified -> published and requires >=1 automatic question for QUIZ/MST', async () => {
    const db = createMockContentClient({
      teacher_settings: [{ teacher_id: TEACHER_EDITOR.id, can_edit_content: true }],
      units: [
        {
          id: 'u1',
          code: 'X-02',
          grade: 10,
          track: 'REG',
          title: 'Logaritma',
          summary: '',
          learning_objectives: [],
          est_minutes: 30,
          sort_order: 1,
          status: 'draft',
          is_public: true,
          year_label: null,
        },
      ],
      activities: [
        {
          id: 'quiz-mst-empty',
          unit_id: 'u1',
          kind: 'QUIZ',
          level: 'MST',
          title: 'Mastery',
          sort_order: 104,
          est_minutes: 25,
          status: 'draft',
          content_json: null,
          content_schema_version: 1,
          widget_key: null,
          video_url: null,
          subunit_code: null,
        },
        {
          id: 'quiz-fnd-ok',
          unit_id: 'u1',
          kind: 'QUIZ',
          level: 'FND',
          title: 'Foundation',
          sort_order: 101,
          est_minutes: 15,
          status: 'draft',
          content_json: null,
          content_schema_version: 1,
          widget_key: null,
          video_url: null,
          subunit_code: null,
        },
      ],
      questions: [
        // MST only has an essay question (0 automatic questions -> MUST be blocked!)
        { id: 'q-essay', unit_id: 'u1', activity_id: 'quiz-mst-empty', type: 'essay' },
        // FND has 1 automatic mcq question -> allowed!
        { id: 'q-mcq', unit_id: 'u1', activity_id: 'quiz-fnd-ok', type: 'mcq' },
      ],
    });

    // Cannot jump directly draft -> published
    const jump = await transitionUnitStatus(db.client, TEACHER_EDITOR, 'u1', 'published');
    expect(jump.ok).toBe(false);

    // MST with essay-only cannot be verified
    const mstBlocked = await transitionActivityStatus(
      db.client,
      TEACHER_EDITOR,
      'quiz-mst-empty',
      'verified',
    );
    expect(mstBlocked.ok).toBe(false);

    // FND with automatic question can be verified then published
    const fndVerified = await transitionActivityStatus(
      db.client,
      TEACHER_EDITOR,
      'quiz-fnd-ok',
      'verified',
    );
    expect(fndVerified.ok).toBe(true);
    const fndPublished = await transitionActivityStatus(
      db.client,
      TEACHER_EDITOR,
      'quiz-fnd-ok',
      'published',
    );
    expect(fndPublished.ok).toBe(true);
  });

  it('resets verified/published to draft on substantive edits but preserves status on title-only edit', async () => {
    const db = createMockContentClient({
      teacher_settings: [{ teacher_id: TEACHER_EDITOR.id, can_edit_content: true }],
      units: [
        {
          id: 'u1',
          code: 'X-01',
          grade: 10,
          track: 'REG',
          title: 'Judul Awal',
          summary: 'Ringkasan Awal',
          learning_objectives: ['Tujuan 1'],
          est_minutes: 30,
          sort_order: 1,
          status: 'published',
          is_public: true,
          year_label: null,
          verified_by: TEACHER_EDITOR.id,
          verified_at: '2026-11-28T00:00:00Z',
          published_at: '2026-11-28T00:00:00Z',
        },
      ],
      activities: [
        {
          id: 'mat1',
          unit_id: 'u1',
          kind: 'MAT',
          level: null,
          title: 'Materi 1',
          subunit_code: 'X-01.01',
          sort_order: 1,
          est_minutes: 10,
          content_json: {
            version: 1,
            blocks: [{ type: 'paragraph', children: [{ type: 'text', text: 'Isi lama' }] }],
          },
          content_schema_version: 1,
          widget_key: null,
          video_url: null,
          status: 'published',
        },
      ],
    });

    // Title-only edit on unit keeps published
    const unitTitleOnly = await updateUnit(db.client, TEACHER_EDITOR, {
      unitId: 'u1',
      code: 'X-01',
      grade: 10,
      track: 'REG',
      title: 'Judul Baru',
      summary: 'Ringkasan Awal',
      learningObjectives: ['Tujuan 1'],
      estMinutes: 30,
      isPublic: false,
      yearLabel: null,
      prerequisiteIds: [],
    });
    expect(unitTitleOnly.ok).toBe(true);
    if (unitTitleOnly.ok) expect(unitTitleOnly.data.resetToDraft).toBe(false);
    expect(db.state.units[0]?.status).toBe('published');

    // Substantive edit on activity resets activity to draft
    const actEdit = await updateActivity(db.client, TEACHER_EDITOR, {
      activityId: 'mat1',
      title: 'Materi 1',
      subunitCode: 'X-01.01',
      estMinutes: 10,
      contentJson: {
        version: 1,
        blocks: [{ type: 'paragraph', children: [{ type: 'text', text: 'Isi baru' }] }],
      },
    });
    expect(actEdit.ok).toBe(true);
    if (actEdit.ok) expect(actEdit.data.resetToDraft).toBe(true);
    expect(db.state.activities[0]?.status).toBe('draft');
  });

  it('duplicates unit without duplicating auto-QUIZ and protects QUIZ from deletion', async () => {
    const db = createMockContentClient({
      teacher_settings: [{ teacher_id: TEACHER_EDITOR.id, can_edit_content: true }],
      units: [
        {
          id: 'u1',
          code: 'X-01',
          grade: 10,
          track: 'REG',
          title: 'Eksponen',
          summary: 'Ringkasan',
          learning_objectives: [],
          est_minutes: 30,
          sort_order: 1,
          status: 'published',
          is_public: true,
          year_label: null,
        },
      ],
      activities: [
        {
          id: 'mat1',
          unit_id: 'u1',
          kind: 'MAT',
          level: null,
          title: 'Konsep Pangkat',
          sort_order: 1,
          est_minutes: 10,
          content_json: { version: 1, blocks: [] },
          content_schema_version: 1,
          widget_key: null,
          video_url: null,
          subunit_code: null,
          status: 'published',
        },
        {
          id: 'quiz1',
          unit_id: 'u1',
          kind: 'QUIZ',
          level: 'FND',
          title: 'Latihan FND',
          sort_order: 101,
          est_minutes: 15,
          status: 'published',
        },
      ],
    });

    const dup = await duplicateUnit(db.client, TEACHER_EDITOR, 'u1');
    expect(dup.ok).toBe(true);
    if (dup.ok) {
      const newActs = db.state.activities.filter((a) => a.unit_id === dup.data.id);
      // 4 auto-created QUIZ + 1 copied MAT = 5 activities, all draft
      expect(newActs.filter((a) => a.kind === 'QUIZ')).toHaveLength(4);
      expect(newActs.filter((a) => a.kind === 'MAT')).toHaveLength(1);
      expect(newActs.every((a) => a.status === 'draft')).toBe(true);
    }

    const delQuiz = await deleteActivity(db.client, TEACHER_EDITOR, 'quiz1');
    expect(delQuiz.ok).toBe(false);
  });

  it('never leaks questions, options, keys, or draft/private units in public service (FR-PUB-3)', async () => {
    const db = createMockContentClient({
      profiles: [{ id: TEACHER_EDITOR.id, full_name: 'Ibu Aina', email: 'aina@test.local' }],
      units: [
        {
          id: 'u-pub',
          code: 'X-01',
          grade: 10,
          track: 'REG',
          title: 'Eksponen Publik',
          summary: 'Terbuka',
          learning_objectives: ['Tujuan 1'],
          est_minutes: 30,
          sort_order: 1,
          status: 'published',
          visibility: 'public',
          is_public: true,
          created_by: TEACHER_EDITOR.id,
        },
        {
          id: 'u-draft',
          code: 'X-02',
          grade: 10,
          track: 'REG',
          title: 'Logaritma Konsep',
          summary: 'Draft',
          learning_objectives: [],
          est_minutes: 30,
          sort_order: 2,
          status: 'draft',
          visibility: 'public',
          is_public: true,
        },
        {
          id: 'u-private',
          code: 'X-03',
          grade: 10,
          track: 'REG',
          title: 'Barisan Privat',
          summary: 'Siswa saja',
          learning_objectives: [],
          est_minutes: 30,
          sort_order: 3,
          status: 'published',
          visibility: 'private',
          is_public: false,
        },
      ],
      activities: [
        {
          id: 'mat-pub',
          unit_id: 'u-pub',
          kind: 'MAT',
          level: null,
          title: 'Materi Eksponen',
          sort_order: 1,
          est_minutes: 10,
          content_json: {
            version: 1,
            blocks: [{ type: 'paragraph', children: [{ type: 'text', text: 'Konten publik' }] }],
          },
          video_url: null,
          subunit_code: 'X-01.01',
          status: 'published',
        },
        {
          id: 'quiz-pub',
          unit_id: 'u-pub',
          kind: 'QUIZ',
          level: 'FND',
          title: 'Latihan Foundation',
          sort_order: 101,
          est_minutes: 15,
          content_json: { secret: 'should-not-leak' },
          status: 'published',
        },
      ],
      questions: [{ id: 'q1', unit_id: 'u-pub', activity_id: 'quiz-pub', type: 'mcq' }],
      question_options: [{ id: 'o1', question_id: 'q1' }],
      question_keys: [{ question_id: 'q1', correct_option_ids: ['o1'] }],
    });

    const list = await listPublicPublishedUnits(undefined, db.client);
    expect(list).toHaveLength(1);
    expect(list[0]?.code).toBe('X-01');
    expect(list[0]?.createdByName).toBe('Ibu Aina');

    const detail = await getPublicPublishedUnitByCode('X-01', db.client);
    expect(detail).not.toBeNull();
    expect(detail?.createdByName).toBe('Ibu Aina');
    expect(detail?.activities).toHaveLength(2);
    const quizAct = detail?.activities.find((a) => a.kind === 'QUIZ');
    expect(quizAct).toEqual({
      id: 'quiz-pub',
      kind: 'QUIZ',
      level: 'FND',
      title: 'Latihan Foundation',
      sortOrder: 101,
      estMinutes: 15,
    });

    expect(await getPublicPublishedUnitByCode('X-02', db.client)).toBeNull();
    expect(await getPublicPublishedUnitByCode('X-03', db.client)).toBeNull();

    expect(db.queriedTables).not.toContain('questions');
    expect(db.queriedTables).not.toContain('question_options');
    expect(db.queriedTables).not.toContain('question_keys');
  });

  it('reorders units & activities preserving untouched slots and runs bulk status transitions cleanly (BE-5, BE-6)', async () => {
    const db = createMockContentClient({
      teacher_settings: [{ teacher_id: TEACHER_EDITOR.id, can_edit_content: true }],
      units: [
        { id: 'u1', code: 'X-01', sort_order: 1, status: 'draft' },
        { id: 'u2', code: 'X-02', sort_order: 2, status: 'verified' },
        { id: 'u3', code: 'X-03', sort_order: 3, status: 'draft' },
      ],
      activities: [
        { id: 'a1', unit_id: 'u1', kind: 'MAT', title: 'Materi 1', sort_order: 1, status: 'draft' },
        {
          id: 'a2',
          unit_id: 'u1',
          kind: 'EX',
          title: 'Contoh 1',
          sort_order: 2,
          status: 'verified',
        },
        {
          id: 'a3',
          unit_id: 'u1',
          kind: 'QUIZ',
          title: 'Latihan Kosong',
          sort_order: 3,
          status: 'draft',
        },
      ],
    });

    // Subset reorder: swap u3 before u1 while u2 remains in slot 2
    const reorderRes = await reorderUnitsByIds(db.client, TEACHER_EDITOR, ['u3', 'u1']);
    expect(reorderRes.ok).toBe(true);
    const sortById = new Map(db.state.units.map((u) => [u.id, u.sort_order]));
    expect(sortById.get('u3')).toBe(1);
    expect(sortById.get('u2')).toBe(2);
    expect(sortById.get('u1')).toBe(3);

    const reorderActRes = await reorderActivitiesByIds(db.client, TEACHER_EDITOR, 'u1', [
      'a2',
      'a1',
    ]);
    expect(reorderActRes.ok).toBe(true);
    const actOrderById = new Map(db.state.activities.map((a) => [a.id, a.sort_order]));
    expect(actOrderById.get('a2')).toBe(1);
    expect(actOrderById.get('a1')).toBe(2);
    expect(actOrderById.get('a3')).toBe(3);

    // Bulk publish units: u2 (verified) succeeds, u1 & u3 (draft) skipped cleanly
    const bulkUnits = await bulkTransitionUnits(
      db.client,
      TEACHER_EDITOR,
      ['u1', 'u2', 'u3'],
      'published',
    );
    expect(bulkUnits).toMatchObject({ ok: true, updatedCount: 1, skippedCount: 2 });

    // Bulk verify activities: a1 succeeds, a2 (already verified) & a3 (empty QUIZ) skipped
    const bulkActs = await bulkTransitionActivities(
      db.client,
      TEACHER_EDITOR,
      'u1',
      ['a1', 'a2', 'a3'],
      'verified',
    );
    expect(bulkActs).toMatchObject({ ok: true, updatedCount: 1, skippedCount: 2 });
  });

  it('menghitung latestUpdatedAt komposit dari unit, aktivitas, dan soal', async () => {
    const db = createMockContentClient({
      units: [
        {
          id: 'u1',
          code: 'X-01',
          grade: 10,
          track: 'REG',
          title: 'Eksponen',
          summary: 'Ringkasan',
          est_minutes: 30,
          sort_order: 1,
          status: 'published',
          is_public: true,
          year_label: null,
          updated_at: '2026-12-01T08:00:00.000Z',
        },
        {
          id: 'u2',
          code: 'X-02',
          grade: 10,
          track: 'REG',
          title: 'Logaritma',
          summary: 'Ringkasan',
          est_minutes: 30,
          sort_order: 2,
          status: 'draft',
          is_public: false,
          year_label: null,
          updated_at: '2026-12-02T08:00:00.000Z',
        },
      ],
      activities: [
        {
          id: 'a1',
          unit_id: 'u1',
          status: 'published',
          updated_at: '2026-12-05T10:30:00.000Z',
        },
      ],
      questions: [
        {
          id: 'q1',
          unit_id: 'u2',
          updated_at: '2026-12-06T09:15:00.000Z',
        },
      ],
    });

    const list = await listUnitsForTeacher(db.client);
    const u1 = list.find((u) => u.id === 'u1');
    const u2 = list.find((u) => u.id === 'u2');

    expect(u1?.updatedAt).toBe('2026-12-01T08:00:00.000Z');
    expect(u1?.latestUpdatedAt).toBe('2026-12-05T10:30:00.000Z');
    expect(u2?.updatedAt).toBe('2026-12-02T08:00:00.000Z');
    expect(u2?.latestUpdatedAt).toBe('2026-12-06T09:15:00.000Z');
  });

  it('menegakkan visibilitas Privat vs Publik, hak edit pembuat, duplikasi penuh, & isolasi siswa (Fase 3 / MAN-05)', async () => {
    const TEACHER_OTHER: ContentActor = {
      id: '33333333-3333-4333-8333-333333333333',
      role: 'teacher',
      isActive: true,
    };

    const db = createMockContentClient({
      profiles: [
        { id: TEACHER_EDITOR.id, full_name: 'Ibu Aina', email: 'aina@test.local' },
        { id: TEACHER_OTHER.id, full_name: 'Pak Budi', email: 'budi@test.local' },
      ],
      teacher_settings: [
        { teacher_id: TEACHER_EDITOR.id, can_edit_content: true },
        { teacher_id: TEACHER_OTHER.id, can_edit_content: true },
      ],
      teacher_students: [
        { student_id: 's-aina', teacher_id: TEACHER_EDITOR.id, status: 'active' },
        { student_id: 's-budi', teacher_id: TEACHER_OTHER.id, status: 'active' },
      ],
    });

    // 1. Buat bab baru default Privat (meski isPublic dikirim true, harus dipaksa false)
    const createdPriv = await createUnit(db.client, TEACHER_EDITOR, {
      code: 'X-PRIV',
      grade: 10,
      title: 'Catatan Khusus Aina',
      summary: 'Materi privat',
      learningObjectives: ['Paham konsep'],
      estMinutes: 25,
      isPublic: true,
      yearLabel: null,
    });
    expect(createdPriv.ok).toBe(true);
    if (!createdPriv.ok) return;

    const privRow = db.state.units.find((u) => u.id === createdPriv.data.id);
    expect(privRow?.visibility).toBe('private');
    expect(privRow?.is_public).toBe(false);
    expect(privRow?.created_by).toBe(TEACHER_EDITOR.id);

    // Guru lain TIDAK melihat bab Privat milik Ibu Aina
    const budiUnitsBefore = await listUnitsForTeacher(db.client, TEACHER_OTHER);
    expect(budiUnitsBefore.some((u) => u.id === createdPriv.data.id)).toBe(false);

    // 2. Buat bab Publik (non-katalog) + 1 soal beropsi + option_meta
    const createdPub = await createUnit(db.client, TEACHER_EDITOR, {
      code: 'X-PUB',
      grade: 10,
      title: 'Eksponen Publik Bersama',
      summary: 'Dibagikan ke guru',
      learningObjectives: [],
      estMinutes: 30,
      visibility: 'public',
      isPublic: false,
      yearLabel: null,
    });
    expect(createdPub.ok).toBe(true);
    if (!createdPub.ok) return;

    const fndQuiz = db.state.activities.find(
      (a) => a.unit_id === createdPub.data.id && a.kind === 'QUIZ' && a.level === 'FND',
    );
    expect(fndQuiz).toBeDefined();

    const addQ = await createQuestion(db.client, TEACHER_EDITOR, {
      activityId: String(fndQuiz!.id),
      type: 'mcq',
      stemJson: {
        version: 1,
        blocks: [{ type: 'paragraph', children: [{ type: 'text', text: '2^2 = ?' }] }],
      },
      maxPoints: 1,
      partialCredit: false,
      shuffleOptions: true,
      tags: ['eksponen'],
      options: [
        { content: [{ type: 'text', text: '4' }], isCorrect: true },
        {
          content: [{ type: 'text', text: '2' }],
          isCorrect: false,
          errorType: 'calculation',
          feedback: 'Periksa perkaliannya',
        },
      ],
      answerSpec: null,
      explanationJson: {
        version: 1,
        blocks: [{ type: 'paragraph', children: [{ type: 'text', text: '2 * 2 = 4' }] }],
      },
      hintJson: null,
      rubricLevels: [],
    });
    expect(addQ.ok).toBe(true);

    // Pak Budi melihat X-PUB dengan canEdit=false & atribusi "Ibu Aina"
    const budiUnits = await listUnitsForTeacher(db.client, TEACHER_OTHER);
    const pubForBudi = budiUnits.find((u) => u.id === createdPub.data.id);
    expect(pubForBudi).toBeDefined();
    expect(pubForBudi?.createdByName).toBe('Ibu Aina');
    expect(pubForBudi?.canEdit).toBe(false);

    // Pak Budi ditolak saat mencoba edit, ubah visibilitas, hapus, tambah aktivitas, atau tambah soal
    expect(
      (
        await updateUnit(db.client, TEACHER_OTHER, {
          unitId: createdPub.data.id,
          code: 'X-PUB',
          grade: 10,
          track: 'REG',
          title: 'Bajak',
          summary: '',
          learningObjectives: [],
          estMinutes: 30,
          visibility: 'public',
          isPublic: false,
          yearLabel: null,
          prerequisiteIds: [],
        })
      ).ok,
    ).toBe(false);
    expect(
      (
        await updateUnitVisibility(db.client, TEACHER_OTHER, {
          unitId: createdPub.data.id,
          visibility: 'private',
          isPublic: false,
        })
      ).ok,
    ).toBe(false);
    expect((await deleteUnit(db.client, TEACHER_OTHER, createdPub.data.id)).ok).toBe(false);
    expect(
      (
        await createActivity(db.client, TEACHER_OTHER, {
          unitId: createdPub.data.id,
          kind: 'MAT',
          title: 'Sisipan Ilegal',
          estMinutes: 10,
        })
      ).ok,
    ).toBe(false);
    expect(
      (
        await createQuestion(db.client, TEACHER_OTHER, {
          activityId: String(fndQuiz!.id),
          type: 'essay',
          stemJson: { version: 1, blocks: [] },
          maxPoints: 1,
          partialCredit: false,
          shuffleOptions: true,
          tags: [],
          options: [],
          answerSpec: null,
          explanationJson: null,
          hintJson: null,
          rubricLevels: [
            { score: 1, criteria: 'Kurang' },
            { score: 2, criteria: 'Cukup' },
            { score: 3, criteria: 'Baik' },
          ],
        })
      ).ok,
    ).toBe(false);

    // 3. Pak Budi menduplikasi X-PUB -> menjadi Privat + Draft + soal/opsi/kunci ikut tersalin & ter-remap
    const dupBudi = await duplicateUnit(db.client, TEACHER_OTHER, createdPub.data.id);
    expect(dupBudi.ok).toBe(true);
    if (!dupBudi.ok) return;

    const dupRow = db.state.units.find((u) => u.id === dupBudi.data.id);
    expect(dupRow?.visibility).toBe('private');
    expect(dupRow?.is_public).toBe(false);
    expect(dupRow?.status).toBe('draft');
    expect(dupRow?.created_by).toBe(TEACHER_OTHER.id);

    const copiedQuestions = db.state.questions.filter((q) => q.unit_id === dupBudi.data.id);
    expect(copiedQuestions).toHaveLength(1);
    const copiedQId = String(copiedQuestions[0]!.id);
    const copiedOpts = db.state.question_options.filter((o) => o.question_id === copiedQId);
    expect(copiedOpts).toHaveLength(2);
    const copiedKey = db.state.question_keys.find((k) => k.question_id === copiedQId);
    expect(copiedKey).toBeDefined();
    const copiedOptIds = new Set(copiedOpts.map((o) => String(o.id)));
    const remappedCorrect = (copiedKey?.correct_option_ids as string[]) ?? [];
    expect(remappedCorrect).toHaveLength(1);
    expect(copiedOptIds.has(remappedCorrect[0]!)).toBe(true);
    const remappedMetaKeys = Object.keys((copiedKey?.option_meta as Record<string, unknown>) ?? {});
    expect(remappedMetaKeys).toHaveLength(1);
    expect(copiedOptIds.has(remappedMetaKeys[0]!)).toBe(true);

    // 4. Terbitkan kedua bab -> siswa Ibu Aina melihat keduanya, siswa Pak Budi hanya melihat X-PUB, dan DTO siswa bersih
    await transitionUnitStatus(db.client, TEACHER_EDITOR, createdPriv.data.id, 'verified');
    await transitionUnitStatus(db.client, TEACHER_EDITOR, createdPriv.data.id, 'published');
    await transitionUnitStatus(db.client, TEACHER_EDITOR, createdPub.data.id, 'verified');
    await transitionUnitStatus(db.client, TEACHER_EDITOR, createdPub.data.id, 'published');

    const sAinaList = await listPublishedUnitsForStudent(db.client, 's-aina');
    expect(sAinaList.units.map((u) => u.code)).toEqual(['X-PRIV', 'X-PUB']);
    expect('createdByName' in sAinaList.units[0]!).toBe(false);
    expect('visibility' in sAinaList.units[0]!).toBe(false);

    const sBudiList = await listPublishedUnitsForStudent(db.client, 's-budi');
    expect(sBudiList.units.map((u) => u.code)).toEqual(['X-PUB']);
    expect(await getStudentUnitDetailByCode(db.client, 's-budi', 'X-PRIV')).toBeNull();
    expect(await getStudentUnitDetailByCode(db.client, 's-aina', 'X-PRIV')).not.toBeNull();
  });
});

describe('Simplified 1-step verify+publish, auto-cascade, & Superadmin CRUD (A1 & A2)', () => {
  const SUPERADMIN: ContentActor = {
    id: '99999999-9999-4999-8999-999999999999',
    role: 'superadmin',
    isActive: true,
  };

  it('auto-cascades QUIZ questions to verified and published with 1-step confirmVerification, while still blocking 0-auto QUIZ', async () => {
    const db = createMockContentClient({
      teacher_settings: [{ teacher_id: TEACHER_EDITOR.id, can_edit_content: true }],
      units: [
        {
          id: 'u1',
          code: 'X-CAS',
          grade: 10,
          track: 'REG',
          title: 'Cascade Test',
          summary: '',
          learning_objectives: [],
          est_minutes: 30,
          sort_order: 1,
          status: 'draft',
          visibility: 'private',
          is_public: false,
          created_by: TEACHER_EDITOR.id,
        },
      ],
      activities: [
        {
          id: 'quiz-ok',
          unit_id: 'u1',
          kind: 'QUIZ',
          level: 'FND',
          title: 'Latihan Dasar',
          sort_order: 101,
          est_minutes: 15,
          status: 'draft',
        },
        {
          id: 'quiz-empty',
          unit_id: 'u1',
          kind: 'QUIZ',
          level: 'APP',
          title: 'Latihan Penerapan',
          sort_order: 102,
          est_minutes: 15,
          status: 'draft',
        },
      ],
      questions: [
        { id: 'q1', unit_id: 'u1', activity_id: 'quiz-ok', type: 'mcq', status: 'draft' },
        { id: 'q2', unit_id: 'u1', activity_id: 'quiz-ok', type: 'essay', status: 'draft' },
      ],
    });

    // Empty QUIZ remains blocked even when confirmVerification is true
    const blockedEmpty = await transitionActivityStatus(
      db.client,
      TEACHER_EDITOR,
      'quiz-empty',
      'published',
      { confirmVerification: true },
    );
    expect(blockedEmpty.ok).toBe(false);

    // Verify QUIZ -> questions cascade to verified
    const verifiedRes = await transitionActivityStatus(
      db.client,
      TEACHER_EDITOR,
      'quiz-ok',
      'verified',
    );
    expect(verifiedRes.ok).toBe(true);
    expect(db.state.questions.every((q) => q.status === 'verified')).toBe(true);

    // Revert q1 to draft manually, then 1-step confirmVerification publish on QUIZ cascades all questions to published
    db.state.activities[0]!.status = 'draft';
    db.state.questions[0]!.status = 'draft';
    const oneStepRes = await transitionActivityStatus(
      db.client,
      TEACHER_EDITOR,
      'quiz-ok',
      'published',
      { confirmVerification: true },
    );
    expect(oneStepRes.ok).toBe(true);
    expect(db.state.activities[0]?.status).toBe('published');
    expect(db.state.activities[0]?.verified_by).toBe(TEACHER_EDITOR.id);
    expect(db.state.questions.every((q) => q.status === 'published')).toBe(true);
    expect(db.state.questions.every((q) => q.verified_by === TEACHER_EDITOR.id)).toBe(true);
  });

  it('cascades ready activities & questions when publishing unit with cascadeReadyActivities, skipping empty QUIZ', async () => {
    const db = createMockContentClient({
      teacher_settings: [{ teacher_id: TEACHER_EDITOR.id, can_edit_content: true }],
      units: [
        {
          id: 'u1',
          code: 'X-UNIT',
          grade: 10,
          track: 'REG',
          title: 'Unit Cascade',
          summary: '',
          learning_objectives: [],
          est_minutes: 30,
          sort_order: 1,
          status: 'draft',
          visibility: 'private',
          is_public: false,
          created_by: TEACHER_EDITOR.id,
        },
      ],
      activities: [
        {
          id: 'mat1',
          unit_id: 'u1',
          kind: 'MAT',
          level: null,
          title: 'Materi 1',
          sort_order: 1,
          est_minutes: 10,
          status: 'draft',
        },
        {
          id: 'quiz-ready',
          unit_id: 'u1',
          kind: 'QUIZ',
          level: 'FND',
          title: 'Kuis Siap',
          sort_order: 101,
          est_minutes: 15,
          status: 'draft',
        },
        {
          id: 'quiz-empty',
          unit_id: 'u1',
          kind: 'QUIZ',
          level: 'APP',
          title: 'Kuis Kosong',
          sort_order: 102,
          est_minutes: 15,
          status: 'draft',
        },
      ],
      questions: [
        { id: 'q-ready', unit_id: 'u1', activity_id: 'quiz-ready', type: 'mcq', status: 'draft' },
      ],
    });

    const pubRes = await transitionUnitStatus(db.client, TEACHER_EDITOR, 'u1', 'published', {
      confirmVerification: true,
      cascadeReadyActivities: true,
    });
    expect(pubRes.ok).toBe(true);
    if (!pubRes.ok) return;
    expect(pubRes.data.cascadedActivitiesCount).toBe(2);
    expect(pubRes.data.skippedQuizCount).toBe(1);

    const byId = new Map(db.state.activities.map((a) => [a.id, a]));
    expect(byId.get('mat1')?.status).toBe('published');
    expect(byId.get('quiz-ready')?.status).toBe('published');
    expect(byId.get('quiz-empty')?.status).toBe('draft');
    expect(db.state.questions[0]?.status).toBe('published');
  });

  it('inherits parent QUIZ status when creating a new question', async () => {
    const db = createMockContentClient({
      teacher_settings: [{ teacher_id: TEACHER_EDITOR.id, can_edit_content: true }],
      units: [{ id: 'u1', code: 'X-Q', created_by: TEACHER_EDITOR.id }],
      activities: [
        { id: 'quiz-pub', unit_id: 'u1', kind: 'QUIZ', level: 'FND', status: 'published' },
        { id: 'quiz-draft', unit_id: 'u1', kind: 'QUIZ', level: 'APP', status: 'draft' },
      ],
    });

    const qPayload = {
      type: 'mcq' as const,
      stemJson: {
        version: 1 as const,
        blocks: [
          { type: 'paragraph' as const, children: [{ type: 'text' as const, text: '1+1?' }] },
        ],
      },
      maxPoints: 1,
      partialCredit: false,
      shuffleOptions: true,
      tags: ['dasar'],
      options: [
        { content: [{ type: 'text' as const, text: '2' }], isCorrect: true },
        { content: [{ type: 'text' as const, text: '3' }], isCorrect: false },
      ],
      answerSpec: null,
      explanationJson: {
        version: 1 as const,
        blocks: [
          { type: 'paragraph' as const, children: [{ type: 'text' as const, text: '1+1=2' }] },
        ],
      },
      hintJson: null,
      rubricLevels: [],
    };

    const createdPubQ = await createQuestion(db.client, TEACHER_EDITOR, {
      ...qPayload,
      activityId: 'quiz-pub',
    });
    expect(createdPubQ.ok).toBe(true);
    if (createdPubQ.ok) {
      const row = db.state.questions.find((q) => q.id === createdPubQ.data.id);
      expect(row?.status).toBe('published');
      expect(row?.verified_by).toBe(TEACHER_EDITOR.id);
    }

    const createdDraftQ = await createQuestion(db.client, TEACHER_EDITOR, {
      ...qPayload,
      activityId: 'quiz-draft',
    });
    expect(createdDraftQ.ok).toBe(true);
    if (createdDraftQ.ok) {
      const row = db.state.questions.find((q) => q.id === createdDraftQ.data.id);
      expect(row?.status).toBe('draft');
      expect(row?.verified_by).toBeNull();
    }
  });

  it('formats actionable bulk skip descriptions with formatBulkTransitionDescription', () => {
    expect(formatBulkTransitionDescription(0, [], 'aktivitas')).toBeUndefined();
    expect(formatBulkTransitionDescription(2, [], 'aktivitas')).toBe(
      '2 aktivitas dilewati karena statusnya sudah sama.',
    );
    expect(
      formatBulkTransitionDescription(
        3,
        [
          'Kuis 1: belum ada soal otomatis.',
          'Kuis 2: harus diperiksa dahulu.',
          'Kuis 3: alasan tambahan.',
        ],
        'aktivitas',
      ),
    ).toBe(
      '3 aktivitas dilewati: Kuis 1: belum ada soal otomatis.; Kuis 2: harus diperiksa dahulu. (+1 alasan lainnya)',
    );
  });

  it('allows superadmin full CRUD on private units owned by any teacher and writes audit logs', async () => {
    const db = createMockContentClient({
      teacher_settings: [{ teacher_id: TEACHER_EDITOR.id, can_edit_content: true }],
    });

    // Teacher creates a private unit
    const created = await createUnit(db.client, TEACHER_EDITOR, {
      code: 'X-OWN',
      grade: 10,
      track: 'REG',
      title: 'Milik Guru',
      summary: 'Ringkasan',
      learningObjectives: [],
      estMinutes: 30,
      visibility: 'private',
      isPublic: false,
      yearLabel: null,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    // Superadmin can create a new unit directly
    const adminCreated = await createUnit(db.client, SUPERADMIN, {
      code: 'X-ADM',
      grade: 11,
      track: 'LANJUT',
      title: 'Dibuat Admin',
      summary: 'Ringkasan',
      learningObjectives: [],
      estMinutes: 45,
      visibility: 'public',
      isPublic: false,
      yearLabel: null,
    });
    expect(adminCreated.ok).toBe(true);

    // Superadmin can update teacher's private unit
    const updated = await updateUnit(db.client, SUPERADMIN, {
      unitId: created.data.id,
      code: 'X-OWN',
      grade: 10,
      track: 'REG',
      title: 'Disunting Superadmin',
      summary: 'Ringkasan',
      learningObjectives: [],
      estMinutes: 30,
      visibility: 'private',
      isPublic: false,
      yearLabel: null,
      prerequisiteIds: [],
    });
    expect(updated.ok).toBe(true);

    // Superadmin can delete teacher's private unit and audit log records unit_deleted
    const deleted = await deleteUnit(db.client, SUPERADMIN, created.data.id);
    expect(deleted.ok).toBe(true);
    expect(db.state.units.some((u) => u.id === created.data.id)).toBe(false);
    expect(
      db.state.audit_log.some(
        (l) =>
          l.action === 'unit_deleted' &&
          l.actor_id === SUPERADMIN.id &&
          l.entity_id === created.data.id,
      ),
    ).toBe(true);
  });
});
