'use client';

import type { ReactNode } from 'react';
import { LazyMotion, MotionConfig } from 'framer-motion';

const loadMotionFeatures = () => import('framer-motion').then((mod) => mod.domMax);

/**
 * Pembungkus global animasi Nalamatika:
 * - LazyMotion + domMax agar paket awal halaman lebih ringan namun tetap mendukung layoutId.
 * - MotionConfig reducedMotion="user" agar otomatis menghormati preferensi OS pengguna.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={loadMotionFeatures} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}
