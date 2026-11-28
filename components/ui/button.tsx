import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'danger';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  ref?: Ref<HTMLButtonElement>;
  variant?: ButtonVariant;
  loading?: boolean;
  loadingText?: string;
  disabledReason?: string;
  fullWidth?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'min-h-[48px] border border-transparent border-b-2 border-b-[var(--forest-press)] bg-[var(--forest)] text-[var(--on-forest)] hover:brightness-95 active:translate-y-[1px]',
  secondary:
    'min-h-[44px] border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--forest-soft)] active:translate-y-[1px]',
  tertiary:
    'min-h-[44px] border border-transparent bg-transparent text-[var(--forest)] underline-offset-4 hover:underline px-2',
  danger:
    'min-h-[48px] border border-transparent border-b-2 border-b-[var(--bad-press)] bg-[var(--bad)] text-[var(--on-bad)] hover:brightness-95 active:translate-y-[1px]',
};

/**
 * Tombol standar Nalamatika (Design.md bagian 5 & 12).
 * Mempertahankan ukuran target sentuh >= 44px (48px untuk aksi utama) dan alasan nonaktif tertulis.
 */
export function Button({
  ref,
  variant = 'primary',
  loading = false,
  loadingText,
  disabledReason,
  fullWidth = false,
  disabled,
  className = '',
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  const isDisabled = Boolean(disabled || loading);

  return (
    <div className={fullWidth ? 'w-full' : 'inline-flex flex-col items-start'}>
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={[
          'inline-flex items-center justify-center gap-2 rounded-[12px] px-5 py-2.5 text-center text-base font-semibold transition-[transform,filter,background-color] duration-120',
          'disabled:cursor-not-allowed disabled:opacity-55 disabled:active:translate-y-0',
          VARIANT_CLASSES[variant],
          fullWidth ? 'w-full' : '',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        {...props}
      >
        {loading && (
          <Loader2
            size={18}
            strokeWidth={1.75}
            aria-hidden="true"
            className="shrink-0 animate-spin motion-reduce:animate-none"
          />
        )}
        <span className="inline-flex items-center justify-center gap-2">
          {loading && loadingText ? loadingText : children}
        </span>
      </button>
      {disabledReason && isDisabled && !loading && (
        <p className="mt-1.5 text-sm text-[var(--ink-muted)]">{disabledReason}</p>
      )}
    </div>
  );
}
