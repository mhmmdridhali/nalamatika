import { Star } from 'lucide-react';
import { APP_COPY } from '@/lib/config/copy';
import type { StudyStreakSummary } from '@/lib/mastery/streak';

export function XpBadge({
  totalXp,
  prefix = '',
  className,
}: {
  totalXp: number;
  prefix?: string;
  className?: string;
}) {
  return (
    <span
      className={[
        'tabular-nums inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--berry)] bg-[var(--berry-soft)] px-3 py-1 text-sm font-bold text-[var(--ink)]',
        className ?? '',
      ]
        .join(' ')
        .trim()}
      aria-label={`${prefix}${totalXp} ${APP_COPY.student.xpLabel}`}
    >
      <Star
        size={15}
        strokeWidth={2}
        aria-hidden="true"
        className="shrink-0 fill-[var(--berry)] text-[var(--berry)]"
      />
      <span>
        {prefix}
        {totalXp}
      </span>
      <span className="text-xs font-semibold text-[var(--ink-muted)]">poin</span>
    </span>
  );
}

/**
 * Strip 7 hari belajar minggu berjalan (Design.md bagian 2.1, 5, & 9).
 * Catatan kontras WCAG: `--mustard` hanya dipakai sebagai isian dengan teks `--ink`,
 * tidak pernah sebagai warna teks/garis/ikon tunggal, dan tanpa ikon api.
 */
export function StudyDaysStrip({
  streak,
  variant = 'compact',
}: {
  streak: StudyStreakSummary;
  variant?: 'compact' | 'full';
}) {
  const streakText =
    streak.currentStreak > 0
      ? `Rangkaian ${streak.currentStreak} hari`
      : APP_COPY.student.streakBrokenPrompt;

  if (variant === 'compact') {
    return (
      <div className="inline-flex flex-wrap items-center gap-2.5 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] px-3 py-1.5 sm:rounded-full">
        <div
          className="flex items-center gap-1"
          aria-label="Hari belajar pekan ini (Senin sampai Minggu)"
        >
          {streak.currentWeekDays.map((day) => (
            <span
              key={day.dateKey}
              title={`${day.dayLabel}: ${day.studied ? 'Ada aktivitas belajar' : 'Belum ada aktivitas'}`}
              className={[
                'inline-flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-bold tabular-nums',
                day.studied
                  ? 'border-[var(--gold-press)] bg-[var(--gold)] text-[var(--on-gold)]'
                  : day.isToday
                    ? 'border-[var(--forest)] bg-[var(--surface)] text-[var(--ink)]'
                    : 'border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink-muted)]',
              ].join(' ')}
            >
              {day.dayShort.slice(0, 1)}
            </span>
          ))}
        </div>

        <span className="tabular-nums text-xs font-semibold text-[var(--ink)]">{streakText}</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5">
        {streak.currentWeekDays.map((day) => (
          <div
            key={day.dateKey}
            aria-label={`${day.dayLabel} tanggal ${day.dayNumber}: ${
              day.studied ? 'selesai minimal 1 aktivitas' : 'belum ada aktivitas'
            }`}
            className={[
              'flex flex-col items-center justify-center gap-1 rounded-[12px] border px-1 py-2.5 text-center',
              day.studied
                ? 'border-[var(--gold-press)] bg-[var(--gold)] text-[var(--on-gold)]'
                : day.isToday
                  ? 'border-2 border-[var(--forest)] bg-[var(--surface)] text-[var(--ink)]'
                  : 'border-[var(--line)] bg-[var(--paper)] text-[var(--ink-muted)]',
            ].join(' ')}
          >
            <span className="text-[11px] font-semibold">{day.dayShort}</span>
            <span className="tabular-nums font-display text-base font-bold leading-none">
              {day.dayNumber}
            </span>
            <span className="whitespace-nowrap text-[10px] font-medium">
              {day.studied ? (
                'Aktif'
              ) : day.isToday ? (
                <>
                  <span className="sm:hidden" aria-label="Hari ini">
                    Kini
                  </span>
                  <span className="hidden sm:inline">Hari ini</span>
                </>
              ) : (
                '—'
              )}
            </span>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] px-4 py-3 text-sm">
        <div>
          <p className="text-xs font-medium text-[var(--ink-muted)]">
            {APP_COPY.progress.currentStreakLabel}
          </p>
          <p className="tabular-nums font-display text-lg font-bold text-[var(--ink)]">
            {streak.currentStreak > 0
              ? `Rangkaian ${streak.currentStreak} hari`
              : APP_COPY.student.streakBrokenPrompt}
          </p>
        </div>

        <div className="text-left sm:text-right">
          <p className="text-xs font-medium text-[var(--ink-muted)]">
            {APP_COPY.progress.bestStreakLabel}
          </p>
          <p className="tabular-nums font-display text-lg font-bold text-[var(--ink)]">
            {streak.bestStreak} hari
          </p>
        </div>
      </div>
    </div>
  );
}
