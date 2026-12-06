import { AlertCircle } from 'lucide-react';
import type { InputHTMLAttributes, ReactNode } from 'react';

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  helperText?: string;
  error?: string;
  trailingAction?: ReactNode;
  fieldSize?: 'md' | 'compact';
}

/**
 * Kolom isian terstruktur Nalamatika (Design.md bagian 5 & 12).
 * Label selalu terlihat di atas kolom, font >= 16px di mobile agar iOS tidak auto-zoom,
 * dan pesan galat terhubung via aria-describedby.
 */
export function TextField({
  id,
  label,
  helperText,
  error,
  trailingAction,
  fieldSize = 'md',
  className = '',
  ...props
}: TextFieldProps) {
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
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={[
            sizeClass,
            'w-full rounded-[12px] border bg-[var(--surface)] px-3.5 text-base text-[var(--ink)] sm:text-sm',
            'placeholder:text-[var(--ink-muted)]',
            'transition-colors duration-120 focus-visible:border-[var(--forest)]',
            error ? 'border-[var(--bad)]' : 'border-[var(--line-strong)]',
            trailingAction ? 'pr-12' : '',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          {...props}
        />
        {trailingAction && (
          <div className="absolute right-1.5 flex items-center">{trailingAction}</div>
        )}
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
