import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { writeAuditLog } from '@/lib/server/audit';
import type { Database, Json } from '@/lib/supabase/database.types';

export type AdminSystemClient = SupabaseClient<Database>;

export function isValidIanaTimezone(timeZone: string): boolean {
  const trimmed = timeZone.trim();
  if (!trimmed || trimmed.length > 80) return false;
  try {
    new Intl.DateTimeFormat('id-ID', { timeZone: trimmed });
    return true;
  } catch {
    return false;
  }
}

export const systemSettingsInputSchema = z.object({
  masteryThreshold: z
    .number()
    .int('Ambang indikator harus bilangan bulat.')
    .min(1, 'Ambang minimal 1%.')
    .max(100, 'Ambang maksimal 100%.'),
  sessionSize: z
    .number()
    .int('Ukuran sesi harus bilangan bulat.')
    .min(1, 'Ukuran sesi minimal 1 soal.')
    .max(30, 'Ukuran sesi maksimal 30 soal.'),
  timezone: z.string().trim().min(1, 'Zona waktu wajib diisi.').refine(isValidIanaTimezone, {
    message: 'Zona waktu IANA tidak valid (contoh: Asia/Makassar atau Asia/Jakarta).',
  }),
  maxAccountFailures: z
    .number()
    .int('Batas gagal per akun harus bilangan bulat.')
    .min(1, 'Minimal 1 percobaan.')
    .max(50, 'Maksimal 50 percobaan.'),
  accountWindowMinutes: z
    .number()
    .int('Jendela waktu akun harus bilangan bulat.')
    .min(1, 'Minimal 1 menit.')
    .max(1440, 'Maksimal 1440 menit.'),
  maxIpFailures: z
    .number()
    .int('Batas gagal per IP harus bilangan bulat.')
    .min(5, 'Minimal 5 percobaan per IP.')
    .max(500, 'Maksimal 500 percobaan per IP.'),
  ipWindowMinutes: z
    .number()
    .int('Jendela waktu IP harus bilangan bulat.')
    .min(1, 'Minimal 1 menit.')
    .max(1440, 'Maksimal 1440 menit.'),
  xpCorrectAnswer: z.number().int().min(1).max(500),
  xpMaterialCompleted: z.number().int().min(1).max(500),
  xpSessionCompleted: z.number().int().min(1).max(500),
  xpLevelAchieved: z.number().int().min(1).max(1000),
});

export type SystemSettingsInput = z.infer<typeof systemSettingsInputSchema>;

export interface AdminSystemImportJob {
  id: string;
  source: Database['public']['Enums']['import_source'];
  status: Database['public']['Enums']['import_job_status'];
  summaryText: string;
  errorText: string | null;
  createdAt: string;
}

export interface AdminSystemAuditEntry {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  createdAt: string;
}

export interface AdminSystemDashboardData {
  heartbeatAt: string | null;
  counts: {
    pending: number;
    student: number;
    teacher: number;
    superadmin: number;
    units: number;
    activities: number;
    questions: number;
  };
  settings: SystemSettingsInput;
  recentImports: AdminSystemImportJob[];
  recentAudit: AdminSystemAuditEntry[];
}

function readNum(obj: Record<string, unknown> | null, key: string, fallback: number): number {
  const raw = obj?.[key];
  const n = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

function summarizeImportJob(summary: Json): string {
  if (!summary || typeof summary !== 'object' || Array.isArray(summary)) {
    return 'Ringkasan tidak tersedia';
  }
  const rec = summary as Record<string, unknown>;
  const parts: string[] = [];
  if (typeof rec.unitsCreated === 'number') parts.push(`${rec.unitsCreated} unit baru`);
  if (typeof rec.activitiesCreated === 'number') {
    parts.push(`${rec.activitiesCreated} aktivitas`);
  }
  if (typeof rec.activitiesInserted === 'number') {
    parts.push(`${rec.activitiesInserted} aktivitas`);
  }
  if (typeof rec.questionsCreated === 'number') parts.push(`${rec.questionsCreated} soal`);
  if (typeof rec.questionsInserted === 'number') parts.push(`${rec.questionsInserted} soal`);
  return parts.length > 0 ? parts.join(' · ') : 'Selesai';
}

function summarizeImportErrors(errors: Json): string | null {
  if (!Array.isArray(errors) || errors.length === 0) return null;
  const first = errors[0];
  if (typeof first === 'string') return first.slice(0, 180);
  if (first && typeof first === 'object' && !Array.isArray(first)) {
    const msg = (first as Record<string, unknown>).message;
    if (typeof msg === 'string') return msg.slice(0, 180);
  }
  return `${errors.length} kesalahan tercatat`;
}

export async function getAdminSystemDashboardData({
  adminClient,
}: {
  adminClient: AdminSystemClient;
}): Promise<AdminSystemDashboardData> {
  const [
    heartbeatRes,
    settingsRes,
    profilesRes,
    unitsCountRes,
    activitiesCountRes,
    questionsCountRes,
    importsRes,
    auditRes,
  ] = await Promise.all([
    adminClient.from('heartbeat').select('beat_at').eq('id', 1).maybeSingle(),
    adminClient.from('app_settings').select('key, value'),
    adminClient.from('profiles').select('role, is_active'),
    adminClient.from('units').select('id', { count: 'exact', head: true }),
    adminClient.from('activities').select('id', { count: 'exact', head: true }),
    adminClient.from('questions').select('id', { count: 'exact', head: true }),
    adminClient
      .from('import_jobs')
      .select('id, source, status, summary, errors, created_at')
      .order('created_at', { ascending: false })
      .limit(10),
    adminClient
      .from('audit_log')
      .select('id, action, entity, entity_id, created_at')
      .order('created_at', { ascending: false })
      .limit(10),
  ]);

  const settingsMap = new Map<string, Json>();
  for (const row of settingsRes.data ?? []) {
    settingsMap.set(row.key, row.value);
  }

  const limitsRaw = settingsMap.get('code_attempt_limits');
  const limitsObj =
    limitsRaw && typeof limitsRaw === 'object' && !Array.isArray(limitsRaw)
      ? (limitsRaw as Record<string, unknown>)
      : null;

  const xpRaw = settingsMap.get('xp_rewards');
  const xpObj =
    xpRaw && typeof xpRaw === 'object' && !Array.isArray(xpRaw)
      ? (xpRaw as Record<string, unknown>)
      : null;

  const tzRaw = settingsMap.get('timezone');
  const timezone =
    typeof tzRaw === 'string' && isValidIanaTimezone(tzRaw) ? tzRaw : 'Asia/Makassar';

  const counts = {
    pending: 0,
    student: 0,
    teacher: 0,
    superadmin: 0,
    units: unitsCountRes.count ?? 0,
    activities: activitiesCountRes.count ?? 0,
    questions: questionsCountRes.count ?? 0,
  };

  for (const p of profilesRes.data ?? []) {
    if (!p.is_active) continue;
    counts[p.role] = (counts[p.role] ?? 0) + 1;
  }

  const thresholdRaw = Number(settingsMap.get('mastery_threshold'));
  const sessionSizeRaw = Number(settingsMap.get('session_size'));

  return {
    heartbeatAt: heartbeatRes.data?.beat_at ?? null,
    counts,
    settings: {
      masteryThreshold:
        Number.isFinite(thresholdRaw) && thresholdRaw >= 1 && thresholdRaw <= 100
          ? thresholdRaw
          : 70,
      sessionSize:
        Number.isFinite(sessionSizeRaw) && sessionSizeRaw >= 1 && sessionSizeRaw <= 30
          ? sessionSizeRaw
          : 8,
      timezone,
      maxAccountFailures: readNum(limitsObj, 'max_account_failures', 5),
      accountWindowMinutes: readNum(limitsObj, 'account_window_minutes', 15),
      maxIpFailures: readNum(limitsObj, 'max_ip_failures', 40),
      ipWindowMinutes: readNum(limitsObj, 'ip_window_minutes', 60),
      xpCorrectAnswer: readNum(xpObj, 'correct_answer', 10),
      xpMaterialCompleted: readNum(xpObj, 'material_completed', 5),
      xpSessionCompleted: readNum(xpObj, 'session_completed', 20),
      xpLevelAchieved: readNum(xpObj, 'level_achieved', 50),
    },
    recentImports: (importsRes.data ?? []).map((row) => ({
      id: row.id,
      source: row.source,
      status: row.status,
      summaryText: summarizeImportJob(row.summary),
      errorText: summarizeImportErrors(row.errors),
      createdAt: row.created_at,
    })),
    recentAudit: (auditRes.data ?? []).map((row) => ({
      id: row.id,
      action: row.action,
      entity: row.entity,
      entityId: row.entity_id,
      createdAt: row.created_at,
    })),
  };
}

export async function updateSystemSettings({
  adminClient,
  actorId,
  input,
}: {
  adminClient: AdminSystemClient;
  actorId: string;
  input: SystemSettingsInput;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = systemSettingsInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Pengaturan sistem tidak valid.',
    };
  }

  const v = parsed.data;
  const rows: Array<{ key: string; value: Json }> = [
    { key: 'mastery_threshold', value: v.masteryThreshold },
    { key: 'session_size', value: v.sessionSize },
    { key: 'timezone', value: v.timezone },
    {
      key: 'code_attempt_limits',
      value: {
        max_account_failures: v.maxAccountFailures,
        account_window_minutes: v.accountWindowMinutes,
        max_ip_failures: v.maxIpFailures,
        ip_window_minutes: v.ipWindowMinutes,
      },
    },
    {
      key: 'xp_rewards',
      value: {
        correct_answer: v.xpCorrectAnswer,
        material_completed: v.xpMaterialCompleted,
        session_completed: v.xpSessionCompleted,
        level_achieved: v.xpLevelAchieved,
      },
    },
  ];

  const { error } = await adminClient.from('app_settings').upsert(rows, { onConflict: 'key' });
  if (error) {
    return { ok: false, error: 'Gagal menyimpan pengaturan sistem.' };
  }

  await writeAuditLog(adminClient, {
    actorId,
    action: 'app_settings_updated',
    entity: 'app_settings',
    meta: {
      masteryThreshold: v.masteryThreshold,
      sessionSize: v.sessionSize,
      timezone: v.timezone,
    },
  });

  return { ok: true };
}

export async function recordManualHeartbeat({
  adminClient,
  actorId,
}: {
  adminClient: AdminSystemClient;
  actorId: string;
}): Promise<{ ok: true; beatAt: string } | { ok: false; error: string }> {
  const nowIso = new Date().toISOString();
  const { error } = await adminClient
    .from('heartbeat')
    .upsert({ id: 1, beat_at: nowIso }, { onConflict: 'id' });

  if (error) {
    return { ok: false, error: 'Gagal memperbarui heartbeat database.' };
  }

  await writeAuditLog(adminClient, {
    actorId,
    action: 'heartbeat_checked',
    entity: 'heartbeat',
    entityId: '1',
    meta: { beatAt: nowIso },
  });

  return { ok: true, beatAt: nowIso };
}
