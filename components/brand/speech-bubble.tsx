import type { ReactNode } from 'react';

export interface SpeechBubbleProps {
  title?: string;
  titleAs?: 'p' | 'h1' | 'h2' | 'h3';
  tail?: 'left' | 'top' | 'bottom' | 'none';
  tone?: 'surface' | 'soft' | 'gold';
  children: ReactNode;
  className?: string;
}

const TONE_CLASSES = {
  surface: 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]',
  soft: 'border-[var(--forest-soft)] bg-[var(--forest-soft)] text-[var(--ink)]',
  gold: 'border-[var(--gold-press)] bg-[var(--gold-soft)] text-[var(--ink)]',
} as const;

/**
 * Gelembung dialog hangat untuk mendampingi Maskot Nala.
 */
export function SpeechBubble({
  title,
  titleAs: TitleTag = 'p',
  tail = 'left',
  tone = 'surface',
  children,
  className = '',
}: SpeechBubbleProps) {
  return (
    <div
      className={[
        'relative rounded-[20px] border px-4 py-3 text-sm leading-[1.55] shadow-[var(--shadow-sm)]',
        TONE_CLASSES[tone],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {tail === 'left' && (
        <span
          aria-hidden="true"
          className="absolute top-6 -left-2 h-3.5 w-3.5 rotate-45 border-b border-l border-inherit bg-inherit"
        />
      )}
      {tail === 'top' && (
        <span
          aria-hidden="true"
          className="absolute -top-2 left-8 h-3.5 w-3.5 rotate-45 border-t border-l border-inherit bg-inherit"
        />
      )}
      {tail === 'bottom' && (
        <span
          aria-hidden="true"
          className="absolute -bottom-2 left-8 h-3.5 w-3.5 rotate-45 border-r border-b border-inherit bg-inherit"
        />
      )}

      {title && (
        <TitleTag className="font-display mb-1 text-base font-bold text-[var(--ink)]">
          {title}
        </TitleTag>
      )}
      <div className="relative z-[1]">{children}</div>
    </div>
  );
}
