import { DEFAULT_TIMEZONE } from '@/lib/mastery/rules';

export interface StudyWeekDayItem {
  dateKey: string;
  dayShort: string;
  dayLabel: string;
  dayNumber: number;
  studied: boolean;
  isToday: boolean;
  isFuture: boolean;
}

export interface StudyStreakSummary {
  currentStreak: number;
  bestStreak: number;
  totalStudyDays: number;
  studiedToday: boolean;
  todayKey: string;
  currentWeekDays: StudyWeekDayItem[];
}

const WEEK_DAYS_ID: ReadonlyArray<{ short: string; label: string }> = [
  { short: 'Sen', label: 'Senin' },
  { short: 'Sel', label: 'Selasa' },
  { short: 'Rab', label: 'Rabu' },
  { short: 'Kam', label: 'Kamis' },
  { short: 'Jum', label: 'Jumat' },
  { short: 'Sab', label: 'Sabtu' },
  { short: 'Min', label: 'Minggu' },
];

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Memastikan zona waktu IANA valid; fallback ke `Asia/Makassar` (`D-08`).
 */
export function resolveSafeTimeZone(raw: unknown): string {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return DEFAULT_TIMEZONE;
  }
  const candidate = raw.trim();
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: candidate }).format(new Date());
    return candidate;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

/**
 * Mengembalikan kunci tanggal kalender `YYYY-MM-DD` pada zona waktu target.
 */
export function getLocalDateKey(date: Date, timeZone: string): string {
  const safeTz = resolveSafeTimeZone(timeZone);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

function parseDateKeyUtc(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map((n) => Number(n));
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
}

/**
 * Menambah atau mengurangi hari kalender pada format `YYYY-MM-DD`.
 */
export function addCalendarDays(dateKey: string, deltaDays: number): string {
  const utcDate = parseDateKeyUtc(dateKey);
  utcDate.setUTCDate(utcDate.getUTCDate() + deltaDays);
  const y = utcDate.getUTCFullYear();
  const m = String(utcDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(utcDate.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Menghitung rangkaian hari belajar (currentStreak, bestStreak) dan strip 7 hari minggu berjalan (Sen–Min).
 */
export function computeStudyStreak(
  studyDayKeys: readonly string[],
  todayKey: string,
): StudyStreakSummary {
  const validSet = new Set<string>();
  for (const key of studyDayKeys) {
    if (DATE_KEY_PATTERN.test(key)) {
      validSet.add(key);
    }
  }

  const sortedUnique = [...validSet].sort();
  let bestStreak = 0;
  let running = 0;
  let prevKey: string | null = null;

  for (const key of sortedUnique) {
    if (prevKey && addCalendarDays(prevKey, 1) === key) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > bestStreak) {
      bestStreak = running;
    }
    prevKey = key;
  }

  const studiedToday = validSet.has(todayKey);
  const yesterdayKey = addCalendarDays(todayKey, -1);

  let currentStreak = 0;
  let cursor = studiedToday ? todayKey : validSet.has(yesterdayKey) ? yesterdayKey : null;
  while (cursor && validSet.has(cursor)) {
    currentStreak += 1;
    cursor = addCalendarDays(cursor, -1);
  }

  // Hitung Senin (index 0) s.d. Minggu (index 6) pada pekan berjalan
  const todayUtc = parseDateKeyUtc(todayKey);
  const jsDay = todayUtc.getUTCDay(); // 0 = Min, 1 = Sen, ..., 6 = Sab
  const daysSinceMonday = (jsDay + 6) % 7;
  const mondayKey = addCalendarDays(todayKey, -daysSinceMonday);

  const currentWeekDays: StudyWeekDayItem[] = WEEK_DAYS_ID.map((meta, idx) => {
    const dateKey = addCalendarDays(mondayKey, idx);
    const dayNumber = Number(dateKey.slice(8, 10));
    return {
      dateKey,
      dayShort: meta.short,
      dayLabel: meta.label,
      dayNumber,
      studied: validSet.has(dateKey),
      isToday: dateKey === todayKey,
      isFuture: dateKey > todayKey,
    };
  });

  return {
    currentStreak,
    bestStreak,
    totalStudyDays: sortedUnique.length,
    studiedToday,
    todayKey,
    currentWeekDays,
  };
}

/**
 * Memformat stempel waktu ISO ke bahasa Indonesia pada zona waktu `app_settings.timezone`.
 */
export function formatDateTimeInTimeZone(iso: string, timeZone: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const safeTz = resolveSafeTimeZone(timeZone);
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: safeTz,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/**
 * Memformat tanggal ringkas (tanpa jam) pada zona waktu `app_settings.timezone`.
 */
export function formatDateInTimeZone(iso: string, timeZone: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const safeTz = resolveSafeTimeZone(timeZone);
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: safeTz,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}
