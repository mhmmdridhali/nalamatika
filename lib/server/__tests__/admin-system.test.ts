import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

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
});
