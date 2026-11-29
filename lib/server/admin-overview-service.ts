import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { addCalendarDays, getLocalDateKey } from '@/lib/mastery/streak';
import type {
  AdminSystemAuditEntry,
  AdminSystemImportJob,
} from '@/lib/server/admin-system-service';
import type { Database, Json } from '@/lib/supabase/database.types';

export type AdminOverviewClient = SupabaseClient<Database>;

export interface AdminDailyActivityPoint {
  dateKey: string;
  label: string;
  shortDate: string;
  activeStudents: number;
  finishedSessions: number;
}

export interface AdminOverviewDashboardData {
  heartbeatAt: string | null;
  timezone: string;
  counts: {
    totalTeachers: number;
    activeTeachers: number;
    editableTeachers: number;
    activeStudents: number;
    connectedStudents: number;
    pendingUsers: number;
    totalUnits: number;
    publishedUnits: number;
    verifiedUnits: number;
    draftUnits: number;
    totalActivities: number;
    totalQuestions: number;
  };
  dailyActivity7d: AdminDailyActivityPoint[];
  recentAudit: AdminSystemAuditEntry[];
  recentImports: AdminSystemImportJob[];
}

function isValidIanaTimezone(timeZone: string): boolean {
  const trimmed = timeZone.trim();
  if (!trimmed || trimmed.length > 80) return false;
  try {
    new Intl.DateTimeFormat('id-ID', { timeZone: trimmed });
    return true;
  } catch {
    return false;
  }
}

function summarizeImportJob(summary: Json): string {
  if (!summary || typeof summary !== 'object' || Array.isArray(summary)) {
    return 'Ringkasan tidak tersedia';
  }
  const rec = summary as Record<string, unknown>;
  const parts: string[] = [];
  if (typeof rec.unitsCreated === 'number') parts.push(`${rec.unitsCreated} bab baru`);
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

function buildAdminDailyActivitySeries(
  todayKey: string,
  activeByDay: Map<string, Set<string>>,
  sessionsByDay: Map<string, number>,
): AdminDailyActivityPoint[] {
  const weekdayFmt = new Intl.DateTimeFormat('id-ID', { weekday: 'short', timeZone: 'UTC' });
  const dateFmt = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

  const points: AdminDailyActivityPoint[] = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const dateKey = addCalendarDays(todayKey, offset);
    const utcMidday = new Date(`${dateKey}T12:00:00Z`);
    const rawWeekday = weekdayFmt.format(utcMidday).replace('.', '');
    const label = rawWeekday.charAt(0).toUpperCase() + rawWeekday.slice(1);
    const shortDate = dateFmt.format(utcMidday);
    points.push({
      dateKey,
      label,
      shortDate,
      activeStudents: activeByDay.get(dateKey)?.size ?? 0,
      finishedSessions: sessionsByDay.get(dateKey) ?? 0,
    });
  }
  return points;
}

/**
 * Mengambil statistik terpusat untuk Beranda Admin (`/admin`):
 * ringkasan pengguna & kurikulum, aktivitas belajar 7 hari lintas semua kelas, kesehatan sistem,
 * serta catatan audit & impor terbaru. Tidak pernah membaca `teacher_notes` maupun `question_keys`.
 */
export async function getAdminOverviewDashboardData({
  adminClient,
}: {
  adminClient: AdminOverviewClient;
}): Promise<AdminOverviewDashboardData> {
  const broadLookbackIso = new Date(Date.now() - 9 * 24 * 60 * 60 * 1000).toISOString();

  const [
    heartbeatRes,
    settingsRes,
    profilesRes,
    teacherSettingsRes,
    activeMembershipsRes,
    unitsRes,
    activitiesCountRes,
    questionsCountRes,
    attemptsRes,
    importsRes,
    auditRes,
  ] = await Promise.all([
    adminClient.from('heartbeat').select('beat_at').eq('id', 1).maybeSingle(),
    adminClient.from('app_settings').select('key, value'),
    adminClient.from('profiles').select('id, role, is_active'),
    adminClient.from('teacher_settings').select('teacher_id, can_edit_content'),
    adminClient.from('teacher_students').select('student_id').eq('status', 'active'),
    adminClient.from('units').select('id, status'),
    adminClient.from('activities').select('id', { count: 'exact', head: true }),
    adminClient.from('questions').select('id', { count: 'exact', head: true }),
    adminClient
      .from('attempts')
      .select('student_id, started_at, finished_at, status')
      .gte('started_at', broadLookbackIso),
    adminClient
      .from('import_jobs')
      .select('id, source, status, summary, errors, created_at')
      .order('created_at', { ascending: false })
      .limit(5),
    adminClient
      .from('audit_log')
      .select('id, action, entity, entity_id, created_at')
      .order('created_at', { ascending: false })
      .limit(6),
  ]);

  const settingsMap = new Map<string, Json>();
  for (const row of settingsRes.data ?? []) {
    settingsMap.set(row.key, row.value);
  }
  const tzRaw = settingsMap.get('timezone');
  const timezone =
    typeof tzRaw === 'string' && isValidIanaTimezone(tzRaw) ? tzRaw : 'Asia/Makassar';

  let totalTeachers = 0;
  let activeTeachers = 0;
  let activeStudents = 0;
  let pendingUsers = 0;
  const activeStudentIds = new Set<string>();

  for (const profile of profilesRes.data ?? []) {
    if (profile.role === 'teacher') {
      totalTeachers += 1;
      if (profile.is_active) activeTeachers += 1;
    } else if (profile.role === 'student' && profile.is_active) {
      activeStudents += 1;
      activeStudentIds.add(profile.id);
    } else if (profile.role === 'pending' && profile.is_active) {
      pendingUsers += 1;
    }
  }

  let editableTeachers = 0;
  for (const ts of teacherSettingsRes.data ?? []) {
    if (ts.can_edit_content) editableTeachers += 1;
  }

  const connectedStudentIds = new Set<string>();
  for (const m of activeMembershipsRes.data ?? []) {
    if (activeStudentIds.has(m.student_id)) {
      connectedStudentIds.add(m.student_id);
    }
  }

  let publishedUnits = 0;
  let verifiedUnits = 0;
  let draftUnits = 0;
  const unitRows = unitsRes.data ?? [];
  for (const unit of unitRows) {
    if (unit.status === 'published') publishedUnits += 1;
    else if (unit.status === 'verified') verifiedUnits += 1;
    else draftUnits += 1;
  }

  const todayKey = getLocalDateKey(new Date(), timezone);
  const sevenDaysAgoKey = addCalendarDays(todayKey, -6);
  const activeByDay = new Map<string, Set<string>>();
  const sessionsByDay = new Map<string, number>();

  for (const attempt of attemptsRes.data ?? []) {
    const ts = attempt.finished_at ?? attempt.started_at;
    const dayKey = getLocalDateKey(new Date(ts), timezone);
    if (dayKey < sevenDaysAgoKey || dayKey > todayKey) continue;

    if (attempt.status === 'finished') {
      const set = activeByDay.get(dayKey) ?? new Set<string>();
      set.add(attempt.student_id);
      activeByDay.set(dayKey, set);
      sessionsByDay.set(dayKey, (sessionsByDay.get(dayKey) ?? 0) + 1);
    }
  }

  return {
    heartbeatAt: heartbeatRes.data?.beat_at ?? null,
    timezone,
    counts: {
      totalTeachers,
      activeTeachers,
      editableTeachers,
      activeStudents,
      connectedStudents: connectedStudentIds.size,
      pendingUsers,
      totalUnits: unitRows.length,
      publishedUnits,
      verifiedUnits,
      draftUnits,
      totalActivities: activitiesCountRes.count ?? 0,
      totalQuestions: questionsCountRes.count ?? 0,
    },
    dailyActivity7d: buildAdminDailyActivitySeries(todayKey, activeByDay, sessionsByDay),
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
