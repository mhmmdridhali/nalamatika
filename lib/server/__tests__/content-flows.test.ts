import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import {
  bulkTransitionActivities,
  bulkTransitionUnits,
  deleteActivity,
  duplicateUnit,
  reorderActivitiesByIds,
  reorderUnitsByIds,
  transitionActivityStatus,
  transitionUnitStatus,
  updateActivity,
  updateUnit,
  type ContentActor,
  type ContentAdminClient,
} from '../content-service';
import {
  getPublicPublishedUnitByCode,
  listPublicPublishedUnits,
  type PublicContentClient,
} from '../public-content-service';

type Row = Record<string, unknown>;

interface MockDbState {
  teacher_settings: Row[];
  units: Row[];
  unit_prerequisites: Row[];
  activities: Row[];
  questions: Row[];
  question_options: Row[];
  question_keys: Row[];
  audit_log: Row[];
  profiles: Row[];
}

function createMockContentClient(initial?: Partial<MockDbState>) {
  const state: MockDbState = {
    teacher_settings: [],
    units: [],
    unit_prerequisites: [],
    activities: [],
    questions: [],
    question_options: [],
    question_keys: [],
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
    } as unknown as ContentAdminClient & PublicContentClient,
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
          is_public: true,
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

    const detail = await getPublicPublishedUnitByCode('X-01', db.client);
    expect(detail).not.toBeNull();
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
});
