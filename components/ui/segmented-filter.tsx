'use client';

export interface SegmentedFilterOption<T extends string = string> {
  value: T;
  label: string;
  count?: number;
}

export interface SegmentedFilterProps<T extends string = string> {
  ariaLabel: string;
  options: readonly SegmentedFilterOption<T>[];
  value: T;
  onChange: (nextValue: T) => void;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Chip filter bersegmen aksesibel berbasis `role="group"` + `aria-pressed`.
 */
export function SegmentedFilter<T extends string = string>({
  ariaLabel,
  options,
  value,
  onChange,
  size = 'sm',
  className = '',
}: SegmentedFilterProps<T>) {
  const heightClass =
    size === 'md' ? 'min-h-[44px] px-3.5 text-sm' : 'min-h-[40px] px-3 text-xs sm:text-sm';

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={[
        'inline-flex flex-wrap items-center gap-1 rounded-[12px] border border-[var(--line)] bg-[var(--surface-soft)] p-1',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={[
              'inline-flex items-center justify-center gap-1.5 rounded-[9px] font-semibold transition-colors duration-120',
              heightClass,
              active
                ? 'bg-[var(--forest)] text-[var(--on-forest)] shadow-[var(--shadow-sm)]'
                : 'text-[var(--ink-muted)] hover:bg-[var(--surface)] hover:text-[var(--ink)]',
            ].join(' ')}
          >
            <span>{opt.label}</span>
            {typeof opt.count === 'number' && (
              <span
                className={[
                  'tabular-nums rounded-full px-1.5 py-0.5 text-[11px] font-bold',
                  active
                    ? 'bg-[var(--on-forest)]/15 text-[var(--on-forest)]'
                    : 'bg-[var(--surface)] text-[var(--ink-muted)]',
                ].join(' ')}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
