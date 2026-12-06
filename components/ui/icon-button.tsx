import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';

export type IconButtonVariant = 'ghost' | 'secondary' | 'primary' | 'danger';
export type IconButtonSize = 'xs' | 'sm' | 'md';

export interface IconButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'aria-label' | 'children'
> {
  ref?: Ref<HTMLButtonElement>;
  label: string;
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  loading?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<IconButtonVariant, string> = {
  ghost:
    'border border-transparent bg-transparent text-[var(--ink-muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--ink)]',
  secondary:
    'border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--forest-soft)]',
  primary:
    'border border-transparent border-b-2 border-b-[var(--forest-press)] bg-[var(--forest)] text-[var(--on-forest)] hover:brightness-95',
  danger:
    'border border-[var(--bad)]/35 bg-[var(--bad-soft)] text-[var(--bad)] hover:border-[var(--bad)]',
};

const SIZE_CLASSES: Record<IconButtonSize, string> = {
  xs: 'h-9 w-9 min-h-[36px] min-w-[36px] rounded-[10px]',
  sm: 'h-10 w-10 min-h-[40px] min-w-[40px] rounded-[10px]',
  md: 'h-11 w-11 min-h-[44px] min-w-[44px] rounded-[12px]',
};

/**
 * Tombol ikon kompak seragam dengan aria-label dan tooltip wajib.
 */
export function IconButton({
  ref,
  label,
  variant = 'ghost',
  size = 'sm',
  loading = false,
  disabled,
  title,
  className = '',
  type = 'button',
  children,
  ...props
}: IconButtonProps) {
  const isDisabled = Boolean(disabled || loading);

  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-label={label}
      title={title ?? label}
      aria-busy={loading || undefined}
      className={[
        'inline-flex shrink-0 items-center justify-center transition-all duration-150 ease-[var(--ease-out)] active:scale-[0.96]',
        'disabled:cursor-not-allowed disabled:opacity-55 disabled:active:scale-100',
        SIZE_CLASSES[size],
        VARIANT_CLASSES[variant],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {loading ? (
        <Loader2
          size={16}
          strokeWidth={1.85}
          aria-hidden="true"
          className="animate-spin motion-reduce:animate-none"
        />
      ) : (
        children
      )}
    </button>
  );
}
