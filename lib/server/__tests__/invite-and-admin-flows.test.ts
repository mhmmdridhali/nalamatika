import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { APP_COPY } from '@/lib/config/copy';
import { getAdminStudentsPageData } from '../admin-students-service';
import {
  createTeacherAccount,
  deleteOrAnonymizeStudent,
  determineDefaultCanEditContent,
  promotePendingUserToTeacher,
  transferActiveStudent,
} from '../admin-users-service';
import {
  redeemInviteCode,
  removeTeacherStudent,
  rotateTeacherInviteCode,
  toggleTeacherInviteEnabled,
} from '../invite-service';
import type { AdminSupabaseClient } from '../invite-service';

type Row = Record<string, unknown>;

interface MockDbState {
  profiles: Row[];
  teacher_settings: Row[];
  teacher_students: Row[];
  code_attempts: Row[];
  app_settings: Row[];
  teacher_notes: Row[];
  report_comments: Row[];
  audit_log: Row[];
  deletedAuthUsers: string[];
  updatedAuthUsers: Array<{ id: string; attrs: Row }>;
}

function createMockAdminClient(initial?: Partial<MockDbState>) {
  const state: MockDbState = {
    profiles: [],
    teacher_settings: [],
    teacher_students: [],
    code_attempts: [],
    app_settings: [
      {
        key: 'code_attempt_limits',
        value: {
          max_account_failures: 5,
          account_window_minutes: 15,
          max_ip_failures: 40,
          ip_window_minutes: 60,
        },
      },
    ],
    teacher_notes: [],
    report_comments: [],
    audit_log: [],
    deletedAuthUsers: [],
    updatedAuthUsers: [],
    ...initial,
  };

  let idSeq = 1;
  const nextUuid = () => `00000000-0000-4000-8000-${String(idSeq++).padStart(12, '0')}`;

  function matchesFilters(
    row: Row,
    filters: Array<{ op: 'eq' | 'gte' | 'in'; col: string; val: unknown }>,
  ) {
    return filters.every((f) => {
      const cell = row[f.col];
      if (f.op === 'eq') return cell === f.val;
      if (f.op === 'in') return Array.isArray(f.val) && f.val.includes(cell);
      if (f.op === 'gte') return String(cell) >= String(f.val);
      return false;
    });
  }

  function makeQuery(table: keyof Omit<MockDbState, 'deletedAuthUsers' | 'updatedAuthUsers'>) {
    const filters: Array<{ op: 'eq' | 'gte' | 'in'; col: string; val: unknown }> = [];
    let mode: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
    let payload: Row | Row[] | null = null;
    let selectOpts: { count?: 'exact'; head?: boolean } | undefined;

    const execute = async (): Promise<{
      data: Row[] | Row | null;
      count: number | null;
      error: { code?: string; message: string } | null;
    }> => {
      const rows = state[table];

      if (mode === 'insert' && payload) {
        const items = Array.isArray(payload) ? payload : [payload];
        const inserted: Row[] = [];
        for (const item of items) {
          if (table === 'teacher_settings') {
            const dup = rows.find((r) => r.invite_code === item.invite_code);
            if (dup) {
              return { data: null, count: null, error: { code: '23505', message: 'duplicate' } };
            }
          }
          if (table === 'teacher_students' && (item.status ?? 'active') === 'active') {
            const dup = rows.find((r) => r.student_id === item.student_id && r.status === 'active');
            if (dup) {
              return { data: null, count: null, error: { code: '23505', message: 'duplicate' } };
            }
          }
          const copy: Row = {
            id: item.id ?? nextUuid(),
            created_at: item.created_at ?? new Date().toISOString(),
            ...item,
          };
          if (table === 'teacher_students' && !copy.joined_at) {
            copy.joined_at = new Date().toISOString();
          }
          rows.push(copy);
          inserted.push(copy);
        }
        return { data: inserted, count: inserted.length, error: null };
      }

      if (mode === 'upsert' && payload) {
        const item = Array.isArray(payload) ? payload[0]! : payload;
        const idx = rows.findIndex((r) => r.id === item.id);
        if (idx >= 0) {
          rows[idx] = { ...rows[idx], ...item };
          return { data: [rows[idx]!], count: 1, error: null };
        }
        const copy = { created_at: new Date().toISOString(), ...item };
        rows.push(copy);
        return { data: [copy], count: 1, error: null };
      }

      if (mode === 'update' && payload && !Array.isArray(payload)) {
        const matched = rows.filter((r) => matchesFilters(r, filters));
        for (const r of matched) {
          Object.assign(r, payload);
        }
        return { data: matched, count: matched.length, error: null };
      }

      if (mode === 'delete') {
        const remaining: Row[] = [];
        const deleted: Row[] = [];
        for (const r of rows) {
          if (matchesFilters(r, filters)) deleted.push(r);
          else remaining.push(r);
        }
        state[table] = remaining;
        return { data: deleted, count: deleted.length, error: null };
      }

      const matched = rows.filter((r) => matchesFilters(r, filters));
      if (selectOpts?.head) {
        return { data: null, count: matched.length, error: null };
      }
      return { data: matched, count: matched.length, error: null };
    };

    const builder = {
      select(_cols?: string, opts?: { count?: 'exact'; head?: boolean }) {
        if (opts) selectOpts = opts;
        return builder;
      },
      insert(data: Row | Row[]) {
        mode = 'insert';
        payload = data;
        return builder;
      },
      upsert(data: Row) {
        mode = 'upsert';
        payload = data;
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
      gte(col: string, val: unknown) {
        filters.push({ op: 'gte', col, val });
        return builder;
      },
      in(col: string, val: unknown[]) {
        filters.push({ op: 'in', col, val });
        return builder;
      },
      order() {
        return builder;
      },
      limit() {
        return builder;
      },
      async maybeSingle() {
        const res = await execute();
        const arr = Array.isArray(res.data) ? res.data : [];
        return { data: arr[0] ?? null, error: res.error };
      },
      async single() {
        const res = await execute();
        const arr = Array.isArray(res.data) ? res.data : [];
        if (!arr[0] && !res.error) {
          return { data: null, error: { message: 'not found' } };
        }
        return { data: arr[0] ?? null, error: res.error };
      },
      then(onFulfilled: (val: unknown) => unknown, onRejected?: (err: unknown) => unknown) {
        return execute().then(onFulfilled, onRejected);
      },
    };

    return builder;
  }

  const client = {
    from(table: keyof Omit<MockDbState, 'deletedAuthUsers' | 'updatedAuthUsers'>) {
      return makeQuery(table);
    },
    auth: {
      admin: {
        async createUser(attrs: { email: string; user_metadata?: { full_name?: string } }) {
          const id = nextUuid();
          state.profiles.push({
            id,
            email: attrs.email,
            full_name: attrs.user_metadata?.full_name ?? '',
            role: 'pending',
            is_active: true,
          });
          return { data: { user: { id } }, error: null };
        },
        async updateUserById(id: string, attrs: Row) {
          state.updatedAuthUsers.push({ id, attrs });
          return { data: { user: { id } }, error: null };
        },
        async deleteUser(id: string) {
          state.deletedAuthUsers.push(id);
          state.profiles = state.profiles.filter((p) => p.id !== id);
          state.teacher_students = state.teacher_students.filter((ts) => ts.student_id !== id);
          return { data: { user: null }, error: null };
        },
      },
    },
  };

  return {
    adminClient: client as unknown as AdminSupabaseClient,
    state,
  };
}

describe('invite code redemption, rotation, and student removal flows', () => {
  const secret = 'unit-test-ip-hash-secret';

  it('redeems a valid code case-insensitively and promotes pending -> student', async () => {
    const { adminClient, state } = createMockAdminClient({
      profiles: [
        {
          id: 'pending-1',
          email: 's@test.id',
          full_name: 'Rina',
          role: 'pending',
          is_active: true,
        },
        {
          id: 'teacher-1',
          email: 't@test.id',
          full_name: 'Ibu Sari',
          role: 'teacher',
          is_active: true,
        },
      ],
      teacher_settings: [
        { teacher_id: 'teacher-1', invite_code: 'ABCD2345', invite_enabled: true },
      ],
    });

    const res = await redeemInviteCode({
      adminClient,
      userId: 'pending-1',
      rawCode: 'abcd-2345',
      clientIp: '203.0.113.5',
      ipHashSecret: secret,
    });

    expect(res).toEqual({ ok: true, teacherName: 'Ibu Sari' });
    expect(state.profiles.find((p) => p.id === 'pending-1')?.role).toBe('student');
    expect(state.teacher_students).toHaveLength(1);
    expect(state.teacher_students[0]).toMatchObject({
      student_id: 'pending-1',
      teacher_id: 'teacher-1',
      status: 'active',
    });
    expect(state.audit_log.some((a) => a.action === 'student.joined_teacher')).toBe(true);
  });

  it('returns identical error message for wrong code and closed code (FR-INV-3)', async () => {
    const { adminClient } = createMockAdminClient({
      profiles: [
        {
          id: 'pending-1',
          email: 's@test.id',
          full_name: 'Rina',
          role: 'pending',
          is_active: true,
        },
        {
          id: 'teacher-1',
          email: 't@test.id',
          full_name: 'Ibu Sari',
          role: 'teacher',
          is_active: true,
        },
      ],
      teacher_settings: [
        { teacher_id: 'teacher-1', invite_code: 'CLOSED99', invite_enabled: false },
      ],
    });

    const wrongRes = await redeemInviteCode({
      adminClient,
      userId: 'pending-1',
      rawCode: 'WRNG2345',
      clientIp: '203.0.113.5',
      ipHashSecret: secret,
    });

    const closedRes = await redeemInviteCode({
      adminClient,
      userId: 'pending-1',
      rawCode: 'CLOSED99',
      clientIp: '203.0.113.5',
      ipHashSecret: secret,
    });

    expect(wrongRes).toEqual({
      ok: false,
      code: 'invalid',
      message: APP_COPY.join.errors.invalidOrClosed,
    });
    expect(closedRes).toEqual(wrongRes);
  });

  it('blocks the 6th failed attempt per account while ignoring successful attempts', async () => {
    const { adminClient, state } = createMockAdminClient({
      profiles: [
        {
          id: 'pending-1',
          email: 's@test.id',
          full_name: 'Rina',
          role: 'pending',
          is_active: true,
        },
        {
          id: 'teacher-1',
          email: 't@test.id',
          full_name: 'Ibu Sari',
          role: 'teacher',
          is_active: true,
        },
      ],
      teacher_settings: [
        { teacher_id: 'teacher-1', invite_code: 'ABCD2345', invite_enabled: true },
      ],
      code_attempts: [
        // 6 historical successful entries must NOT count toward failure limit
        ...Array.from({ length: 6 }, () => ({
          user_id: 'pending-1',
          ip_hash: 'different',
          success: true,
          created_at: new Date().toISOString(),
        })),
      ],
    });

    for (let i = 0; i < 5; i++) {
      const attempt = await redeemInviteCode({
        adminClient,
        userId: 'pending-1',
        rawCode: 'BAD23456',
        clientIp: '203.0.113.10',
        ipHashSecret: secret,
      });
      expect(attempt.ok).toBe(false);
      if (!attempt.ok) expect(attempt.code).toBe('invalid');
    }

    // 6th attempt even with valid code is blocked!
    const blocked = await redeemInviteCode({
      adminClient,
      userId: 'pending-1',
      rawCode: 'ABCD2345',
      clientIp: '203.0.113.10',
      ipHashSecret: secret,
    });

    expect(blocked).toEqual({
      ok: false,
      code: 'rate_limited',
      message: APP_COPY.join.errors.rateLimited,
    });
    expect(state.profiles.find((p) => p.id === 'pending-1')?.role).toBe('pending');
  });

  it('blocks 41st failed attempt from the same IP across accounts (FR-INV-3)', async () => {
    const { adminClient } = createMockAdminClient({
      profiles: [
        {
          id: 'pending-new',
          email: 's@test.id',
          full_name: 'Rina',
          role: 'pending',
          is_active: true,
        },
        {
          id: 'teacher-1',
          email: 't@test.id',
          full_name: 'Ibu Sari',
          role: 'teacher',
          is_active: true,
        },
      ],
      teacher_settings: [
        { teacher_id: 'teacher-1', invite_code: 'ABCD2345', invite_enabled: true },
      ],
    });

    // Seed 40 failures from different users sharing school Wi-Fi IP
    for (let i = 0; i < 40; i++) {
      await redeemInviteCode({
        adminClient,
        userId: 'pending-new',
        rawCode: 'BAD23456',
        clientIp: '198.51.100.77',
        ipHashSecret: secret,
      });
      // Adjust user_id on seeded failures to simulate distinct accounts on same IP
    }
    // Reset user_id on those 40 rows so account count is 0 while ip_hash count is 40
    const { adminClient: sharedIpClient } = createMockAdminClient({
      profiles: [
        {
          id: 'pending-fresh',
          email: 's2@test.id',
          full_name: 'Budi',
          role: 'pending',
          is_active: true,
        },
        {
          id: 'teacher-1',
          email: 't@test.id',
          full_name: 'Ibu Sari',
          role: 'teacher',
          is_active: true,
        },
      ],
      teacher_settings: [
        { teacher_id: 'teacher-1', invite_code: 'ABCD2345', invite_enabled: true },
      ],
    });
    for (let i = 0; i < 40; i++) {
      await sharedIpClient.from('code_attempts').insert({
        user_id: `other-user-${i}`,
        ip_hash: (await import('@/lib/invite/rate-limit')).hashClientIp('198.51.100.77', secret),
        success: false,
      });
    }

    const blocked = await redeemInviteCode({
      adminClient: sharedIpClient,
      userId: 'pending-fresh',
      rawCode: 'ABCD2345',
      clientIp: '198.51.100.77',
      ipHashSecret: secret,
    });
    expect(blocked).toEqual({
      ok: false,
      code: 'rate_limited',
      message: APP_COPY.join.errors.rateLimited,
    });
  });

  it('invalidates old code upon rotation without affecting active students, and allows removed student to rejoin another teacher', async () => {
    const { adminClient, state } = createMockAdminClient({
      profiles: [
        {
          id: 'student-1',
          email: 's1@test.id',
          full_name: 'Rina',
          role: 'student',
          is_active: true,
        },
        {
          id: 'pending-2',
          email: 's2@test.id',
          full_name: 'Budi',
          role: 'pending',
          is_active: true,
        },
        {
          id: 'teacher-1',
          email: 't1@test.id',
          full_name: 'Guru 1',
          role: 'teacher',
          is_active: true,
        },
        {
          id: 'teacher-2',
          email: 't2@test.id',
          full_name: 'Guru 2',
          role: 'teacher',
          is_active: true,
        },
      ],
      teacher_settings: [
        { teacher_id: 'teacher-1', invite_code: 'OLD23456', invite_enabled: true },
        { teacher_id: 'teacher-2', invite_code: 'NEW78923', invite_enabled: true },
      ],
      teacher_students: [
        {
          id: 'rel-1',
          student_id: 'student-1',
          teacher_id: 'teacher-1',
          status: 'active',
          removed_at: null,
        },
      ],
    });

    const rotated = await rotateTeacherInviteCode({
      adminClient,
      actorId: 'teacher-1',
      teacherId: 'teacher-1',
      codeGenerator: () => 'ROT23456',
    });
    expect(rotated).toEqual({ ok: true, inviteCode: 'ROT23456' });
    expect(state.teacher_settings[0]?.code_rotated_at).toBeTruthy();

    // Old code fails for pending-2
    const oldAttempt = await redeemInviteCode({
      adminClient,
      userId: 'pending-2',
      rawCode: 'OLD23456',
      clientIp: '203.0.113.20',
      ipHashSecret: secret,
    });
    expect(oldAttempt.ok).toBe(false);

    // Existing active student-1 is untouched
    expect(state.teacher_students[0]?.status).toBe('active');

    // Close and re-open toggle
    await toggleTeacherInviteEnabled({
      adminClient,
      actorId: 'teacher-1',
      teacherId: 'teacher-1',
      enabled: false,
    });
    expect(state.teacher_settings[0]?.invite_enabled).toBe(false);

    // Remove student-1 -> keeps historical 'removed' row, sets profile to pending, allows joining teacher-2
    const removed = await removeTeacherStudent({
      adminClient,
      actorId: 'teacher-1',
      teacherId: 'teacher-1',
      studentId: 'student-1',
    });
    expect(removed).toEqual({ ok: true });
    expect(state.profiles.find((p) => p.id === 'student-1')?.role).toBe('pending');
    expect(state.teacher_students[0]?.status).toBe('removed');

    const rejoin = await redeemInviteCode({
      adminClient,
      userId: 'student-1',
      rawCode: 'NEW78923',
      clientIp: '203.0.113.21',
      ipHashSecret: secret,
    });
    expect(rejoin).toEqual({ ok: true, teacherName: 'Guru 2' });
    expect(state.teacher_students).toHaveLength(2);
    expect(state.teacher_students.filter((r) => r.status === 'removed')).toHaveLength(1);
    expect(state.teacher_students.filter((r) => r.status === 'active')).toHaveLength(1);
  });
});

describe('superadmin teacher rules (D-06), student transfer (FR-INV-5), and deletion (FR-SADM-5)', () => {
  it('enforces D-06: first teacher can_edit_content=true, subsequent teachers default false', async () => {
    expect(determineDefaultCanEditContent(0)).toBe(true);
    expect(determineDefaultCanEditContent(1)).toBe(false);

    const { adminClient, state } = createMockAdminClient({
      profiles: [
        {
          id: 'u-1',
          email: 'g1@test.id',
          full_name: 'Guru Pertama',
          role: 'pending',
          is_active: true,
        },
        {
          id: 'u-2',
          email: 'g2@test.id',
          full_name: 'Guru Kedua',
          role: 'pending',
          is_active: true,
        },
      ],
    });

    const first = await promotePendingUserToTeacher({
      adminClient,
      actorId: 'admin-1',
      userId: 'u-1',
      codeGenerator: () => 'FIRST234',
    });
    expect(first).toEqual({ ok: true, inviteCode: 'FIRST234', canEditContent: true });

    const second = await promotePendingUserToTeacher({
      adminClient,
      actorId: 'admin-1',
      userId: 'u-2',
      codeGenerator: () => 'SECND234',
    });
    expect(second).toEqual({ ok: true, inviteCode: 'SECND234', canEditContent: false });

    const created = await createTeacherAccount({
      adminClient,
      actorId: 'admin-1',
      email: 'g3@test.id',
      fullName: 'Guru Ketiga',
      temporaryPassword: 'TempPassword123',
      codeGenerator: () => 'THIRD234',
    });
    expect(created.ok).toBe(true);
    if (created.ok) {
      expect(created.canEditContent).toBe(false);
    }
    expect(JSON.stringify(state.audit_log)).not.toContain('TempPassword123');
  });

  it('transfers active student between teachers and logs audit (FR-INV-5)', async () => {
    const { adminClient, state } = createMockAdminClient({
      profiles: [
        { id: 'stu-1', email: 's@test.id', full_name: 'Rina', role: 'student', is_active: true },
        { id: 't-1', email: 't1@test.id', full_name: 'Guru 1', role: 'teacher', is_active: true },
        { id: 't-2', email: 't2@test.id', full_name: 'Guru 2', role: 'teacher', is_active: true },
      ],
      teacher_students: [
        { id: 'rel-1', student_id: 'stu-1', teacher_id: 't-1', status: 'active', removed_at: null },
      ],
    });

    const res = await transferActiveStudent({
      adminClient,
      actorId: 'admin-1',
      studentId: 'stu-1',
      targetTeacherId: 't-2',
    });

    expect(res).toEqual({ ok: true });
    expect(state.teacher_students.find((r) => r.id === 'rel-1')?.status).toBe('removed');
    expect(
      state.teacher_students.find((r) => r.teacher_id === 't-2' && r.status === 'active'),
    ).toBeTruthy();
    expect(state.audit_log.some((a) => a.action === 'student.transferred')).toBe(true);
  });

  it('anonymizes or deletes student data without PII in audit_log (FR-SADM-5, D-11)', async () => {
    const { adminClient, state } = createMockAdminClient({
      profiles: [
        {
          id: 'stu-anon',
          email: 'rina@real.id',
          full_name: 'Rina Asli',
          role: 'student',
          is_active: true,
        },
        {
          id: 'stu-del',
          email: 'budi@real.id',
          full_name: 'Budi Asli',
          role: 'student',
          is_active: true,
        },
      ],
      teacher_students: [
        {
          id: 'rel-a',
          student_id: 'stu-anon',
          teacher_id: 't-1',
          status: 'active',
          removed_at: null,
        },
        {
          id: 'rel-d',
          student_id: 'stu-del',
          teacher_id: 't-1',
          status: 'active',
          removed_at: null,
        },
      ],
      teacher_notes: [
        { id: 'n-1', student_id: 'stu-anon', teacher_id: 't-1', body: 'Catatan Rina' },
      ],
      report_comments: [
        { id: 'c-1', student_id: 'stu-anon', teacher_id: 't-1', body: 'Komentar Rina' },
      ],
    });

    const anonRes = await deleteOrAnonymizeStudent({
      adminClient,
      actorId: 'admin-1',
      studentId: 'stu-anon',
      mode: 'anonymize',
      reason: 'Permintaan orang tua lewat guru',
    });

    expect(anonRes).toEqual({ ok: true });
    const anonProfile = state.profiles.find((p) => p.id === 'stu-anon');
    expect(anonProfile?.full_name).toBe('Siswa Teranonimisasi');
    expect(anonProfile?.is_active).toBe(false);
    expect(String(anonProfile?.email)).toContain('@anonim.nalamatika.local');
    expect(state.teacher_notes).toHaveLength(0);
    expect(state.report_comments).toHaveLength(0);
    expect(state.updatedAuthUsers[0]?.attrs.ban_duration).toBe('876000h');

    const delRes = await deleteOrAnonymizeStudent({
      adminClient,
      actorId: 'admin-1',
      studentId: 'stu-del',
      mode: 'delete',
      reason: 'Permintaan hapus akun permanen',
    });
    expect(delRes).toEqual({ ok: true });
    expect(state.deletedAuthUsers).toContain('stu-del');

    const auditSerialized = JSON.stringify(state.audit_log);
    expect(auditSerialized).toContain('student.anonymized');
    expect(auditSerialized).toContain('student.deleted');
    expect(auditSerialized).not.toContain('rina@real.id');
    expect(auditSerialized).not.toContain('Rina Asli');
    expect(auditSerialized).not.toContain('budi@real.id');
  });

  it('loads cross-teacher students and pending accounts for /admin/siswa without reading teacher_notes', async () => {
    const { adminClient } = createMockAdminClient({
      profiles: [
        {
          id: 't-1',
          email: 't1@test.id',
          full_name: 'Ibu Aina',
          role: 'teacher',
          is_active: true,
          created_at: '2026-11-01T00:00:00.000Z',
        },
        {
          id: 't-2',
          email: 't2@test.id',
          full_name: 'Pak Budi',
          role: 'teacher',
          is_active: false,
          created_at: '2026-11-02T00:00:00.000Z',
        },
        {
          id: 'stu-1',
          email: 'citra@test.id',
          full_name: 'Citra',
          role: 'student',
          is_active: true,
          created_at: '2026-11-03T00:00:00.000Z',
        },
        {
          id: 'pend-1',
          email: 'andi@test.id',
          full_name: 'Andi',
          role: 'pending',
          is_active: true,
          created_at: '2026-11-04T00:00:00.000Z',
        },
      ],
      teacher_students: [
        {
          id: 'rel-1',
          student_id: 'stu-1',
          teacher_id: 't-1',
          status: 'active',
          joined_at: '2026-11-03T08:00:00.000Z',
        },
      ],
      teacher_notes: [
        { id: 'note-1', student_id: 'stu-1', teacher_id: 't-1', body: 'Catatan privat guru' },
      ],
    });

    const fromSpy = vi.spyOn(adminClient, 'from');
    const result = await getAdminStudentsPageData({ adminClient });

    expect(fromSpy).not.toHaveBeenCalledWith('teacher_notes');
    expect(result.teachers).toHaveLength(2);
    expect(result.teachers.find((t) => t.id === 't-1')?.activeStudentsCount).toBe(1);
    expect(result.students.map((s) => s.fullName)).toEqual(['Andi', 'Citra']);

    const citra = result.students.find((s) => s.id === 'stu-1');
    expect(citra).toMatchObject({
      role: 'student',
      teacherId: 't-1',
      teacherName: 'Ibu Aina',
      joinedAt: '2026-11-03T08:00:00.000Z',
    });

    const andi = result.students.find((s) => s.id === 'pend-1');
    expect(andi).toMatchObject({
      role: 'pending',
      teacherId: null,
      teacherName: null,
      joinedAt: null,
    });
  });
});
