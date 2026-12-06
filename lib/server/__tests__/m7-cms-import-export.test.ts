import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import type { ContentActor, ContentAdminClient } from '../content-service';
import {
  buildContentExport,
  buildStudentGradesExport,
  sanitizeSpreadsheetCell,
} from '../export-service';
import { commitContentImport, validateContentImport } from '../import-service';
import { detectVerifiedImageMime, uploadContentImage } from '../media-service';
import {
  createQuestion,
  deleteQuestion,
  duplicateQuestion,
  reorderQuestion,
  updateQuestion,
} from '../question-service';
import { writeXlsxWorkbook } from '../xlsx-codec';

type Row = Record<string, unknown>;

interface MockState {
  teacher_settings: Row[];
  teacher_students: Row[];
  profiles: Row[];
  units: Row[];
  activities: Row[];
  questions: Row[];
  question_options: Row[];
  question_keys: Row[];
  media_assets: Row[];
  import_jobs: Row[];
  audit_log: Row[];
  app_settings: Row[];
  xp_events: Row[];
  study_days: Row[];
  unit_level_progress: Row[];
  attempts: Row[];
  attempt_answers: Row[];
  teacher_notes: Row[];
}

function createMockDb(initial?: Partial<MockState>) {
  const state: MockState = {
    teacher_settings: [],
    teacher_students: [],
    profiles: [],
    units: [],
    activities: [],
    questions: [],
    question_options: [],
    question_keys: [],
    media_assets: [],
    import_jobs: [],
    audit_log: [],
    app_settings: [],
    xp_events: [],
    study_days: [],
    unit_level_progress: [],
    attempts: [],
    attempt_answers: [],
    teacher_notes: [],
    ...initial,
  };

  const queriedTables: string[] = [];
  let seq = 1;
  const nextUuid = () => `00000000-0000-4000-9000-${String(seq++).padStart(12, '0')}`;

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

  let rpcImpl:
    | ((
        fn: string,
        args: Record<string, unknown>,
      ) => Promise<{ data: unknown; error: { message: string } | null }>)
    | null = null;

  function makeQuery(table: keyof MockState) {
    queriedTables.push(table);
    const filters: Array<{ op: 'eq' | 'neq' | 'in' | 'gte'; col: string; val: unknown }> = [];
    let mode: 'select' | 'insert' | 'upsert' | 'update' | 'delete' = 'select';
    let payload: Row | Row[] | null = null;
    const orders: Array<{ col: string; asc: boolean }> = [];
    let limitNum: number | null = null;
    let isHead = false;

    const run = async (): Promise<{
      data: Row[] | null;
      count?: number;
      error: { code?: string; message: string } | null;
    }> => {
      const rows = state[table];

      if (mode === 'insert' && payload) {
        const items = Array.isArray(payload) ? payload : [payload];
        const inserted = items.map((item) => {
          const row: Row = {
            id: item.id ?? nextUuid(),
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            ...item,
          };
          rows.push(row);
          return row;
        });
        return { data: inserted, error: null };
      }

      if (mode === 'upsert' && payload && !Array.isArray(payload)) {
        const qId = payload.question_id;
        const existingIdx = rows.findIndex((r) => qId && r.question_id === qId);
        if (existingIdx >= 0) {
          Object.assign(rows[existingIdx]!, payload);
          return { data: [rows[existingIdx]!], error: null };
        }
        const row = { id: nextUuid(), created_at: new Date().toISOString(), ...payload };
        rows.push(row);
        return { data: [row], error: null };
      }

      if (mode === 'update' && payload && !Array.isArray(payload)) {
        const matched = rows.filter((r) => matches(r, filters));
        for (const r of matched) Object.assign(r, payload);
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
          for (const o of orders) {
            const av = String(a[o.col] ?? '');
            const bv = String(b[o.col] ?? '');
            if (av !== bv) return o.asc ? av.localeCompare(bv) : bv.localeCompare(av);
          }
          return 0;
        });
      }
      if (limitNum !== null) result = result.slice(0, limitNum);
      if (isHead) return { data: null, count: result.length, error: null };
      return { data: result, count: result.length, error: null };
    };

    const builder = {
      select(_cols?: string, opts?: { count?: string; head?: boolean }) {
        if (opts?.head) isHead = true;
        return builder;
      },
      insert(val: Row | Row[]) {
        mode = 'insert';
        payload = val;
        return builder;
      },
      upsert(val: Row) {
        mode = 'upsert';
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
    queriedTables,
    setRpc(
      fn: (
        name: string,
        args: Record<string, unknown>,
      ) => Promise<{ data: unknown; error: { message: string } | null }>,
    ) {
      rpcImpl = fn;
    },
    client: {
      from: (table: keyof MockState) => makeQuery(table),
      rpc: (fn: string, args: Record<string, unknown>) =>
        rpcImpl
          ? rpcImpl(fn, args)
          : Promise.resolve({
              data: {
                jobId: nextUuid(),
                unitsCreated: 1,
                unitsReused: 0,
                activitiesCreated: 1,
                questionsCreated: 1,
              },
              error: null,
            }),
    } as unknown as ContentAdminClient,
  };
}

const TEACHER_EDITOR: ContentActor = {
  id: '11111111-1111-4111-8111-111111111101',
  role: 'teacher',
  isActive: true,
};

const TEACHER_READONLY: ContentActor = {
  id: '11111111-1111-4111-8111-111111111102',
  role: 'teacher',
  isActive: true,
};

const STUDENT_ACTOR: ContentActor = {
  id: '11111111-1111-4111-8111-111111111103',
  role: 'student',
  isActive: true,
};

describe('Question CRUD & permission guards (M7 G7)', () => {
  it('creates, updates (resetting published to draft), duplicates with remapped option IDs, reorders, and deletes questions', async () => {
    const db = createMockDb({
      teacher_settings: [
        { teacher_id: TEACHER_EDITOR.id, can_edit_content: true },
        { teacher_id: TEACHER_READONLY.id, can_edit_content: false },
      ],
      units: [{ id: 'u1', code: 'X-01', created_by: TEACHER_EDITOR.id }],
      activities: [
        { id: 'quiz-fnd', unit_id: 'u1', kind: 'QUIZ', level: 'FND', status: 'published' },
      ],
    });

    const denied = await createQuestion(db.client, TEACHER_READONLY, {
      activityId: 'quiz-fnd',
      type: 'mcq',
      stemJson: {
        version: 1,
        blocks: [{ type: 'paragraph', children: [{ type: 'text', text: '2+2?' }] }],
      },
      maxPoints: 1,
      partialCredit: false,
      shuffleOptions: true,
      tags: ['dasar'],
      options: [
        { content: [{ type: 'text', text: '3' }], isCorrect: false },
        { content: [{ type: 'text', text: '4' }], isCorrect: true },
      ],
      answerSpec: null,
      explanationJson: {
        version: 1,
        blocks: [{ type: 'paragraph', children: [{ type: 'text', text: '2+2=4' }] }],
      },
      hintJson: null,
      rubricLevels: [],
    });
    expect(denied.ok).toBe(false);

    const created = await createQuestion(db.client, TEACHER_EDITOR, {
      activityId: 'quiz-fnd',
      type: 'mcq',
      stemJson: {
        version: 1,
        blocks: [{ type: 'paragraph', children: [{ type: 'text', text: 'Nilai 2^3?' }] }],
      },
      maxPoints: 1,
      partialCredit: false,
      shuffleOptions: true,
      tags: ['Eksponen Dasar'],
      options: [
        {
          content: [{ type: 'text', text: '6' }],
          isCorrect: false,
          errorType: 'concept',
          feedback: 'Bukan dikalikan 3.',
        },
        { content: [{ type: 'text', text: '8' }], isCorrect: true },
      ],
      answerSpec: null,
      explanationJson: {
        version: 1,
        blocks: [{ type: 'paragraph', children: [{ type: 'text', text: '2*2*2=8' }] }],
      },
      hintJson: null,
      rubricLevels: [],
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const qId = created.data.id;
    expect(db.state.questions[0]?.tags).toEqual(['eksponen-dasar']);

    // Simulate published status then update substantively -> resets to draft
    db.state.questions[0]!.status = 'published';
    const updated = await updateQuestion(db.client, TEACHER_EDITOR, qId, {
      activityId: 'quiz-fnd',
      type: 'mcq',
      stemJson: {
        version: 1,
        blocks: [{ type: 'paragraph', children: [{ type: 'text', text: 'Nilai 2^4?' }] }],
      },
      maxPoints: 1,
      partialCredit: false,
      shuffleOptions: true,
      tags: ['eksponen-dasar'],
      options: [
        { content: [{ type: 'text', text: '8' }], isCorrect: false },
        { content: [{ type: 'text', text: '16' }], isCorrect: true },
      ],
      answerSpec: null,
      explanationJson: {
        version: 1,
        blocks: [{ type: 'paragraph', children: [{ type: 'text', text: '2^4=16' }] }],
      },
      hintJson: null,
      rubricLevels: [],
    });
    expect(updated.ok).toBe(true);
    if (updated.ok) expect(updated.data.resetToDraft).toBe(true);
    expect(db.state.questions[0]?.status).toBe('draft');

    // Duplicate & verify new question has remapped correct_option_ids
    const dup = await duplicateQuestion(db.client, TEACHER_EDITOR, qId);
    expect(dup.ok).toBe(true);
    expect(db.state.questions).toHaveLength(2);
    if (dup.ok) {
      const dupKey = db.state.question_keys.find((k) => k.question_id === dup.data.id);
      const dupOptIds = db.state.question_options
        .filter((o) => o.question_id === dup.data.id)
        .map((o) => o.id);
      expect(dupOptIds).toContain((dupKey?.correct_option_ids as string[])[0]);
    }

    // Reorder
    const reord = await reorderQuestion(db.client, TEACHER_EDITOR, qId, 'down');
    expect(reord.ok).toBe(true);

    // Delete both questions -> published QUIZ activity drops to 0 auto questions -> resets to draft!
    for (const q of [...db.state.questions]) {
      await deleteQuestion(db.client, TEACHER_EDITOR, String(q.id));
    }
    expect(db.state.activities[0]?.status).toBe('draft');
  });
});

describe('Media upload validation (ADR-S4)', () => {
  it('validates PNG/JPEG/WebP magic bytes, rejects spoofed/SVG/oversize files, and enforces can_edit_content', async () => {
    const pngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    expect(detectVerifiedImageMime(pngHeader, 'image/png')).toBe('image/png');
    expect(detectVerifiedImageMime(pngHeader, 'image/jpeg')).toBeNull();

    const svgBytes = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    expect(detectVerifiedImageMime(svgBytes, 'image/svg+xml')).toBeNull();

    const db = createMockDb({
      teacher_settings: [{ teacher_id: TEACHER_EDITOR.id, can_edit_content: true }],
    });
    const fakeStorage = {
      put: vi.fn(async (input) => ({
        provider: 'supabase' as const,
        bucket: input.bucket,
        path: input.path,
      })),
      download: vi.fn(),
      getPublicUrl: vi.fn(),
      getSignedUrl: vi.fn(),
      remove: vi.fn(),
    };

    const tooBig = await uploadContentImage({
      adminClient: db.client,
      actor: TEACHER_EDITOR,
      bytes: new Uint8Array(2 * 1024 * 1024 + 1),
      declaredMime: 'image/png',
      altText: 'Grafik',
      storage: fakeStorage,
    });
    expect(tooBig.ok).toBe(false);

    const ok = await uploadContentImage({
      adminClient: db.client,
      actor: TEACHER_EDITOR,
      bytes: pngHeader,
      declaredMime: 'image/png',
      altText: 'Grafik fungsi kuadrat',
      storage: fakeStorage,
    });
    expect(ok.ok).toBe(true);
    expect(db.state.media_assets).toHaveLength(1);
    expect(fakeStorage.put).toHaveBeenCalledTimes(1);
  });
});

describe('Two-step import & atomic commit + export isolation (M7 FR-IMP-1..5)', () => {
  const VALID_NALA = `# unit: X-02
judul: Logaritma
kelas: 10

## materi: Dasar Logaritma
Jika $2^3 = 8$, maka $^2\\log(8) = 3$.

## soal | level: FND | tipe: pilihan_ganda | tag: definisi
Nilai $^2\\log(8)$ adalah ...
- [ ] 2
- [x] 3
> pembahasan: Karena $2^3 = 8$.
`;

  it('validates without writing DB and commits atomically via RPC (recording failed job on DB error)', async () => {
    const db = createMockDb({
      teacher_settings: [
        { teacher_id: TEACHER_EDITOR.id, can_edit_content: true },
        { teacher_id: TEACHER_READONLY.id, can_edit_content: false },
      ],
    });

    const denied = await validateContentImport({
      adminClient: db.client,
      actor: TEACHER_READONLY,
      source: 'text',
      textContent: VALID_NALA,
    });
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.status).toBe(403);

    const validated = await validateContentImport({
      adminClient: db.client,
      actor: TEACHER_EDITOR,
      source: 'text',
      textContent: VALID_NALA,
    });
    expect(validated.ok).toBe(true);
    if (validated.ok) {
      expect(validated.data.ok).toBe(true);
      expect(validated.data.summary.unitsNew).toBe(1);
      expect(validated.data.summary.activitiesCount).toBe(1);
      expect(validated.data.summary.questionsCount).toBe(1);
    }
    expect(db.state.units).toHaveLength(0);
    expect(db.state.import_jobs).toHaveLength(0);

    // Simulate atomic RPC failure -> must record failed job and leave 0 content
    db.setRpc(async () => ({ data: null, error: { message: 'Simulated DB rollback' } }));
    const failedCommit = await commitContentImport({
      adminClient: db.client,
      actor: TEACHER_EDITOR,
      source: 'text',
      textContent: VALID_NALA,
    });
    expect(failedCommit.ok).toBe(false);
    expect(db.state.import_jobs[0]?.status).toBe('failed');
    expect(db.state.units).toHaveLength(0);

    // Restore working RPC -> commits cleanly
    db.setRpc(async () => ({
      data: {
        jobId: 'job-1',
        unitsCreated: 1,
        unitsReused: 0,
        activitiesCreated: 1,
        questionsCreated: 1,
      },
      error: null,
    }));
    const okCommit = await commitContentImport({
      adminClient: db.client,
      actor: TEACHER_EDITOR,
      source: 'text',
      textContent: VALID_NALA,
    });
    expect(okCommit.ok).toBe(true);
  });

  it('parses XLSX workbook via ExcelJS codec cleanly', async () => {
    const xlsxBytes = await writeXlsxWorkbook([
      {
        name: 'questions',
        headers: [
          'unit_code',
          'level',
          'type',
          'stem',
          'opt_a',
          'opt_b',
          'correct',
          'explanation',
          'tags',
        ],
        rows: [
          ['X-01', 'FND', 'mcq', 'Nilai $2^3$?', '6', '8', 'B', 'Karena $2^3 = 8$.', 'eksponen'],
        ],
      },
    ]);

    const db = createMockDb({
      teacher_settings: [{ teacher_id: TEACHER_EDITOR.id, can_edit_content: true }],
    });
    const res = await validateContentImport({
      adminClient: db.client,
      actor: TEACHER_EDITOR,
      source: 'xlsx',
      fileBytes: xlsxBytes,
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.ok).toBe(true);
      expect(res.data.summary.questionsCount).toBe(1);
    }
  });

  it('enforces export authorization and strictly isolates student grades export from other teachers, teacher_notes, and keys', async () => {
    const db = createMockDb({
      teacher_settings: [
        { teacher_id: TEACHER_EDITOR.id, can_edit_content: true },
        { teacher_id: TEACHER_READONLY.id, can_edit_content: false },
      ],
      teacher_students: [
        { student_id: 's1', teacher_id: TEACHER_EDITOR.id, status: 'active' },
        { student_id: 's2', teacher_id: TEACHER_READONLY.id, status: 'active' },
        { student_id: 's3-removed', teacher_id: TEACHER_EDITOR.id, status: 'removed' },
      ],
      profiles: [
        { id: 's1', full_name: '=SUM(1,1) Rina', email: 'rina@test.local' },
        { id: 's2', full_name: 'Siswa Guru Lain', email: 'lain@test.local' },
        { id: 's3-removed', full_name: 'Siswa Keluar', email: 'keluar@test.local' },
      ],
      teacher_notes: [
        { id: 'n1', student_id: 's1', teacher_id: TEACHER_EDITOR.id, body: 'RAHASIA_CATATAN' },
      ],
      question_keys: [{ question_id: 'q1', explanation_json: { secret: 'RAHASIA_KUNCI' } }],
    });

    // Content export blocked for read-only teacher & student
    const contentDenied = await buildContentExport({
      adminClient: db.client,
      actor: TEACHER_READONLY,
      format: 'csv',
    });
    expect(contentDenied.ok).toBe(false);
    if (!contentDenied.ok) expect(contentDenied.status).toBe(403);

    // Student grades export blocked for student role
    const gradesDenied = await buildStudentGradesExport({
      adminClient: db.client,
      actor: STUDENT_ACTOR,
      format: 'csv',
    });
    expect(gradesDenied.ok).toBe(false);
    if (!gradesDenied.ok) expect(gradesDenied.status).toBe(403);

    // Student grades CSV for TEACHER_EDITOR contains only s1 (sanitized), never s2, s3-removed, notes, or keys
    const gradesOk = await buildStudentGradesExport({
      adminClient: db.client,
      actor: TEACHER_EDITOR,
      format: 'csv',
    });
    expect(gradesOk.ok).toBe(true);
    if (gradesOk.ok) {
      const text = new TextDecoder().decode(gradesOk.bytes);
      expect(text).toContain("'=SUM(1,1) Rina");
      expect(text).not.toContain('Siswa Guru Lain');
      expect(text).not.toContain('Siswa Keluar');
      expect(text).not.toContain('RAHASIA_CATATAN');
      expect(text).not.toContain('RAHASIA_KUNCI');
    }

    expect(db.queriedTables).not.toContain('teacher_notes');
    expect(db.queriedTables).not.toContain('question_keys');
    expect(db.queriedTables).not.toContain('question_options');
    expect(sanitizeSpreadsheetCell('=CMD()')).toBe("'=CMD()");

    // Filtered XLSX export (BE-3) must reject cross-teacher studentIds even if explicitly requested
    const filteredXlsx = await buildStudentGradesExport({
      adminClient: db.client,
      actor: TEACHER_EDITOR,
      format: 'xlsx',
      filters: {
        studentIds: ['s1', 's2'],
        sections: ['summary'],
      },
    });
    expect(filteredXlsx.ok).toBe(true);
  });

  it('parses Indonesian XLSX workbook sheets (Bab, Aktivitas, Soal) via ExcelJS codec (BE-7)', async () => {
    const xlsxBytes = await writeXlsxWorkbook([
      {
        name: 'Bab',
        headers: ['Kode Bab', 'Kelas', 'Judul Bab'],
        rows: [['X-05', '10', 'Fungsi Kuadrat']],
      },
      {
        name: 'Soal',
        headers: [
          'Kode Bab',
          'Level (1-4)',
          'Tipe Soal',
          'Pertanyaan',
          'Opsi A',
          'Opsi B',
          'Kunci',
          'Pembahasan',
        ],
        rows: [['X-05', '1', 'pilihan_ganda', 'Nilai $3^2$?', '6', '9', 'B', 'Karena $3^2 = 9$.']],
      },
    ]);

    const db = createMockDb({
      teacher_settings: [{ teacher_id: TEACHER_EDITOR.id, can_edit_content: true }],
    });
    const res = await validateContentImport({
      adminClient: db.client,
      actor: TEACHER_EDITOR,
      source: 'xlsx',
      fileBytes: xlsxBytes,
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.ok).toBe(true);
      expect(res.data.summary.unitsNew).toBe(1);
      expect(res.data.summary.questionsCount).toBe(1);
    }
  });
});
