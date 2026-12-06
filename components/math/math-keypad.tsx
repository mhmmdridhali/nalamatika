'use client';

import { ArrowLeft, ArrowRight, Delete, Keyboard, Loader2, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { APP_COPY } from '@/lib/config/copy';
import type { KeypadAction, KeypadAnswerMode } from '@/lib/math/keypad-logic';

interface KeySpec {
  id: string;
  label: ReactNode;
  ariaLabel: string;
  action?: KeypadAction;
  kind?: 'submit';
  span?: number;
  tone?: 'num' | 'op' | 'primary';
}

const NUMBER_KEYS: KeySpec[] = [
  { id: '7', label: '7', ariaLabel: '7', action: { kind: 'text', text: '7' } },
  { id: '8', label: '8', ariaLabel: '8', action: { kind: 'text', text: '8' } },
  { id: '9', label: '9', ariaLabel: '9', action: { kind: 'text', text: '9' } },
  {
    id: 'bk',
    label: <Delete size={18} strokeWidth={1.75} aria-hidden="true" />,
    ariaLabel: 'Hapus karakter',
    action: { kind: 'backspace' },
    tone: 'op',
  },
  { id: 'min', label: '−', ariaLabel: 'Minus', action: { kind: 'text', text: '-' }, tone: 'op' },
  { id: '4', label: '4', ariaLabel: '4', action: { kind: 'text', text: '4' } },
  { id: '5', label: '5', ariaLabel: '5', action: { kind: 'text', text: '5' } },
  { id: '6', label: '6', ariaLabel: '6', action: { kind: 'text', text: '6' } },
  { id: 'frac', label: 'a/b', ariaLabel: 'Pecahan', action: { kind: 'frac' }, tone: 'op' },
  {
    id: 'dec',
    label: ',',
    ariaLabel: 'Koma desimal',
    action: { kind: 'text', text: ',' },
    tone: 'op',
  },
  { id: '1', label: '1', ariaLabel: '1', action: { kind: 'text', text: '1' } },
  { id: '2', label: '2', ariaLabel: '2', action: { kind: 'text', text: '2' } },
  { id: '3', label: '3', ariaLabel: '3', action: { kind: 'text', text: '3' } },
  {
    id: 'lp',
    label: '(',
    ariaLabel: 'Kurung buka',
    action: { kind: 'text', text: '(' },
    tone: 'op',
  },
  {
    id: 'rp',
    label: ')',
    ariaLabel: 'Kurung tutup',
    action: { kind: 'text', text: ')' },
    tone: 'op',
  },
  {
    id: 'left',
    label: <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />,
    ariaLabel: 'Geser kursor ke kiri',
    action: { kind: 'left' },
    tone: 'op',
  },
  { id: '0', label: '0', ariaLabel: '0', action: { kind: 'text', text: '0' } },
  {
    id: 'right',
    label: <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />,
    ariaLabel: 'Geser kursor ke kanan',
    action: { kind: 'right' },
    tone: 'op',
  },
  {
    id: 'cek',
    label: APP_COPY.session.checkAction,
    ariaLabel: 'Cek jawaban',
    kind: 'submit',
    span: 2,
    tone: 'primary',
  },
];

const EXPRESSION_KEYS: KeySpec[] = [
  // Baris 1: fungsi & tanda kurung
  { id: 'frac', label: 'a/b', ariaLabel: 'Pecahan', action: { kind: 'frac' }, tone: 'op' },
  { id: 'sqrt', label: '√', ariaLabel: 'Akar kuadrat', action: { kind: 'sqrt' }, tone: 'op' },
  { id: 'pow', label: 'xⁿ', ariaLabel: 'Pangkat', action: { kind: 'pow' }, tone: 'op' },
  {
    id: 'log',
    label: 'log',
    ariaLabel: 'Logaritma dengan basis',
    action: { kind: 'log' },
    tone: 'op',
  },
  { id: 'pi', label: 'π', ariaLabel: 'Pi', action: { kind: 'text', text: 'pi' }, tone: 'op' },
  {
    id: 'parens',
    label: '( )',
    ariaLabel: 'Tanda kurung',
    action: { kind: 'parens' },
    tone: 'op',
  },
  // Baris 2
  { id: '7', label: '7', ariaLabel: '7', action: { kind: 'text', text: '7' } },
  { id: '8', label: '8', ariaLabel: '8', action: { kind: 'text', text: '8' } },
  { id: '9', label: '9', ariaLabel: '9', action: { kind: 'text', text: '9' } },
  { id: 'plus', label: '+', ariaLabel: 'Tambah', action: { kind: 'text', text: '+' }, tone: 'op' },
  { id: 'min', label: '−', ariaLabel: 'Kurang', action: { kind: 'text', text: '-' }, tone: 'op' },
  {
    id: 'bk',
    label: <Delete size={18} strokeWidth={1.75} aria-hidden="true" />,
    ariaLabel: 'Hapus karakter',
    action: { kind: 'backspace' },
    tone: 'op',
  },
  // Baris 3
  { id: '4', label: '4', ariaLabel: '4', action: { kind: 'text', text: '4' } },
  { id: '5', label: '5', ariaLabel: '5', action: { kind: 'text', text: '5' } },
  { id: '6', label: '6', ariaLabel: '6', action: { kind: 'text', text: '6' } },
  { id: 'mul', label: '×', ariaLabel: 'Kali', action: { kind: 'text', text: '*' }, tone: 'op' },
  { id: 'div', label: '÷', ariaLabel: 'Bagi', action: { kind: 'text', text: '/' }, tone: 'op' },
  { id: 'x', label: 'x', ariaLabel: 'Variabel x', action: { kind: 'text', text: 'x' }, tone: 'op' },
  // Baris 4
  { id: '1', label: '1', ariaLabel: '1', action: { kind: 'text', text: '1' } },
  { id: '2', label: '2', ariaLabel: '2', action: { kind: 'text', text: '2' } },
  { id: '3', label: '3', ariaLabel: '3', action: { kind: 'text', text: '3' } },
  {
    id: 'left',
    label: <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />,
    ariaLabel: 'Geser kursor ke kiri',
    action: { kind: 'left' },
    tone: 'op',
  },
  {
    id: 'right',
    label: <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />,
    ariaLabel: 'Geser kursor ke kanan',
    action: { kind: 'right' },
    tone: 'op',
  },
  { id: 'y', label: 'y', ariaLabel: 'Variabel y', action: { kind: 'text', text: 'y' }, tone: 'op' },
  // Baris 5
  { id: '0', label: '0', ariaLabel: '0', action: { kind: 'text', text: '0' }, span: 2 },
  {
    id: 'dec',
    label: ',',
    ariaLabel: 'Koma desimal',
    action: { kind: 'text', text: ',' },
    tone: 'op',
  },
  {
    id: 'cek',
    label: APP_COPY.session.checkAction,
    ariaLabel: 'Cek jawaban',
    kind: 'submit',
    span: 3,
    tone: 'primary',
  },
];

export interface MathKeypadProps {
  mode: KeypadAnswerMode;
  fieldLabel: string;
  canSubmit: boolean;
  submitting: boolean;
  hasNextField?: boolean;
  onNextField?: () => void;
  onAction: (action: KeypadAction) => void;
  onSubmit: () => void;
  onSwitchToSystemKeyboard: () => void;
  onClose: () => void;
}

export function MathKeypad({
  mode,
  fieldLabel,
  canSubmit,
  submitting,
  hasNextField = false,
  onNextField,
  onAction,
  onSubmit,
  onSwitchToSystemKeyboard,
  onClose,
}: MathKeypadProps) {
  const keys = mode === 'expression' ? EXPRESSION_KEYS : NUMBER_KEYS;

  return (
    <section
      aria-label={`Keypad rumus untuk ${fieldLabel}`}
      className="animate-nala-slide-up fixed inset-x-0 bottom-0 z-30 rounded-t-[24px] border-t border-[var(--line)] bg-[var(--surface)] px-3 pt-2.5 pb-[calc(12px+env(safe-area-inset-bottom))] shadow-[var(--shadow-sheet-up)]"
    >
      <div className="mx-auto max-w-[540px] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-sm font-semibold text-[var(--ink-muted)]">
            Isi: <strong className="text-[var(--ink)]">{fieldLabel}</strong>
          </span>

          <div className="flex shrink-0 items-center gap-1.5">
            {hasNextField && onNextField && (
              <button
                type="button"
                disabled={submitting}
                onMouseDown={(e) => e.preventDefault()}
                onClick={onNextField}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-[12px] border border-[var(--forest)]/45 bg-[var(--forest-soft)] px-3 text-xs font-bold text-[var(--forest)] transition-colors hover:brightness-95 disabled:opacity-55 sm:text-sm"
              >
                <span className="hidden min-[400px]:inline">Kotak berikutnya</span>
                <span className="min-[400px]:hidden">Berikutnya</span>
                <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              disabled={submitting}
              onMouseDown={(e) => e.preventDefault()}
              onClick={onSwitchToSystemKeyboard}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--paper)] px-3 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)] disabled:opacity-55"
            >
              <Keyboard size={16} strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden sm:inline">
                {APP_COPY.session.keypad.toggleSystemKeyboard}
              </span>
              <span className="sm:hidden">Ketik</span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onMouseDown={(e) => e.preventDefault()}
              onClick={onClose}
              aria-label={APP_COPY.session.keypad.closeLabel}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[12px] text-[var(--ink-muted)] hover:bg-[var(--paper)] hover:text-[var(--ink)] disabled:opacity-55"
            >
              <X size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          className={
            mode === 'expression' ? 'grid grid-cols-6 gap-1.5' : 'grid grid-cols-5 gap-1.5'
          }
        >
          {keys.map((key) => {
            const isSubmit = key.kind === 'submit';
            const isPrimary = key.tone === 'primary';
            const isDisabled = submitting || (isPrimary && !canSubmit);
            return (
              <button
                key={key.id}
                type="button"
                disabled={isDisabled}
                aria-busy={isSubmit && submitting ? true : undefined}
                aria-label={isSubmit && submitting ? 'Memeriksa jawaban' : key.ariaLabel}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => (isSubmit ? onSubmit() : key.action && onAction(key.action))}
                style={key.span ? { gridColumn: `span ${key.span} / span ${key.span}` } : undefined}
                className={[
                  'inline-flex min-h-[48px] items-center justify-center rounded-[12px] border text-base font-semibold transition-[transform,background-color] duration-120 active:scale-[0.97]',
                  isPrimary
                    ? 'border-transparent border-b-2 border-b-[var(--forest-press)] bg-[var(--forest)] text-[var(--on-forest)] disabled:cursor-not-allowed disabled:opacity-55'
                    : key.tone === 'op'
                      ? 'border-[var(--line-strong)] bg-[var(--forest-soft)] text-[var(--ink)] hover:brightness-95 disabled:opacity-55'
                      : 'border-[var(--line-strong)] bg-[var(--paper)] text-[var(--ink)] hover:bg-[var(--forest-soft)] disabled:opacity-55',
                ].join(' ')}
              >
                {isSubmit && submitting ? (
                  <>
                    <Loader2
                      size={17}
                      strokeWidth={2.2}
                      className="mr-1.5 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Memeriksa...</span>
                  </>
                ) : (
                  key.label
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
