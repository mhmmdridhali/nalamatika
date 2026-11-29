import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  ref?: Ref<HTMLButtonElement>;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  loadingText?: string;
  disabledReason?: string;
  fullWidth?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'border border-transparent border-b-2 border-b-[var(--forest-press)] bg-[var(--forest)] text-[var(--on-forest)] hover:brightness-95 active:translate-y-[1px]',
  secondary:
    'border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--forest-soft)] active:translate-y-[1px]',
  tertiary:
    'border border-transparent bg-transparent text-[var(--forest)] underline-offset-4 hover:underline px-2',
  danger:
    'border border-transparent border-b-2 border-b-[var(--bad-press)] bg-[var(--bad)] text-[var(--on-bad)] hover:brightness-95 active:translate-y-[1px]',
};

const SIZE_CLASSES: Record<ButtonSize, Record<'default' | 'compact', string>> = {
  sm: {
    default: 'min-h-[44px] px-3.5 py-2 text-sm',
    compact: 'min-h-[44px] px-2.5 py-1.5 text-sm',
  },
  md: {
    default: 'min-h-[48px] px-5 py-2.5 text-base',
    compact: 'min-h-[44px] px-4 py-2 text-base',
  },
  lg: {
    default: 'min-h-[52px] px-6 py-3 text-base',
    compact: 'min-h-[48px] px-5 py-2.5 text-base',
  },
};

/**
 * Tombol standar Nalamatika v2.
 * Mengembalikan <button> langsung tanpa pembungkus <div> saat disabledReason tidak aktif
 * agar sejajar sempurna di samping <Link>.
 */
export function Button({
  ref,
  variant = 'primary',
  size = 'md',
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
  const showReason = Boolean(disabledReason && isDisabled && !loading);
  const sizeBucket = variant === 'secondary' || variant === 'tertiary' ? 'compact' : 'default';

  const buttonNode = (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={[
        'inline-flex items-center justify-center gap-2 rounded-[12px] text-center font-semibold transition-all duration-150 ease-[var(--ease-out)] active:scale-[0.98]',
        'disabled:cursor-not-allowed disabled:opacity-55 disabled:active:translate-y-0 disabled:active:scale-100',
        SIZE_CLASSES[size][sizeBucket],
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
  );

  if (!showReason) {
    return buttonNode;
  }

  return (
    <div className={fullWidth ? 'w-full' : 'inline-flex flex-col items-start'}>
      {buttonNode}
      <p className="mt-1.5 text-sm text-[var(--ink-muted)]">{disabledReason}</p>
    </div>
  );
}
