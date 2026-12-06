import { AlertCircle } from 'lucide-react';
import type { TextareaHTMLAttributes } from 'react';

export interface TextareaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  id: string;
  label: string;
  helperText?: string;
  error?: string;
  showCount?: boolean;
}

/**
 * Kolom teks panjang terstruktur Nalamatika (font >= 16px di HP agar bebas iOS auto-zoom).
 */
export function TextareaField({
  id,
  label,
  helperText,
  error,
  showCount = false,
  maxLength,
  value,
  defaultValue,
  className = '',
  ...props
}: TextareaFieldProps) {
  const helperId = helperText ? `${id}-helper` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = error ? errorId : helperId;
  const currentLength =
    typeof value === 'string'
      ? value.length
      : typeof defaultValue === 'string'
        ? defaultValue.length
        : 0;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-sm font-semibold text-[var(--ink)]">
          {label}
        </label>
        {showCount && typeof maxLength === 'number' && (
          <span className="tabular-nums text-xs text-[var(--ink-muted)]">
            {currentLength} / {maxLength}
          </span>
        )}
      </div>

      <textarea
        id={id}
        value={value}
        defaultValue={defaultValue}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={[
          'min-h-[92px] w-full rounded-[12px] border bg-[var(--surface)] px-3.5 py-2.5 text-base leading-[1.5] text-[var(--ink)] transition-colors duration-120 sm:text-sm',
          'placeholder:text-[var(--ink-muted)] focus-visible:border-[var(--forest)]',
          error ? 'border-[var(--bad)]' : 'border-[var(--line-strong)]',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        {...props}
      />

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
