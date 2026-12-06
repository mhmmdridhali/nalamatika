'use client';

import type { MathfieldElement } from 'mathlive';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, Check, Delete, Keyboard, X } from 'lucide-react';
import { MathFormula } from '@/components/math/math-formula';
import { Button } from '@/components/ui/button';
import { getFocusableElements, handleFocusTrapKeyDown } from '@/lib/ui/focus-trap';
import { validateLatex } from '@/lib/math/latex';

export interface MathLiveSheetProps {
  open: boolean;
  initialLatex?: string;
  displayMode?: boolean;
  title?: string;
  onSave: (normalizedLatex: string) => void;
  onClose: () => void;
}

interface MathTemplateButton {
  id: string;
  label: string;
  previewLatex: string;
  insertTemplate: string;
}

const MATH_TEMPLATES: MathTemplateButton[] = [
  {
    id: 'fraction',
    label: 'Pecahan',
    previewLatex: '\\frac{a}{b}',
    insertTemplate: '\\frac{#@}{#?}',
  },
  {
    id: 'sqrt',
    label: 'Akar',
    previewLatex: '\\sqrt{x}',
    insertTemplate: '\\sqrt{#0}',
  },
  {
    id: 'nthroot',
    label: 'Akar pangkat n',
    previewLatex: '\\sqrt[n]{x}',
    insertTemplate: '\\sqrt[#?]{#0}',
  },
  {
    id: 'power',
    label: 'Pangkat',
    previewLatex: 'x^{n}',
    insertTemplate: '#@^{#?}',
  },
  {
    id: 'subscript',
    label: 'Indeks',
    previewLatex: 'a_{n}',
    insertTemplate: '#@_{#?}',
  },
  {
    id: 'log-base',
    label: 'Logaritma berbasis',
    previewLatex: '{}^{b}\\log(x)',
    insertTemplate: '{}^{#?}\\log(#0)',
  },
];

const QUICK_SYMBOLS: Array<{ label: string; insert: string; aria: string }> = [
  { label: '+', insert: '+', aria: 'Tambah' },
  { label: '−', insert: '-', aria: 'Kurang' },
  { label: '×', insert: '\\times', aria: 'Kali' },
  { label: '·', insert: '\\cdot', aria: 'Titik kali' },
  { label: '÷', insert: '\\div', aria: 'Bagi' },
  { label: '=', insert: '=', aria: 'Sama dengan' },
  { label: '≠', insert: '\\neq', aria: 'Tidak sama dengan' },
  { label: '≤', insert: '\\le', aria: 'Kurang dari atau sama dengan' },
  { label: '≥', insert: '\\ge', aria: 'Lebih dari atau sama dengan' },
  { label: '±', insert: '\\pm', aria: 'Plus minus' },
  { label: '( )', insert: '(#0)', aria: 'Tanda kurung' },
  { label: 'π', insert: '\\pi', aria: 'Pi' },
  { label: '∞', insert: '\\infty', aria: 'Tak hingga' },
  { label: 'θ', insert: '\\theta', aria: 'Teta' },
];

/**
 * Sheet/modal penyusun rumus visual berbasis MathLive (`<math-field>`).
 * Guru menyunting secara visual melalui templat dan papan ketik visual tanpa melihat kode LaTeX.
 * Hanya dimuat secara dinamis di rute `/guru/konten/*`.
 */
export function MathLiveSheet(props: MathLiveSheetProps) {
  if (!props.open) return null;
  return <MathLiveSheetInner {...props} />;
}

function MathLiveSheetInner({
  open,
  initialLatex = '',
  displayMode = false,
  title = 'Sisipkan rumus matematika',
  onSave,
  onClose,
}: MathLiveSheetProps) {
  const [ready, setReady] = useState(false);
  const [rawLatex, setRawLatex] = useState(initialLatex);
  const [vkVisible, setVkVisible] = useState(false);
  const mathFieldRef = useRef<MathfieldElement | null>(null);
  const sheetPanelRef = useRef<HTMLDivElement | null>(null);
  const previousActiveRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;

    async function initMathLive() {
      const mod = await import('mathlive');
      if (!active) return;

      mod.MathfieldElement.fontsDirectory = '/fonts/mathlive';
      mod.MathfieldElement.soundsDirectory = null;

      if (typeof window !== 'undefined' && window.mathVirtualKeyboard) {
        window.mathVirtualKeyboard.layouts = [
          {
            label: 'Matematika',
            rows: [
              ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
              [
                '+',
                '-',
                '\\times',
                '\\div',
                '=',
                '\\frac{#@}{#?}',
                '\\sqrt{#0}',
                '#@^{#?}',
                '{}^{#?}\\log(#0)',
                '(#0)',
              ],
              ['x', 'y', 'a', 'b', 'n', '\\pi', '\\le', '\\ge', '[left]', '[right]', '[backspace]'],
            ],
          },
        ];
      }

      setReady(true);
    }

    void initMathLive();

    return () => {
      active = false;
      if (typeof window !== 'undefined' && window.mathVirtualKeyboard) {
        window.mathVirtualKeyboard.hide();
      }
    };
  }, [open]);

  useEffect(() => {
    if (!open || !ready) return;
    const mf = mathFieldRef.current;
    if (!mf) return;

    mf.mathVirtualKeyboardPolicy = 'manual';
    if (mf.value !== initialLatex) {
      mf.value = initialLatex;
    }

    const syncValue = () => {
      setRawLatex(mf.value);
    };
    mf.addEventListener('input', syncValue);
    mf.addEventListener('change', syncValue);
    mf.addEventListener('keyup', syncValue);

    const timer = window.setTimeout(() => {
      mf.focus();
    }, 60);
    return () => {
      window.clearTimeout(timer);
      mf.removeEventListener('input', syncValue);
      mf.removeEventListener('change', syncValue);
      mf.removeEventListener('keyup', syncValue);
    };
  }, [open, ready, initialLatex]);

  useEffect(() => {
    if (!open) return;

    previousActiveRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const focusRaf = window.requestAnimationFrame(() => {
      const panel = sheetPanelRef.current;
      if (!panel || panel.contains(document.activeElement)) return;
      const focusables = getFocusableElements(panel);
      (focusables[0] ?? panel).focus({ preventScroll: true });
    });

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (typeof window !== 'undefined' && window.mathVirtualKeyboard) {
          window.mathVirtualKeyboard.hide();
        }
        onClose();
        return;
      }

      if (e.key === 'Tab' && sheetPanelRef.current) {
        const active = document.activeElement as HTMLElement | null;
        if (active?.closest('.ML__keyboard')) return;
        e.stopPropagation();
        handleFocusTrapKeyDown(sheetPanelRef.current, e);
      }
    }

    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.cancelAnimationFrame(focusRaf);
      window.removeEventListener('keydown', onKeyDown, true);
      const prevEl = previousActiveRef.current;
      previousActiveRef.current = null;
      if (prevEl && prevEl.isConnected) {
        prevEl.focus({ preventScroll: true });
      }
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  const hasPlaceholder = rawLatex.includes('\\placeholder');
  const validation = rawLatex.trim() ? validateLatex(rawLatex) : null;
  const canSave = Boolean(validation && validation.ok && !hasPlaceholder);

  function insertSnippet(latexTemplate: string) {
    const mf = mathFieldRef.current;
    if (!mf) return;
    mf.focus();
    mf.insert(latexTemplate, { selectionMode: 'placeholder' });
    setRawLatex(mf.value);
  }

  function runCommand(command: 'moveToPreviousChar' | 'moveToNextChar' | 'deleteBackward') {
    const mf = mathFieldRef.current;
    if (!mf) return;
    mf.focus();
    mf.executeCommand(command);
    setRawLatex(mf.value);
  }

  function toggleVirtualKeyboard() {
    const mf = mathFieldRef.current;
    if (!mf || typeof window === 'undefined' || !window.mathVirtualKeyboard) return;
    mf.focus();
    if (vkVisible) {
      window.mathVirtualKeyboard.hide();
      setVkVisible(false);
    } else {
      window.mathVirtualKeyboard.show();
      setVkVisible(true);
    }
  }

  function handleSave() {
    const mf = mathFieldRef.current;
    const latest = mf ? mf.value : rawLatex;
    const check = validateLatex(latest);
    if (!check.ok || latest.includes('\\placeholder')) return;
    if (typeof window !== 'undefined' && window.mathVirtualKeyboard) {
      window.mathVirtualKeyboard.hide();
    }
    onSave(check.normalized);
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mathlive-sheet-title"
      data-nested-dialog="true"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[var(--backdrop)] backdrop-blur-[2px] p-0 sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={sheetPanelRef}
        tabIndex={-1}
        className="max-h-[92dvh] w-full max-w-[640px] overflow-y-auto rounded-t-[24px] border border-[var(--line)] bg-[var(--surface)] p-4 text-[var(--ink)] shadow-[var(--shadow-md)] outline-none sm:rounded-[24px] sm:p-6"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--line)] pb-3">
          <div>
            <h3
              id="mathlive-sheet-title"
              className="font-display text-lg font-bold text-[var(--ink)]"
            >
              {title}
            </h3>
            <p className="text-xs text-[var(--ink-muted)]">
              Pilih templat visual atau ketik langsung angka dan huruf di kotak rumus.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup penyusun rumus"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[12px] text-[var(--ink-muted)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
          >
            <X size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {/* Kotak input rumus visual MathLive */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[var(--ink)]">Area rumus visual</span>
              <button
                type="button"
                onClick={toggleVirtualKeyboard}
                aria-pressed={vkVisible}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--paper)] px-3 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
              >
                <Keyboard size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>{vkVisible ? 'Sembunyikan papan ketik rumus' : 'Papan ketik rumus'}</span>
              </button>
            </div>

            {ready ? (
              <div className="rounded-[12px] border-2 border-[var(--forest)] bg-[var(--surface)] px-3 py-2.5 transition-shadow focus-within:ring-2 focus-within:ring-[var(--forest)]/30">
                <math-field
                  ref={(el) => {
                    mathFieldRef.current = el;
                  }}
                  math-virtual-keyboard-policy="manual"
                  onInput={(evt) => {
                    const target = evt.target as MathfieldElement;
                    setRawLatex(target.value);
                  }}
                  className="block min-h-[48px] w-full text-xl text-[var(--ink)] outline-none"
                />
              </div>
            ) : (
              <div className="min-h-[68px] animate-pulse rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-4 text-sm text-[var(--ink-muted)]">
                Menyiapkan penyusun rumus visual...
              </div>
            )}
          </div>

          {/* Templat visual matematika */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[var(--ink-muted)]">Templat struktur rumus</p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {MATH_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => insertSnippet(tpl.insertTemplate)}
                  aria-label={`Sisipkan ${tpl.label}`}
                  className="flex min-h-[56px] flex-col items-center justify-center gap-0.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--paper)] px-2 py-1.5 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--forest)] hover:bg-[var(--forest-soft)]"
                >
                  <MathFormula latex={tpl.previewLatex} />
                  <span className="text-[11px] leading-tight text-[var(--ink-muted)]">
                    {tpl.label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Simbol cepat & navigasi slot */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[var(--ink-muted)]">Simbol & navigasi</p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_SYMBOLS.map((sym) => (
                <button
                  key={sym.label}
                  type="button"
                  onClick={() => insertSnippet(sym.insert)}
                  aria-label={sym.aria}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-2.5 text-base font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
                >
                  {sym.label}
                </button>
              ))}

              <button
                type="button"
                onClick={() => runCommand('moveToPreviousChar')}
                aria-label="Geser kursor ke kiri"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--line-strong)] bg-[var(--paper)] text-[var(--ink)] hover:bg-[var(--forest-soft)]"
              >
                <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => runCommand('moveToNextChar')}
                aria-label="Geser kursor ke kanan"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--line-strong)] bg-[var(--paper)] text-[var(--ink)] hover:bg-[var(--forest-soft)]"
              >
                <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
              </button>
              <span aria-hidden="true" className="mx-1 self-center h-6 w-px bg-[var(--line)]" />
              <button
                type="button"
                disabled={!rawLatex.trim()}
                onClick={() => runCommand('deleteBackward')}
                aria-label="Hapus karakter rumus"
                title={rawLatex.trim() ? 'Hapus karakter terakhir' : 'Kotak rumus masih kosong'}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Delete size={16} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Pratinjau KaTeX siswa */}
          {rawLatex.trim() && (
            <div className="rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-3">
              <p className="mb-1.5 text-xs font-semibold text-[var(--ink-muted)]">
                Tampilan bagi siswa:
              </p>
              {hasPlaceholder ? (
                <p className="text-sm text-[var(--ink-muted)]">
                  Lengkapi kotak kosong pada templat rumus di atas.
                </p>
              ) : validation && validation.ok ? (
                <div className="overflow-x-auto py-1">
                  <MathFormula latex={validation.normalized} displayMode={displayMode} />
                </div>
              ) : (
                <p className="text-sm font-medium text-[var(--bad)]">
                  {validation?.error ??
                    'Rumus belum bisa ditampilkan. Periksa tanda kurung pada rumus ini.'}
                </p>
              )}
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2.5 border-t border-[var(--line)] pt-3">
            <Button type="button" variant="secondary" onClick={onClose}>
              Batal
            </Button>
            <Button type="button" variant="primary" disabled={!canSave} onClick={handleSave}>
              <Check size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Simpan rumus</span>
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
