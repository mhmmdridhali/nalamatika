'use client';

import 'katex/dist/katex.min.css';
import katex from 'katex';
import { useEffect, useRef } from 'react';
import { AlertCircle } from 'lucide-react';
import { validateLatex } from '@/lib/math/latex';

export interface MathFormulaProps {
  latex: string;
  displayMode?: boolean;
  alt?: string;
  className?: string;
}

/**
 * Merender rumus LaTeX memakai KaTeX DOM API (tanpa dangerouslySetInnerHTML).
 * Untuk rumus tampilan (displayMode), menyediakan wadah gulir horizontal lokal
 * agar rumus panjang tidak membuat halaman bergulir menyamping (Design.md bagian 4).
 */
export function MathFormula({ latex, displayMode = false, alt, className = '' }: MathFormulaProps) {
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const validation = validateLatex(latex);
  const normalized = validation.ok ? validation.normalized : null;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !normalized) return;

    try {
      katex.render(normalized, el, {
        displayMode,
        output: 'htmlAndMathml',
        throwOnError: true,
        strict: 'ignore',
        trust: false,
      });
    } catch {
      el.replaceChildren();
    }
  }, [displayMode, normalized]);

  if (!validation.ok) {
    return (
      <span
        role="alert"
        className={[
          'inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--bad)] bg-[var(--bad-soft)] px-2.5 py-1 text-sm text-[var(--ink)]',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <AlertCircle
          size={15}
          strokeWidth={1.75}
          aria-hidden="true"
          className="shrink-0 text-[var(--bad)]"
        />
        <span>{validation.error}</span>
      </span>
    );
  }

  if (displayMode) {
    return (
      <div
        role="region"
        aria-label={alt || 'Rumus matematika'}
        tabIndex={0}
        className={[
          'relative max-w-full overflow-x-auto rounded-[12px] border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-center text-[1.08em] text-[var(--ink)]',
          'shadow-[inset_-12px_0_12px_-12px_rgba(0,0,0,0.08),inset_12px_0_12px_-12px_rgba(0,0,0,0.08)]',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <span ref={containerRef} className="inline-block min-w-max align-middle" />
      </div>
    );
  }

  return (
    <span
      ref={containerRef}
      aria-label={alt}
      className={['inline-block max-w-full align-baseline text-[1.05em]', className]
        .filter(Boolean)
        .join(' ')}
    />
  );
}
