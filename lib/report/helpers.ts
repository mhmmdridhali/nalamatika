import { addCalendarDays, formatDateInTimeZone, getLocalDateKey } from '@/lib/mastery/streak';

export type ReportPreset = '30d' | 'semester' | 'all' | 'custom';

export interface ReportDateRange {
  preset: ReportPreset;
  periodStart: string;
  periodEnd: string;
}

export interface WeakTopicSourceRow {
  topicTag: string | null;
  isCorrect: boolean | null;
}

export interface WeakTopicSummary {
  tag: string;
  wrongCount: number;
  attemptCount: number;
}

const ISO_DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Memastikan string berformat tanggal `YYYY-MM-DD` yang valid di kalender UTC.
 */
export function parseIsoDateKey(value: string): string | null {
  const trimmed = value.trim();
  if (!ISO_DATE_KEY_REGEX.test(trimmed)) {
    return null;
  }

  const [yearText, monthText, dayText] = trimmed.split('-');
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() + 1 !== month ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }

  return trimmed;
}

/**
 * Membuat slug nama siswa yang aman untuk nama berkas PDF tanpa karakter spesial.
 */
export function slugifyStudentName(name: string): string {
  const normalized = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

  return normalized.length > 0 ? normalized : 'siswa';
}

/**
 * Format nama berkas laporan PDF kanonik sesuai `Spec.md` & `PRD.md`:
 * `Laporan-Belajar_{nama-siswa-slug}_{YYYY-MM-DD}.pdf`.
 */
export function buildReportFilename(studentName: string, generatedDateKey: string): string {
  const safeDate = parseIsoDateKey(generatedDateKey) ?? '2026-01-01';
  return `Laporan-Belajar_${slugifyStudentName(studentName)}_${safeDate}.pdf`;
}

/**
 * Menghitung rentang tanggal (`periodStart` .. `periodEnd`) berdasarkan preset laporan.
 * Semester di Indonesia: Ganjil (Jul–Des) dan Genap (Jan–Jun).
 */
export function resolveReportPresetRange(params: {
  preset: ReportPreset;
  timeZone: string;
  now?: Date;
  customStart?: string | null;
  customEnd?: string | null;
  earliestActivityDateKey?: string | null;
}): ReportDateRange {
  const now = params.now ?? new Date();
  const todayKey = getLocalDateKey(now, params.timeZone);

  if (params.preset === 'custom') {
    const start = params.customStart ? parseIsoDateKey(params.customStart) : null;
    const end = params.customEnd ? parseIsoDateKey(params.customEnd) : null;
    if (start && end) {
      return start <= end
        ? { preset: 'custom', periodStart: start, periodEnd: end }
        : { preset: 'custom', periodStart: end, periodEnd: start };
    }
    if (start) {
      return {
        preset: 'custom',
        periodStart: start,
        periodEnd: start <= todayKey ? todayKey : start,
      };
    }
    if (end) {
      return {
        preset: 'custom',
        periodStart: addCalendarDays(end, -29),
        periodEnd: end,
      };
    }
  }

  if (params.preset === 'semester') {
    const [yearText, monthText] = todayKey.split('-');
    const year = Number(yearText);
    const month = Number(monthText);
    const semesterStart = month >= 7 ? `${year}-07-01` : `${year}-01-01`;
    return {
      preset: 'semester',
      periodStart: semesterStart,
      periodEnd: todayKey,
    };
  }

  if (params.preset === 'all') {
    const earliest = params.earliestActivityDateKey
      ? parseIsoDateKey(params.earliestActivityDateKey)
      : null;
    const start = earliest && earliest <= todayKey ? earliest : addCalendarDays(todayKey, -364);
    return {
      preset: 'all',
      periodStart: start,
      periodEnd: todayKey,
    };
  }

  return {
    preset: '30d',
    periodStart: addCalendarDays(todayKey, -29),
    periodEnd: todayKey,
  };
}

/**
 * Mengelompokkan topik yang masih perlu perhatian berdasarkan jawaban salah (`isCorrect === false`)
 * dengan urutan jumlah salah terbanyak, maksimal `limit` (default 5).
 */
export function aggregateWeakTopicTags(
  rows: readonly WeakTopicSourceRow[],
  limit = 5,
): WeakTopicSummary[] {
  const map = new Map<string, { wrongCount: number; attemptCount: number }>();

  for (const row of rows) {
    const tag = row.topicTag?.trim();
    if (!tag || row.isCorrect === null) {
      continue;
    }

    const current = map.get(tag) ?? { wrongCount: 0, attemptCount: 0 };
    current.attemptCount += 1;
    if (row.isCorrect === false) {
      current.wrongCount += 1;
    }
    map.set(tag, current);
  }

  return Array.from(map.entries())
    .filter(([, counts]) => counts.wrongCount > 0)
    .sort((a, b) => {
      if (b[1].wrongCount !== a[1].wrongCount) {
        return b[1].wrongCount - a[1].wrongCount;
      }
      if (b[1].attemptCount !== a[1].attemptCount) {
        return b[1].attemptCount - a[1].attemptCount;
      }
      return a[0].localeCompare(b[0], 'id-ID');
    })
    .slice(0, limit)
    .map(([tag, counts]) => ({
      tag,
      wrongCount: counts.wrongCount,
      attemptCount: counts.attemptCount,
    }));
}

/**
 * Mengonversi rentang tanggal `YYYY-MM-DD` menjadi string berbahasa Indonesia yang mudah dibaca.
 */
export function formatPeriodRangeId(
  periodStart: string,
  periodEnd: string,
  timeZone: string,
): string {
  const startIso = `${periodStart}T12:00:00Z`;
  const endIso = `${periodEnd}T12:00:00Z`;
  return `${formatDateInTimeZone(startIso, timeZone)} – ${formatDateInTimeZone(endIso, timeZone)}`;
}
