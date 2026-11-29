import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { getAdminContentOverview } from '../admin-content-service';
import { getAdminOverviewDashboardData } from '../admin-overview-service';
import {
  getAdminSystemDashboardData,
  isValidIanaTimezone,
  recordManualHeartbeat,
  systemSettingsInputSchema,
  updateSystemSettings,
} from '../admin-system-service';

describe('admin-system-service (FR-SADM-2 & FR-SADM-3)', () => {
  it('validates IANA timezones and system settings bounds', () => {
    expect(isValidIanaTimezone('Asia/Makassar')).toBe(true);
    expect(isValidIanaTimezone('Asia/Jakarta')).toBe(true);
    expect(isValidIanaTimezone('Invalid/Zone_123')).toBe(false);

    const valid = systemSettingsInputSchema.safeParse({
      masteryThreshold: 70,
      sessionSize: 8,
      timezone: 'Asia/Makassar',
      maxAccountFailures: 5,
      accountWindowMinutes: 15,
      maxIpFailures: 40,
      ipWindowMinutes: 60,
      xpCorrectAnswer: 10,
      xpMaterialCompleted: 5,
      xpSessionCompleted: 20,
      xpLevelAchieved: 50,
    });
    expect(valid.success).toBe(true);

    const badThreshold = systemSettingsInputSchema.safeParse({
      masteryThreshold: 120,
      sessionSize: 8,
      timezone: 'Asia/Makassar',
      maxAccountFailures: 5,
      accountWindowMinutes: 15,
      maxIpFailures: 40,
      ipWindowMinutes: 60,
      xpCorrectAnswer: 10,
      xpMaterialCompleted: 5,
      xpSessionCompleted: 20,
      xpLevelAchieved: 50,
    });
    expect(badThreshold.success).toBe(false);

    const badTz = systemSettingsInputSchema.safeParse({
      masteryThreshold: 70,
      sessionSize: 8,
      timezone: 'Mars/Olympus',
      maxAccountFailures: 5,
      accountWindowMinutes: 15,
      maxIpFailures: 40,
      ipWindowMinutes: 60,
      xpCorrectAnswer: 10,
      xpMaterialCompleted: 5,
      xpSessionCompleted: 20,
      xpLevelAchieved: 50,
    });
    expect(badTz.success).toBe(false);
  });

  it('loads dashboard data and persists settings + manual heartbeat with audit logs', async () => {
    const upserts: Array<{ table: string; payload: unknown }> = [];
    const audits: Array<Record<string, unknown>> = [];

    const mockClient = {
      from: (table: string) => {
        const query = {
          select: (_cols?: string, opts?: { count?: string; head?: boolean }) => {
            if (opts?.head) {
              return Promise.resolve({ count: table === 'units' ? 28 : 40, error: null });
            }
            return query;
          },
          eq: () => query,
          order: () => query,
          limit: () => query,
          maybeSingle: () =>
            Promise.resolve({
              data: table === 'heartbeat' ? { beat_at: '2026-11-29T01:00:00.000Z' } : null,
              error: null,
            }),
          upsert: (payload: unknown) => {
            upserts.push({ table, payload });
            return Promise.resolve({ error: null });
          },
          insert: (payload: Record<string, unknown>) => {
            if (table === 'audit_log') {
              audits.push(payload);
            }
            return Promise.resolve({ error: null });
          },
          then: (resolve: (val: { data: unknown[]; error: null }) => void) => {
            if (table === 'app_settings') {
              resolve({
                data: [
                  { key: 'mastery_threshold', value: 75 },
                  { key: 'session_size', value: 10 },
                  { key: 'timezone', value: 'Asia/Jakarta' },
                ],
                error: null,
              });
              return;
            }
            if (table === 'profiles') {
              resolve({
                data: [
                  { role: 'student', is_active: true },
                  { role: 'student', is_active: true },
                  { role: 'teacher', is_active: true },
                  { role: 'pending', is_active: false },
                ],
                error: null,
              });
              return;
            }
            if (table === 'import_jobs') {
              resolve({
                data: [
                  {
                    id: 'job-1',
                    source: 'text',
                    status: 'failed',
                    summary: { activitiesCreated: 0 },
                    errors: [{ message: 'Baris 2 gagal' }],
                    created_at: '2026-11-29T01:00:00.000Z',
                  },
                ],
                error: null,
              });
              return;
            }
            resolve({ data: [], error: null });
          },
        };
        return query;
      },
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const adminClient = mockClient as any;

    const dashboard = await getAdminSystemDashboardData({ adminClient });
    expect(dashboard.heartbeatAt).toBe('2026-11-29T01:00:00.000Z');
    expect(dashboard.counts.student).toBe(2);
    expect(dashboard.counts.teacher).toBe(1);
    expect(dashboard.counts.pending).toBe(0);
    expect(dashboard.counts.units).toBe(28);
    expect(dashboard.settings.masteryThreshold).toBe(75);
    expect(dashboard.settings.sessionSize).toBe(10);
    expect(dashboard.settings.timezone).toBe('Asia/Jakarta');
    expect(dashboard.recentImports[0]?.errorText).toBe('Baris 2 gagal');

    const saveRes = await updateSystemSettings({
      adminClient,
      actorId: 'admin-1',
      input: dashboard.settings,
    });
    expect(saveRes).toEqual({ ok: true });
    expect(upserts.some((u) => u.table === 'app_settings')).toBe(true);
    expect(audits.some((a) => a.action === 'app_settings_updated')).toBe(true);

    const pingRes = await recordManualHeartbeat({
      adminClient,
      actorId: 'admin-1',
    });
    expect(pingRes.ok).toBe(true);
    expect(audits.some((a) => a.action === 'heartbeat_checked')).toBe(true);
  });

  it('loads admin content overview with creator/verifier mapping and without touching teacher_notes or question_keys', async () => {
    const selectedColumnsByTable: Array<{ table: string; cols?: string }> = [];

    const mockClient = {
      from: (table: string) => {
        const query = {
          select: (cols?: string) => {
            selectedColumnsByTable.push({ table, cols });
            return query;
          },
          order: () => query,
          in: () => query,
          then: (resolve: (val: { data: unknown[]; error: null }) => void) => {
            if (table === 'units') {
              resolve({
                data: [
                  {
                    id: 'u-1',
                    code: 'X-01',
                    grade: 10,
                    track: 'REG',
                    title: 'Bilangan Berpangkat',
                    summary: 'Ringkasan bab',
                    learning_objectives: ['Memahami eksponen'],
                    est_minutes: 30,
                    sort_order: 1,
                    status: 'published',
                    is_public: true,
                    created_by: 't-1',
                    verified_by: 't-2',
                    verified_at: '2026-11-28T08:00:00.000Z',
                    published_at: '2026-11-29T01:00:00.000Z',
                    created_at: '2026-11-20T00:00:00.000Z',
                    updated_at: '2026-11-29T01:00:00.000Z',
                  },
                ],
                error: null,
              });
              return;
            }
            if (table === 'activities') {
              resolve({
                data: [
                  {
                    id: 'act-1',
                    unit_id: 'u-1',
                    title: 'Kuis Dasar',
                    kind: 'QUIZ',
                    level: 'FND',
                    status: 'published',
                    est_minutes: 15,
                    sort_order: 1,
                    verified_by: 't-2',
                    verified_at: '2026-11-28T08:00:00.000Z',
                  },
                ],
                error: null,
              });
              return;
            }
            if (table === 'questions') {
              resolve({
                data: [
                  {
                    id: 'q-1',
                    unit_id: 'u-1',
                    activity_id: 'act-1',
                    level: 'FND',
                    status: 'published',
                  },
                  {
                    id: 'q-2',
                    unit_id: 'u-1',
                    activity_id: 'act-1',
                    level: 'APP',
                    status: 'published',
                  },
                ],
                error: null,
              });
              return;
            }
            if (table === 'profiles') {
              resolve({
                data: [
                  { id: 't-1', full_name: 'Ibu Aina', email: 'aina@test.id' },
                  { id: 't-2', full_name: 'Pak Budi', email: 'budi@test.id' },
                ],
                error: null,
              });
              return;
            }
            resolve({ data: [], error: null });
          },
        };
        return query;
      },
    };

    const fromSpy = vi.spyOn(mockClient, 'from');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const units = await getAdminContentOverview({ adminClient: mockClient as any });

    expect(fromSpy).not.toHaveBeenCalledWith('teacher_notes');
    const questionSelections = selectedColumnsByTable.filter((s) => s.table === 'questions');
    expect(questionSelections.some((s) => (s.cols ?? '').includes('question_keys'))).toBe(false);

    expect(units).toHaveLength(1);
    expect(units[0]).toMatchObject({
      code: 'X-01',
      createdByName: 'Ibu Aina',
      verifiedByName: 'Pak Budi',
      activityCount: 1,
      publishedActivityCount: 1,
      questionCount: 2,
      questionCountByLevel: { FND: 1, APP: 1, ADV: 0, MST: 0 },
    });
  });

  it('aggregates centralized admin overview metrics and 7-day activity without reading teacher_notes', async () => {
    const nowIso = new Date().toISOString();

    const mockClient = {
      from: (table: string) => {
        const query = {
          select: (_cols?: string, opts?: { count?: string; head?: boolean }) => {
            if (opts?.head) {
              return Promise.resolve({
                count: table === 'activities' ? 12 : 48,
                error: null,
              });
            }
            return query;
          },
          eq: () => query,
          gte: () => query,
          order: () => query,
          limit: () => query,
          maybeSingle: () =>
            Promise.resolve({
              data: table === 'heartbeat' ? { beat_at: nowIso } : null,
              error: null,
            }),
          then: (resolve: (val: { data: unknown[]; error: null }) => void) => {
            if (table === 'app_settings') {
              resolve({ data: [{ key: 'timezone', value: 'Asia/Makassar' }], error: null });
              return;
            }
            if (table === 'profiles') {
              resolve({
                data: [
                  { id: 't-1', role: 'teacher', is_active: true },
                  { id: 't-2', role: 'teacher', is_active: false },
                  { id: 's-1', role: 'student', is_active: true },
                  { id: 'p-1', role: 'pending', is_active: true },
                ],
                error: null,
              });
              return;
            }
            if (table === 'teacher_settings') {
              resolve({
                data: [
                  { teacher_id: 't-1', can_edit_content: true },
                  { teacher_id: 't-2', can_edit_content: false },
                ],
                error: null,
              });
              return;
            }
            if (table === 'teacher_students') {
              resolve({ data: [{ student_id: 's-1' }], error: null });
              return;
            }
            if (table === 'units') {
              resolve({
                data: [
                  { id: 'u-1', status: 'published' },
                  { id: 'u-2', status: 'verified' },
                  { id: 'u-3', status: 'draft' },
                ],
                error: null,
              });
              return;
            }
            if (table === 'attempts') {
              resolve({
                data: [
                  {
                    student_id: 's-1',
                    started_at: nowIso,
                    finished_at: nowIso,
                    status: 'finished',
                  },
                ],
                error: null,
              });
              return;
            }
            resolve({ data: [], error: null });
          },
        };
        return query;
      },
    };

    const fromSpy = vi.spyOn(mockClient, 'from');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const overview = await getAdminOverviewDashboardData({ adminClient: mockClient as any });

    expect(fromSpy).not.toHaveBeenCalledWith('teacher_notes');
    expect(overview.counts).toMatchObject({
      totalTeachers: 2,
      activeTeachers: 1,
      editableTeachers: 1,
      activeStudents: 1,
      connectedStudents: 1,
      pendingUsers: 1,
      totalUnits: 3,
      publishedUnits: 1,
      verifiedUnits: 1,
      draftUnits: 1,
      totalActivities: 12,
      totalQuestions: 48,
    });
    expect(overview.dailyActivity7d).toHaveLength(7);
    expect(overview.dailyActivity7d.at(-1)).toMatchObject({
      activeStudents: 1,
      finishedSessions: 1,
    });
  });
});
