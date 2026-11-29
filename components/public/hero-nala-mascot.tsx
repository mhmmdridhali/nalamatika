'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { NalaMascot, type NalaMood } from '@/components/brand/nala-mascot';

interface FunnyReaction {
  mood: NalaMood;
  spark: string;
  rotate: number[];
  y: number[];
  scale: number[];
}

const FUNNY_REACTIONS: readonly FunnyReaction[] = [
  {
    mood: 'excited',
    spark: 'π!',
    rotate: [-3, 8, -6, 0],
    y: [0, -18, 2, 0],
    scale: [1, 1.09, 0.97, 1],
  },
  {
    mood: 'laughing',
    spark: 'x²',
    rotate: [-3, -10, 10, -4, 0],
    y: [0, -10, 0],
    scale: [1, 1.06, 1],
  },
  { mood: 'wow', spark: '?!', rotate: [-3, 6, -3], y: [0, -14, 0], scale: [1, 1.1, 1] },
  { mood: 'love', spark: '♥', rotate: [-3, -8, 4, 0], y: [0, -12, 0], scale: [1, 1.08, 1] },
  { mood: 'idea', spark: '∑', rotate: [-3, 7, 0], y: [0, -16, 0], scale: [1, 1.07, 1] },
  { mood: 'approve', spark: '+1', rotate: [-3, 5, -2, 0], y: [0, -10, 0], scale: [1, 1.06, 1] },
  { mood: 'bye', spark: '∞', rotate: [-3, 9, -6, 0], y: [0, -12, 0], scale: [1, 1.05, 1] },
  { mood: 'confused', spark: '√?', rotate: [-3, -12, 5, 0], y: [0, -6, 0], scale: [1, 1.04, 1] },
];

/**
 * Maskot Hero khusus desktop (>= 1024px):
 * - Tersembunyi di mobile & tablet kecil agar layout mobile tetap lega.
 * - Pupil mata mengikuti posisi kursor dengan halus.
 * - Saat diklik memicu reaksi pose & partikel matematika lucu secara acak tanpa Speech Bubble.
 */
export function HeroNalaMascot() {
  const containerRef = useRef<HTMLButtonElement | null>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [pupilOffset, setPupilOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [reaction, setReaction] = useState<FunnyReaction | null>(null);
  const [burstKey, setBurstKey] = useState(0);

  useEffect(() => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    function handlePointerMove(event: PointerEvent) {
      const node = containerRef.current;
      if (!node || window.innerWidth < 1024) return;

      const rect = node.getBoundingClientRect();
      // Pusat kacamata Nala berada sekitar 36% dari atas kontainer
      const eyeCenterX = rect.left + rect.width * 0.5;
      const eyeCenterY = rect.top + rect.height * 0.36;

      const dx = event.clientX - eyeCenterX;
      const dy = event.clientY - eyeCenterY;
      const dist = Math.hypot(dx, dy) || 1;
      const factor = Math.min(1, dist / 260);

      setPupilOffset({
        x: (dx / dist) * 3.1 * factor,
        y: (dy / dist) * 2.4 * factor,
      });
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', handlePointerMove);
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
      <motion.button
        ref={containerRef}
        type="button"
        onClick={handlePokeNala}
        aria-label="Sapa maskot Nala"
        title="Klik Nala!"
        initial={{ rotate: -3, scale: 1 }}
        animate={{ rotate: -3, scale: 1 }}
        whileHover={{ rotate: 1, scale: 1.04 }}
        whileTap={{ scale: 0.94 }}
        transition={{ type: 'spring', stiffness: 320, damping: 18 }}
        className="relative cursor-pointer rounded-[28px] p-3 focus-visible:outline-3 focus-visible:outline-[var(--forest)]"
      >
        <AnimatePresence>
          {reaction && (
            <motion.span
              key={burstKey}
              aria-hidden="true"
              initial={{ opacity: 0, y: 12, scale: 0.5, rotate: -10 }}
              animate={{
                opacity: [0, 1, 1, 0],
                y: [-6, -34, -46],
                scale: [0.6, 1.15, 1],
                rotate: [0, 10, -4],
              }}
              exit={{ opacity: 0 }}
              transition={{ type: 'tween', duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
              className="font-display pointer-events-none absolute -top-2 right-6 z-10 rounded-full border border-[var(--gold-press)] bg-[var(--gold)] px-3 py-1 text-base font-extrabold text-[var(--on-gold)] shadow-[var(--shadow-sm)]"
            >
              {reaction.spark}
            </motion.span>
          )}
        </AnimatePresence>

        <motion.div
          key={burstKey}
          initial={false}
          animate={
            reaction
              ? {
                  rotate: reaction.rotate,
                  y: reaction.y,
                  scale: reaction.scale,
                }
              : { rotate: 0, y: 0, scale: 1 }
          }
          transition={{ type: 'tween', duration: 0.58, ease: [0.22, 1, 0.36, 1] }}
        >
          <NalaMascot
            mood={reaction?.mood ?? 'standing'}
            size={300}
            interactive={false}
            pupilOffset={pupilOffset}
          />
        </motion.div>
      </motion.button>
    </div>
  );
}
