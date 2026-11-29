'use client';

import { useState } from 'react';
import { Lock, Unlock } from 'lucide-react';
import { MasteryShapeIcon } from '@/components/ui/mastery-icons';
import {
  MASTERY_LEVEL_META,
  type MasteryDisplayStatus,
  type MasteryLevelCode,
  type UnitLevelIndicatorState,
} from '@/lib/mastery/rules';

const STATUS_LABELS: Record<MasteryDisplayStatus, string> = {
  not_started: 'Belum dimulai',
  in_progress: 'Sedang dikerjakan',
  achieved: 'Tercapai',
  locked: 'Terkunci',
};

const LEVEL_PASTEL_SURFACE: Record<MasteryLevelCode, string> = {
  FND: 'border-[var(--lvl-1-border)] bg-[var(--lvl-1-bg)]',
  APP: 'border-[var(--lvl-2-border)] bg-[var(--lvl-2-bg)]',
  ADV: 'border-[var(--lvl-3-border)] bg-[var(--lvl-3-bg)]',
  MST: 'border-[var(--lvl-4-border)] bg-[var(--lvl-4-bg)]',
};

const LEVEL_PASTEL_TEXT: Record<MasteryLevelCode, string> = {
  FND: 'text-[var(--lvl-1-fg)]',
  APP: 'text-[var(--lvl-2-fg)]',
  ADV: 'text-[var(--lvl-3-fg)]',
  MST: 'text-[var(--lvl-4-fg)]',
};

export interface MasteryIndicatorsRowProps {
  indicators: readonly UnitLevelIndicatorState[];
  variant: 'mini' | 'full';
  columns?: 2 | 4;
  className?: string;
}

/**
 * Menampilkan empat indikator penguasaan pada kurva mini (peta belajar)
 * atau varian penuh (drawer detail bab & halaman Kemajuan).
 */
export function MasteryIndicatorsRow({
  indicators,
  variant,
  columns = 4,
  className,
}: MasteryIndicatorsRowProps) {
  const [selectedLockedLevel, setSelectedLockedLevel] = useState<MasteryLevelCode | null>(null);

  if (variant === 'mini') {
    const achievedCount = indicators.filter((i) => i.displayStatus === 'achieved').length;
    return (
      <div
        className={['inline-flex items-center gap-1.5', className ?? ''].join(' ').trim()}
        aria-label={`Empat indikator penguasaan (${achievedCount} dari 4 tercapai)`}
      >
        {indicators.map((ind, idx) => (
          <span key={ind.level} className="inline-flex items-center gap-1.5">
            <MasteryShapeIcon
              level={ind.level}
              status={ind.displayStatus}
              size={18}
              reason={ind.lockReason ?? ind.unlockNote}
            />
            {idx < indicators.length - 1 && (
              <svg
                width="10"
                height="6"
                viewBox="0 0 10 6"
                fill="none"
                aria-hidden="true"
                className="shrink-0"
              >
                <path
                  d={idx % 2 === 0 ? 'M0 4 C3 4, 7 2, 10 2' : 'M0 2 C3 2, 7 4, 10 4'}
                  stroke={ind.displayStatus === 'achieved' ? 'var(--forest)' : 'var(--line-strong)'}
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            )}
          </span>
        ))}
      </div>
    );
  }

  const activeLocked = selectedLockedLevel
    ? indicators.find((i) => i.level === selectedLockedLevel && i.displayStatus === 'locked')
    : null;

  const gridClass =
    columns === 2
      ? 'grid grid-cols-1 gap-3 sm:grid-cols-2'
      : 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4';

  return (
    <div className={['space-y-3', className ?? ''].join(' ').trim()}>
      {/* Kurva penghubung 4 titik pada mode 4 kolom penuh */}
      {columns === 4 && (
        <div className="hidden items-center justify-between px-10 lg:flex" aria-hidden="true">
          {indicators.map((ind, idx) => (
            <div key={ind.level} className="flex flex-1 items-center last:flex-none">
              <span
                className={[
                  'h-2.5 w-2.5 rounded-full border-2',
                  ind.displayStatus === 'achieved'
                    ? 'border-[var(--forest)] bg-[var(--forest)]'
                    : ind.displayStatus === 'in_progress'
                      ? 'border-[var(--forest)] bg-[var(--forest-soft)]'
                      : 'border-[var(--line-strong)] bg-[var(--surface)]',
                ].join(' ')}
              />
              {idx < indicators.length - 1 && (
                <svg
                  viewBox="0 0 100 12"
                  preserveAspectRatio="none"
                  className="mx-1.5 h-3 flex-1"
                  fill="none"
                >
                  <path
                    d={idx % 2 === 0 ? 'M0 8 C30 8, 70 4, 100 4' : 'M0 4 C30 4, 70 8, 100 8'}
                    stroke={
                      ind.displayStatus === 'achieved' ? 'var(--forest)' : 'var(--line-strong)'
                    }
                    strokeWidth="2"
                    strokeDasharray={ind.displayStatus === 'achieved' ? undefined : '4 4'}
                  />
                </svg>
              )}
            </div>
          ))}
        </div>
      )}

      <div className={gridClass}>
        {indicators.map((ind) => {
          const meta = MASTERY_LEVEL_META[ind.level];
          const isLocked = ind.displayStatus === 'locked';
          const isSelected = selectedLockedLevel === ind.level;

          const cardInner = (
            <div className="flex w-full flex-col gap-2 text-left">
              {/* Baris atas: ikon + label Level + skor / gembok */}
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2">
                  <MasteryShapeIcon
                    level={ind.level}
                    status={ind.displayStatus}
                    size={20}
                    reason={ind.lockReason ?? ind.unlockNote}
                    className="shrink-0"
                  />
                  <span
                    className={[
                      'font-display text-xs font-bold tracking-wide whitespace-nowrap uppercase',
                      isLocked ? 'text-[var(--ink-muted)]' : LEVEL_PASTEL_TEXT[ind.level],
                    ].join(' ')}
                  >
                    {meta.title}
                  </span>
                </span>

                {ind.attemptsCount > 0 ? (
                  <span className="tabular-nums rounded-full bg-[var(--surface)]/80 px-2 py-0.5 text-xs font-bold text-[var(--ink)]">
                    {Math.round(ind.bestScorePct)}%
                  </span>
                ) : isLocked ? (
                  <Lock
                    size={14}
                    strokeWidth={1.9}
                    aria-hidden="true"
                    className="shrink-0 text-[var(--ink-muted)]"
                  />
                ) : null}
              </div>

              {/* Baris tengah: nama tahap */}
              <p className="font-display text-base leading-tight font-bold text-[var(--ink)]">
                {meta.sub}
              </p>

              {/* Baris bawah: status singkat + lencana dibuka guru */}
              <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
                <span
                  className={[
                    'text-xs font-semibold',
                    isLocked
                      ? 'text-[var(--ink-muted)]'
                      : ind.displayStatus === 'achieved'
                        ? 'text-[var(--ok)]'
                        : ind.displayStatus === 'in_progress'
                          ? 'text-[var(--forest)]'
                          : 'text-[var(--ink-muted)]',
                  ].join(' ')}
                >
                  {STATUS_LABELS[ind.displayStatus]}
                </span>

                {ind.unlockedByTeacher && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[var(--forest)] bg-[var(--surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--forest)]">
                    <Unlock size={10} strokeWidth={2} aria-hidden="true" />
                    <span>Dibuka guru</span>
                  </span>
                )}
              </div>
            </div>
          );

          if (isLocked) {
            return (
              <button
                key={ind.level}
                type="button"
                aria-expanded={isSelected}
                title={ind.lockReason ?? undefined}
                onClick={() => setSelectedLockedLevel(isSelected ? null : ind.level)}
                className={[
                  'flex min-h-[44px] w-full rounded-[14px] border p-3.5 transition-all duration-150',
                  isSelected
                    ? 'border-[var(--forest)] bg-[var(--surface)] shadow-[var(--shadow-sm)]'
                    : 'border-dashed border-[var(--line-strong)] bg-[var(--paper)] hover:border-[var(--ink-muted)] hover:bg-[var(--surface)]',
                ].join(' ')}
              >
                {cardInner}
              </button>
            );
          }

          return (
            <div
              key={ind.level}
              className={[
                'flex rounded-[14px] border p-3.5 transition-colors duration-150',
                LEVEL_PASTEL_SURFACE[ind.level],
              ].join(' ')}
            >
              {cardInner}
            </div>
          );
        })}
      </div>

      {activeLocked && activeLocked.lockReason && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] px-3.5 py-2.5 text-xs font-medium text-[var(--ink)]"
        >
          <Lock
            size={14}
            strokeWidth={1.75}
            aria-hidden="true"
            className="shrink-0 text-[var(--ink-muted)]"
          />
          <span>
            {MASTERY_LEVEL_META[activeLocked.level].fullLabel}: {activeLocked.lockReason}.
          </span>
        </div>
      )}
    </div>
  );
}
