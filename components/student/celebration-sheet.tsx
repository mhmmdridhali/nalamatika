'use client';

import { useEffect, useId, useRef } from 'react';
import { ArrowRight, Star } from 'lucide-react';
import { NalaMascot } from '@/components/brand/nala-mascot';
import { Button } from '@/components/ui/button';
import {
  MASTERY_LEVEL_META,
  MASTERY_LEVEL_ORDER,
  type MasteryLevelCode,
} from '@/lib/mastery/rules';

export interface CelebrationSheetProps {
  open: boolean;
  achievedLevel: MasteryLevelCode;
  unlockedNextLevel: MasteryLevelCode | null;
  bonusXp: number;
  unitCode: string;
  onContinue: () => void;
}

const NODE_COORDS: Record<MasteryLevelCode, { x: number; y: number }> = {
  FND: { x: 48, y: 100 },
  APP: { x: 162, y: 76 },
  ADV: { x: 278, y: 50 },
  MST: { x: 376, y: 26 },
};

const ACHIEVED_CURVE_PATHS: Record<MasteryLevelCode, string> = {
  FND: 'M 24 100 L 48 100',
  APP: 'M 48 100 C 110 100, 128 76, 162 76',
  ADV: 'M 48 100 C 110 100, 128 76, 162 76 C 210 76, 232 50, 278 50',
  MST: 'M 48 100 C 110 100, 128 76, 162 76 C 210 76, 232 50, 278 50 C 324 50, 344 26, 376 26',
};

/**
 * Sheet perayaan satu-satunya animasi terorkestrasi saat indikator baru Tercapai
 * (`Design.md` bagian 9: ±800ms, hormati `prefers-reduced-motion`, tombol Lanjut selalu tersedia).
 * Memakai <dialog> native agar focus trap, Escape, dan backdrop selalu di top-layer.
 */
export function CelebrationSheet({
  open,
  achievedLevel,
  unlockedNextLevel,
  bonusXp,
  unitCode,
  onContinue,
}: CelebrationSheetProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const continueBtnRef = useRef<HTMLButtonElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
      requestAnimationFrame(() => continueBtnRef.current?.focus());
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const achievedMeta = MASTERY_LEVEL_META[achievedLevel];
  const achievedIdx = MASTERY_LEVEL_ORDER.indexOf(achievedLevel);
  const nextMeta = unlockedNextLevel ? MASTERY_LEVEL_META[unlockedNextLevel] : null;
  const activeCurvePath = ACHIEVED_CURVE_PATHS[achievedLevel];

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onContinue();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          onContinue();
        }
      }}
      className="animate-nala-pop-in m-auto mt-auto mb-0 w-full max-w-[480px] rounded-t-[24px] border border-[var(--line)] bg-[var(--surface)] p-0 text-[var(--ink)] shadow-[0_8px_24px_rgba(0,0,0,0.12)] backdrop:bg-[var(--backdrop)] backdrop:backdrop-blur-[2px] sm:my-auto sm:w-[calc(100%-2rem)] sm:rounded-[24px]"
    >
      <div className="max-h-[92dvh] space-y-5 overflow-y-auto p-6 pb-[calc(24px+env(safe-area-inset-bottom))] text-center sm:p-8">
        <div className="space-y-2">
          <NalaMascot mood="excited" size={76} animated className="mx-auto" />
          <p className="text-xs font-semibold text-[var(--forest)]">{unitCode} · Pencapaian baru</p>
        </div>

        {/* Kurva terorkestrasi (±800ms; statis bila prefers-reduced-motion) */}
        <div className="rounded-[16px] border border-[var(--line)] bg-[var(--paper)] px-4 py-4">
          <svg viewBox="0 0 420 132" fill="none" aria-hidden="true" className="h-auto w-full">
            <line x1="24" y1="114" x2="396" y2="114" stroke="var(--line)" strokeWidth="1.5" />
            <line x1="24" y1="16" x2="24" y2="114" stroke="var(--line)" strokeWidth="1.5" />
            <path
              d="M 48 100 C 110 100, 128 76, 162 76 C 210 76, 232 50, 278 50 C 324 50, 344 26, 376 26"
              stroke="var(--line-strong)"
              strokeWidth="2.5"
              strokeDasharray="4 4"
            />
            <path
              d={activeCurvePath}
              stroke="var(--forest)"
              strokeWidth="3.5"
              strokeLinecap="round"
              pathLength={100}
              className="animate-nala-curve-draw"
            />

            {MASTERY_LEVEL_ORDER.map((lvl, idx) => {
              const coord = NODE_COORDS[lvl];
              const isNew = lvl === achievedLevel;
              const isDone = idx <= achievedIdx;
              const fill = isNew ? 'var(--berry)' : isDone ? 'var(--forest)' : 'var(--surface)';
              const stroke = isNew
                ? 'var(--berry)'
                : isDone
                  ? 'var(--forest)'
                  : 'var(--line-strong)';

              return (
                <g
                  key={lvl}
                  className={isNew ? 'animate-nala-node-pop origin-center' : undefined}
                  style={isNew ? { transformOrigin: `${coord.x}px ${coord.y}px` } : undefined}
                >
                  {lvl === 'FND' && (
                    <circle
                      cx={coord.x}
                      cy={coord.y}
                      r="9"
                      fill={fill}
                      stroke={stroke}
                      strokeWidth="2.5"
                    />
                  )}
                  {lvl === 'APP' && (
                    <path
                      d={`M ${coord.x} ${coord.y - 10} L ${coord.x + 10} ${coord.y} L ${coord.x} ${coord.y + 10} L ${coord.x - 10} ${coord.y} Z`}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth="2.5"
                    />
                  )}
                  {lvl === 'ADV' && (
                    <path
                      d={`M ${coord.x} ${coord.y - 10} L ${coord.x + 10} ${coord.y + 8} H ${coord.x - 10} Z`}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth="2.5"
                    />
                  )}
                  {lvl === 'MST' && (
                    <path
                      d={`M ${coord.x} ${coord.y - 11} L ${coord.x + 3.2} ${coord.y - 3.2} L ${coord.x + 11} ${coord.y} L ${coord.x + 3.2} ${coord.y + 3.2} L ${coord.x} ${coord.y + 11} L ${coord.x - 3.2} ${coord.y + 3.2} L ${coord.x - 11} ${coord.y} L ${coord.x - 3.2} ${coord.y - 3.2} Z`}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth="2.5"
                    />
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        <div className="space-y-2">
          <h2
            id={titleId}
            className="font-display text-[26px] leading-[1.15] font-bold text-[var(--ink)]"
          >
            {achievedMeta.title} tercapai.
          </h2>
          <p className="text-sm text-[var(--ink-muted)]">
            Indikator {achievedMeta.fullLabel} pada bab {unitCode} kini berstatus Tercapai.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          {bonusXp > 0 && (
            <span className="tabular-nums inline-flex items-center gap-1.5 rounded-full border border-[var(--berry)] bg-[var(--berry-soft)] px-3.5 py-1.5 text-sm font-bold text-[var(--ink)]">
              <Star
                size={15}
                className="fill-[var(--berry)] text-[var(--berry)]"
                aria-hidden="true"
              />
              <span>+{bonusXp} poin belajar</span>
            </span>
          )}
          {nextMeta && (
            <span className="inline-flex items-center rounded-full border border-[var(--forest)] bg-[var(--forest-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--forest)]">
              {nextMeta.fullLabel} sekarang terbuka
            </span>
          )}
        </div>

        <Button ref={continueBtnRef} type="button" variant="primary" fullWidth onClick={onContinue}>
          <span>Lanjut</span>
          <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />
        </Button>
      </div>
    </dialog>
  );
}
