export const MASTERY_LEVEL_ORDER = ['FND', 'APP', 'ADV', 'MST'] as const;

export type MasteryLevelCode = (typeof MASTERY_LEVEL_ORDER)[number];
export type UnitLevelProgressStatus = 'not_started' | 'in_progress' | 'achieved';
export type MasteryDisplayStatus = UnitLevelProgressStatus | 'locked';

export interface MasteryLevelMeta {
  levelNumber: 1 | 2 | 3 | 4;
  title: string;
  sub: string;
  shortLabel: string;
  fullLabel: string;
}

export const MASTERY_LEVEL_META: Record<MasteryLevelCode, MasteryLevelMeta> = {
  FND: {
    levelNumber: 1,
    title: 'Level 1',
    sub: 'Dasar',
    shortLabel: 'Lv. 1',
    fullLabel: 'Level 1: Dasar',
  },
  APP: {
    levelNumber: 2,
    title: 'Level 2',
    sub: 'Penerapan',
    shortLabel: 'Lv. 2',
    fullLabel: 'Level 2: Penerapan',
  },
  ADV: {
    levelNumber: 3,
    title: 'Level 3',
    sub: 'Lanjutan',
    shortLabel: 'Lv. 3',
    fullLabel: 'Level 3: Lanjutan',
  },
  MST: {
    levelNumber: 4,
    title: 'Level 4',
    sub: 'Mahir',
    shortLabel: 'Lv. 4',
    fullLabel: 'Level 4: Mahir',
  },
};

export interface XpRewardsConfig {
  correct_answer: number;
  material_completed: number;
  session_completed: number;
  level_achieved: number;
}

export const DEFAULT_MASTERY_THRESHOLD = 70;
export const DEFAULT_TIMEZONE = 'Asia/Makassar';
export const DEFAULT_XP_REWARDS: XpRewardsConfig = {
  correct_answer: 10,
  material_completed: 5,
  session_completed: 20,
  level_achieved: 50,
};

export interface UnitLevelProgressSnapshot {
  level: MasteryLevelCode;
  status: UnitLevelProgressStatus;
  best_score_pct: number;
  last_score_pct: number;
  attempts_count: number;
  achieved_at?: string | null;
}

export interface LevelAccessResult {
  unlocked: boolean;
  unlockedByTeacher: boolean;
  lockReason: string | null;
  unlockNote: string | null;
}

export interface UnitLevelIndicatorState {
  level: MasteryLevelCode;
  status: MasteryDisplayStatus;
  progressStatus: UnitLevelProgressStatus;
  displayStatus: MasteryDisplayStatus;
  bestScorePct: number;
  lastScorePct: number;
  attemptsCount: number;
  achievedAt: string | null;
  unlocked: boolean;
  unlockedByTeacher: boolean;
  lockReason: string | null;
  unlockNote: string | null;
}

export interface NextLevelProgressComputation {
  attemptsCount: number;
  lastScorePct: number;
  bestScorePct: number;
  previousStatus: UnitLevelProgressStatus;
  status: UnitLevelProgressStatus;
  newlyAchieved: boolean;
  achievedAt: string | null;
}

/**
 * Mengembalikan level penguasaan sebelumnya, atau null untuk FND.
 */
export function getPreviousMasteryLevel(level: MasteryLevelCode): MasteryLevelCode | null {
  const idx = MASTERY_LEVEL_ORDER.indexOf(level);
  if (idx <= 0) return null;
  return MASTERY_LEVEL_ORDER[idx - 1] ?? null;
}

/**
 * Mengembalikan level penguasaan berikutnya, atau null untuk MST.
 */
export function getNextMasteryLevel(level: MasteryLevelCode): MasteryLevelCode | null {
  const idx = MASTERY_LEVEL_ORDER.indexOf(level);
  if (idx < 0 || idx >= MASTERY_LEVEL_ORDER.length - 1) return null;
  return MASTERY_LEVEL_ORDER[idx + 1] ?? null;
}

/**
 * Mengevaluasi hak akses ke suatu level berdasarkan aturan D-03:
 * FND selalu terbuka; level berikutnya terbuka jika level sebelumnya `achieved`
 * atau ada entri `level_unlocks` dari guru.
 */
export function evaluateLevelAccess(input: {
  level: MasteryLevelCode;
  progressByLevel: ReadonlyMap<MasteryLevelCode, Pick<UnitLevelProgressSnapshot, 'status'>>;
  unlockedLevels: ReadonlySet<MasteryLevelCode>;
}): LevelAccessResult {
  const { level, progressByLevel, unlockedLevels } = input;
  const prev = getPreviousMasteryLevel(level);
  if (!prev) {
    return {
      unlocked: true,
      unlockedByTeacher: false,
      lockReason: null,
      unlockNote: null,
    };
  }

  const prevAchieved = progressByLevel.get(prev)?.status === 'achieved';
  if (prevAchieved) {
    return {
      unlocked: true,
      unlockedByTeacher: false,
      lockReason: null,
      unlockNote: null,
    };
  }

  if (unlockedLevels.has(level)) {
    return {
      unlocked: true,
      unlockedByTeacher: true,
      lockReason: null,
      unlockNote: 'Dibuka oleh guru',
    };
  }

  return {
    unlocked: false,
    unlockedByTeacher: false,
    lockReason: `Selesaikan ${MASTERY_LEVEL_META[prev].fullLabel} dulu`,
    unlockNote: null,
  };
}

/**
 * Menghitung pembaruan baris `unit_level_progress` setelah sesi selesai (FR-MST-2, D-01).
 * Status `achieved` tidak pernah turun meski percobaan ulang mendapat skor di bawah ambang.
 */
export function computeNextLevelProgress(input: {
  existing?: Pick<
    UnitLevelProgressSnapshot,
    'status' | 'best_score_pct' | 'attempts_count' | 'achieved_at'
  > | null;
  scorePct: number;
  threshold: number;
  nowIso: string;
}): NextLevelProgressComputation {
  const { existing, scorePct, threshold, nowIso } = input;
  const normalizedScore = Number.isFinite(scorePct)
    ? Math.min(100, Math.max(0, Math.round((scorePct + Number.EPSILON) * 100) / 100))
    : 0;
  const normalizedThreshold = Number.isFinite(threshold) ? threshold : DEFAULT_MASTERY_THRESHOLD;

  const previousStatus: UnitLevelProgressStatus = existing?.status ?? 'not_started';
  const prevBest = Number(existing?.best_score_pct ?? 0);
  const bestScorePct = Math.max(Number.isFinite(prevBest) ? prevBest : 0, normalizedScore);
  const attemptsCount = (existing?.attempts_count ?? 0) + 1;

  const wasAchieved = previousStatus === 'achieved';
  const isAchieved = wasAchieved || bestScorePct >= normalizedThreshold;
  const status: UnitLevelProgressStatus = isAchieved ? 'achieved' : 'in_progress';
  const newlyAchieved = !wasAchieved && isAchieved;
  const achievedAt = existing?.achieved_at ?? (newlyAchieved ? nowIso : null);

  return {
    attemptsCount,
    lastScorePct: normalizedScore,
    bestScorePct,
    previousStatus,
    status,
    newlyAchieved,
    achievedAt,
  };
}

/**
 * Menyusun status lengkap 4 indikator penguasaan untuk 1 unit.
 */
export function buildUnitLevelIndicators(input: {
  progressRows: readonly UnitLevelProgressSnapshot[];
  unlockedLevels?: ReadonlySet<MasteryLevelCode>;
}): UnitLevelIndicatorState[] {
  const progressByLevel = new Map(input.progressRows.map((row) => [row.level, row]));
  const unlockedLevels = input.unlockedLevels ?? new Set<MasteryLevelCode>();

  return MASTERY_LEVEL_ORDER.map((level) => {
    const found = progressByLevel.get(level);
    const progressStatus: UnitLevelProgressStatus = found?.status ?? 'not_started';
    const access = evaluateLevelAccess({ level, progressByLevel, unlockedLevels });
    const displayStatus: MasteryDisplayStatus =
      !access.unlocked && progressStatus === 'not_started' ? 'locked' : progressStatus;

    return {
      level,
      status: displayStatus,
      progressStatus,
      displayStatus,
      bestScorePct: Number(found?.best_score_pct ?? 0),
      lastScorePct: Number(found?.last_score_pct ?? 0),
      attemptsCount: found?.attempts_count ?? 0,
      achievedAt: found?.achieved_at ?? null,
      unlocked: access.unlocked,
      unlockedByTeacher: access.unlockedByTeacher,
      lockReason: access.lockReason,
      unlockNote: access.unlockNote,
    };
  });
}
