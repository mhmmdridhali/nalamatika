'use client';

import { useEffect, useRef, useState } from 'react';
import { NalaMascot, type NalaMood } from '@/components/brand/nala-mascot';

interface FunnyReaction {
  mood: NalaMood;
  spark: string;
  poseClass: string;
}

const FUNNY_REACTIONS: readonly FunnyReaction[] = [
  { mood: 'excited', spark: 'π!', poseClass: '-translate-y-2 rotate-3 scale-105' },
  { mood: 'laughing', spark: 'x²', poseClass: '-translate-y-1.5 -rotate-3 scale-105' },
  { mood: 'wow', spark: '?!', poseClass: '-translate-y-2 scale-105' },
  { mood: 'love', spark: '♥', poseClass: '-translate-y-1.5 rotate-2 scale-105' },
  { mood: 'idea', spark: '∑', poseClass: '-translate-y-2 -rotate-2 scale-105' },
  { mood: 'approve', spark: '+1', poseClass: '-translate-y-1 rotate-3 scale-[1.03]' },
  { mood: 'bye', spark: '∞', poseClass: '-translate-y-1.5 rotate-6 scale-[1.03]' },
  { mood: 'confused', spark: '√?', poseClass: '-translate-y-1 -rotate-6 scale-[1.02]' },
];

/**
 * Maskot Hero khusus desktop (>= 1024px):
 * - Tersembunyi di mobile & tablet kecil agar layout mobile tetap lega dan bebas beban JS.
 * - Pupil mata mengikuti posisi kursor ter-throttle `requestAnimationFrame`.
 * - Tanpa runtime framer-motion agar halaman depan `L1` ringan dan responsif.
 */
export function HeroNalaMascot() {
  const containerRef = useRef<HTMLButtonElement | null>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number | null>(null);

  const [pupilOffset, setPupilOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [reaction, setReaction] = useState<FunnyReaction | null>(null);
  const [burstKey, setBurstKey] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isDesktopFinePointer = window.matchMedia(
      '(min-width: 1024px) and (pointer: fine)',
    ).matches;
    if (reducedMotion || !isDesktopFinePointer) return;

    function handlePointerMove(event: PointerEvent) {
      if (rafRef.current !== null) return;
      const clientX = event.clientX;
      const clientY = event.clientY;

      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        const node = containerRef.current;
        if (!node || window.innerWidth < 1024) return;

        const rect = node.getBoundingClientRect();
        const eyeCenterX = rect.left + rect.width * 0.5;
        const eyeCenterY = rect.top + rect.height * 0.36;

        const dx = clientX - eyeCenterX;
        const dy = clientY - eyeCenterY;
        const dist = Math.hypot(dx, dy) || 1;
        const factor = Math.min(1, dist / 260);

        setPupilOffset({
          x: (dx / dist) * 3.1 * factor,
          y: (dy / dist) * 2.4 * factor,
        });
      });
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  function handlePokeNala() {
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);

    const candidates = FUNNY_REACTIONS.filter((r) => r.mood !== reaction?.mood);
    const chosen = candidates[Math.floor(Math.random() * candidates.length)] ?? FUNNY_REACTIONS[0]!;

    setReaction(chosen);
    setBurstKey((prev) => prev + 1);

    resetTimerRef.current = setTimeout(() => {
      setReaction(null);
    }, 2300);
  }

  return (
    <div className="hidden lg:flex lg:justify-end">
      <button
        ref={containerRef}
        type="button"
        onClick={handlePokeNala}
        aria-label="Sapa maskot Nala"
        title="Klik Nala!"
        className="relative -rotate-3 cursor-pointer rounded-[28px] p-3 transition-transform duration-200 ease-[var(--ease-out)] hover:rotate-1 hover:scale-[1.04] active:scale-[0.94] focus-visible:outline-3 focus-visible:outline-[var(--forest)]"
      >
        {reaction && (
          <span
            key={burstKey}
            aria-hidden="true"
            className="animate-nala-pop-in font-display pointer-events-none absolute -top-2 right-6 z-10 rounded-full border border-[var(--gold-press)] bg-[var(--gold)] px-3 py-1 text-base font-extrabold text-[var(--on-gold)] shadow-[var(--shadow-sm)]"
          >
            {reaction.spark}
          </span>
        )}

        <div
          className={[
            'transition-transform duration-300 ease-[var(--ease-out)]',
            reaction ? reaction.poseClass : 'translate-y-0 rotate-0 scale-100',
          ].join(' ')}
        >
          <NalaMascot
            mood={reaction?.mood ?? 'standing'}
            size={300}
            interactive={false}
            pupilOffset={pupilOffset}
          />
        </div>
      </button>
    </div>
  );
}
