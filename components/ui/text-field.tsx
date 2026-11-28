import { AlertCircle } from 'lucide-react';
import type { InputHTMLAttributes, ReactNode } from 'react';

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  helperText?: string;
  error?: string;
  trailingAction?: ReactNode;
}

/**
 * Kolom isian terstruktur Nalamatika (Design.md bagian 5 & 12).
 * Label selalu terlihat di atas kolom, font >= 16px agar iOS tidak auto-zoom,
 * dan pesan galat terhubung via aria-describedby.
 */
export function TextField({
  id,
  label,
  helperText,
  error,
  trailingAction,
  className = '',
  ...props
}: TextFieldProps) {
  const helperId = helperText ? `${id}-helper` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = error ? errorId : helperId;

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
            'min-h-[48px] w-full rounded-[12px] border bg-[var(--surface)] px-3.5 py-2.5 text-base text-[var(--ink)]',
            'placeholder:text-[var(--ink-muted)]',
            'transition-colors duration-120',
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
