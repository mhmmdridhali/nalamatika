import { AlertCircle, ChevronDown } from 'lucide-react';
import type { SelectHTMLAttributes } from 'react';

export interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  id: string;
  label: string;
  helperText?: string;
  error?: string;
  fieldSize?: 'md' | 'compact';
}

/**
 * Kolom pilih terstruktur Nalamatika (font >= 16px di HP agar bebas iOS auto-zoom).
 */
export function SelectField({
  id,
  label,
  helperText,
  error,
  fieldSize = 'md',
  className = '',
  children,
  ...props
}: SelectFieldProps) {
  const helperId = helperText ? `${id}-helper` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = error ? errorId : helperId;
  const sizeClass = fieldSize === 'compact' ? 'min-h-[40px] py-1.5' : 'min-h-[48px] py-2.5';

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold text-[var(--ink)]">
        {label}
      </label>

      <div className="relative flex items-center">
        <select
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={[
            sizeClass,
            'w-full appearance-none rounded-[12px] border bg-[var(--surface)] pr-10 pl-3.5 text-base text-[var(--ink)] transition-colors duration-120 sm:text-sm',
            'focus-visible:border-[var(--forest)]',
            error ? 'border-[var(--bad)]' : 'border-[var(--line-strong)]',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          size={16}
          strokeWidth={1.85}
          aria-hidden="true"
          className="pointer-events-none absolute right-3 text-[var(--ink-muted)]"
        />
      </div>

      {error ? (
        <p id={errorId} role="alert" className="flex items-start gap-1.5 text-sm text-[var(--bad)]">
          <AlertCircle
            size={16}
            strokeWidth={1.75}
            aria-hidden="true"
            className="mt-0.5 shrink-0"
          />
          <span>{error}</span>
        </p>
      ) : helperText ? (
        <p id={helperId} className="text-sm text-[var(--ink-muted)]">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
