import { describe, expect, it } from 'vitest';
import {
  addCalendarDays,
  buildUnitLevelIndicators,
  computeNextLevelProgress,
  computeStudyStreak,
  evaluateLevelAccess,
  getLocalDateKey,
  resolveSafeTimeZone,
} from '@/lib/mastery';

describe('Mastery threshold & level unlock rules (M5, FR-MST-1..3, D-01, D-03)', () => {
  it('treats 69% as not achieved and 70% as achieved with default threshold 70', () => {
    const below = computeNextLevelProgress({
      existing: null,
      scorePct: 69,
      threshold: 70,
      nowIso: '2026-11-28T10:00:00.000Z',
    });
    expect(below.status).toBe('in_progress');
    expect(below.newlyAchieved).toBe(false);
    expect(below.bestScorePct).toBe(69);
    expect(below.achievedAt).toBeNull();

    const exact = computeNextLevelProgress({
      existing: {
        status: below.status,
        best_score_pct: below.bestScorePct,
        attempts_count: below.attemptsCount,
        achieved_at: below.achievedAt,
      },
      scorePct: 70,
      threshold: 70,
      nowIso: '2026-11-28T10:05:00.000Z',
    });
    expect(exact.status).toBe('achieved');
    expect(exact.newlyAchieved).toBe(true);
    expect(exact.bestScorePct).toBe(70);
    expect(exact.attemptsCount).toBe(2);
    expect(exact.achievedAt).toBe('2026-11-28T10:05:00.000Z');
  });

  it('preserves achieved status and bestScorePct if a later attempt scores lower', () => {
    const retryLower = computeNextLevelProgress({
      existing: {
        status: 'achieved',
        best_score_pct: 87.5,
        attempts_count: 1,
        achieved_at: '2026-11-28T09:00:00.000Z',
      },
      scorePct: 40,
      threshold: 70,
      nowIso: '2026-11-28T11:00:00.000Z',
    });

    expect(retryLower.status).toBe('achieved');
    expect(retryLower.newlyAchieved).toBe(false);
    expect(retryLower.bestScorePct).toBe(87.5);
    expect(retryLower.attemptsCount).toBe(2);
    expect(retryLower.achievedAt).toBe('2026-11-28T09:00:00.000Z');
  });

  it('enforces sequential unlocks and allows teacher early unlock via level_unlocks', () => {
    const progressByLevel = new Map([['FND' as const, { status: 'in_progress' as const }]]);
    const unlockedLevels = new Set<'FND' | 'APP' | 'ADV' | 'MST'>(['ADV']);

    expect(evaluateLevelAccess({ level: 'FND', progressByLevel, unlockedLevels }).unlocked).toBe(
      true,
    );

    const appLocked = evaluateLevelAccess({ level: 'APP', progressByLevel, unlockedLevels });
    expect(appLocked.unlocked).toBe(false);
    expect(appLocked.lockReason).toBe('Selesaikan Level 1: Dasar dulu');

    const advTeacher = evaluateLevelAccess({ level: 'ADV', progressByLevel, unlockedLevels });
    expect(advTeacher.unlocked).toBe(true);
    expect(advTeacher.unlockedByTeacher).toBe(true);
    expect(advTeacher.unlockNote).toBe('Dibuka oleh guru');

    const mstLocked = evaluateLevelAccess({ level: 'MST', progressByLevel, unlockedLevels });
    expect(mstLocked.unlocked).toBe(false);
    expect(mstLocked.lockReason).toBe('Selesaikan Level 3: Lanjutan dulu');

    const indicators = buildUnitLevelIndicators({
      progressRows: [
        {
          level: 'FND',
          status: 'in_progress',
          best_score_pct: 69,
          last_score_pct: 69,
          attempts_count: 1,
        },
      ],
      unlockedLevels,
    });
    expect(indicators.map((i) => i.displayStatus)).toEqual([
      'in_progress',
      'locked',
      'not_started',
      'locked',
    ]);
  });
});

describe('Study days & streak calculation in Asia/Makassar (M5, FR-MST-6, D-08)', () => {
  it('resolves Asia/Makassar calendar day correctly across UTC midnight boundary', () => {
    expect(resolveSafeTimeZone('Invalid/Zone')).toBe('Asia/Makassar');
    // 2026-11-28 16:30 UTC == 2026-11-29 00:30 WITA (+08:00)
    const utcMoment = new Date('2026-11-28T16:30:00.000Z');
    expect(getLocalDateKey(utcMoment, 'Asia/Makassar')).toBe('2026-11-29');
    expect(getLocalDateKey(utcMoment, 'UTC')).toBe('2026-11-28');
  });

  it('computes currentStreak, bestStreak, broken streak, and Mon-Sun week strip', () => {
    // 2026-11-28 is a Saturday
    const active = computeStudyStreak(
      ['2026-11-20', '2026-11-21', '2026-11-22', '2026-11-26', '2026-11-27', '2026-11-28'],
      '2026-11-28',
    );
    expect(active.currentStreak).toBe(3);
    expect(active.bestStreak).toBe(3);
    expect(active.studiedToday).toBe(true);
    expect(active.totalStudyDays).toBe(6);
    expect(active.currentWeekDays).toHaveLength(7);
    expect(active.currentWeekDays[0]?.dayShort).toBe('Sen');
    expect(active.currentWeekDays[0]?.dateKey).toBe('2026-11-23');
    expect(active.currentWeekDays[5]?.isToday).toBe(true);
    expect(active.currentWeekDays[5]?.studied).toBe(true);
    expect(active.currentWeekDays[6]?.isFuture).toBe(true);

    // Missed 2026-11-29 and checking on 2026-11-30 -> streak broken (0), bestStreak preserved (3)
    const broken = computeStudyStreak(
      ['2026-11-26', '2026-11-27', '2026-11-28'],
      addCalendarDays('2026-11-28', 2),
    );
    expect(broken.currentStreak).toBe(0);
    expect(broken.bestStreak).toBe(3);
    expect(broken.studiedToday).toBe(false);
  });
});
