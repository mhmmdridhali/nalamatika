'use client';

import { useState } from 'react';
import {
  ChevronDown,
  Hand,
  HelpCircle,
  Lightbulb,
  Minus,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import { formatIndoNumber, snapStepNumber } from './math-utils';

export interface StepperSliderControlProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  valueDisplay?: string;
  onChange: (next: number) => void;
}

/**
 * Kontrol slider + tombol stepper (- / +) berwajah ramping (32px visual)
 * di dalam area sentuh WCAG 2.2 AA >= 44x44px (Design.md bagian 12).
 */
export function StepperSliderControl({
  id,
  label,
  value,
  min,
  max,
  step,
  valueDisplay,
  onChange,
}: StepperSliderControlProps) {
  const canDecrement = value - step >= min - 1e-9;
  const canIncrement = value + step <= max + 1e-9;
  const formatted = valueDisplay ?? formatIndoNumber(value, step < 1 ? 2 : 0);

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-semibold text-[var(--ink)]">
          {label}
        </label>
        <span className="tabular-nums rounded-full border border-[var(--line)] bg-[var(--paper)] px-2 py-0.5 text-xs font-bold text-[var(--ink)]">
          {formatted}
        </span>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onChange(snapStepNumber(value - step, min, max, step))}
          disabled={!canDecrement}
          aria-label={`Kurangi ${label}`}
          className="group inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] transition-colors duration-150 group-hover:bg-[var(--paper)] group-active:translate-y-px motion-reduce:transition-none">
            <Minus size={15} strokeWidth={1.75} aria-hidden="true" />
          </span>
        </button>

        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(snapStepNumber(Number(e.target.value), min, max, step))}
          className="h-11 min-w-0 flex-1 cursor-pointer accent-[var(--forest)]"
        />

        <button
          type="button"
          onClick={() => onChange(snapStepNumber(value + step, min, max, step))}
          disabled={!canIncrement}
          aria-label={`Tambah ${label}`}
          className="group inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] transition-colors duration-150 group-hover:bg-[var(--paper)] group-active:translate-y-px motion-reduce:transition-none">
            <Plus size={15} strokeWidth={1.75} aria-hidden="true" />
          </span>
        </button>
      </div>
    </div>
  );
}

export interface WidgetChipButtonProps {
  children: React.ReactNode;
  active?: boolean;
  tone?: 'forest' | 'berry';
  ariaLabel?: string;
  className?: string;
  onClick: () => void;
}

/**
 * Tombol pil ramping (tinggi visual 32px) di dalam area sentuh minimal 44px.
 */
export function WidgetChipButton({
  children,
  active = false,
  tone = 'forest',
  ariaLabel,
  className = '',
  onClick,
}: WidgetChipButtonProps) {
  const activeVisualClass =
    tone === 'berry'
      ? 'border-[var(--berry)] bg-[var(--berry)] text-[var(--on-berry)]'
      : 'border-[var(--forest)] bg-[var(--forest)] text-[var(--on-forest)]';

  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={ariaLabel}
      onClick={onClick}
      className={[
        'group inline-flex min-h-[44px] items-center justify-center rounded-full px-0.5',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <span
        className={[
          'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold whitespace-nowrap transition-colors duration-150 group-active:translate-y-px motion-reduce:transition-none',
          active
            ? activeVisualClass
            : 'border-[var(--line-strong)] bg-[var(--paper)] text-[var(--ink)] group-hover:bg-[var(--forest-soft)]',
        ].join(' ')}
      >
        {children}
      </span>
    </button>
  );
}

export interface WidgetSegmentOption<T extends string> {
  key: T;
  label: string;
  ariaLabel?: string;
}

export interface WidgetSegmentedControlProps<T extends string> {
  label?: string;
  ariaLabel: string;
  value: T;
  options: readonly WidgetSegmentOption<T>[];
  tone?: 'forest' | 'berry';
  fullWidthOnMobile?: boolean;
  onChange: (next: T) => void;
}

/**
 * Kontrol segmen terpadu bergaya tab ringkas (visual 32px, hit area >= 44px).
 */
export function WidgetSegmentedControl<T extends string>({
  label,
  ariaLabel,
  value,
  options,
  tone = 'forest',
  fullWidthOnMobile = true,
  onChange,
}: WidgetSegmentedControlProps<T>) {
  const activeClass =
    tone === 'berry'
      ? 'bg-[var(--berry)] text-[var(--on-berry)] shadow-xs'
      : 'bg-[var(--forest)] text-[var(--on-forest)] shadow-xs';

  return (
    <div className="space-y-1">
      {label && <p className="text-[11px] font-semibold text-[var(--ink-muted)]">{label}</p>}
      <div
        role="group"
        aria-label={ariaLabel}
        className={[
          'max-w-full items-center rounded-[11px] border border-[var(--line)] bg-[var(--paper)] p-0.5',
          fullWidthOnMobile ? 'flex w-full sm:inline-flex sm:w-auto' : 'inline-flex w-auto',
        ].join(' ')}
      >
        {options.map((opt) => {
          const active = value === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              aria-pressed={active}
              aria-label={opt.ariaLabel}
              onClick={() => onChange(opt.key)}
              className={[
                'group inline-flex min-h-[44px] min-w-0 items-center justify-center rounded-[9px] bg-transparent px-0.5',
                fullWidthOnMobile ? 'flex-1 sm:flex-initial' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <span
                className={[
                  'inline-flex min-h-[32px] w-full min-w-0 items-center justify-center rounded-[8px] px-2.5 py-1 text-center text-xs leading-tight font-semibold transition-colors duration-150 motion-reduce:transition-none',
                  active
                    ? activeClass
                    : 'text-[var(--ink-muted)] group-hover:bg-[var(--surface)] group-hover:text-[var(--ink)]',
                ].join(' ')}
              >
                {opt.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function WidgetGuideToggleButton({
  open,
  controlsId,
  onToggle,
}: {
  open: boolean;
  controlsId: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controlsId}
      onClick={onToggle}
      className="group inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full px-0.5"
    >
      <span
        className={[
          'inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold whitespace-nowrap transition-colors duration-150 motion-reduce:transition-none',
          open
            ? 'border-[var(--forest)] bg-[var(--forest)] text-[var(--on-forest)]'
            : 'border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] group-hover:bg-[var(--paper)]',
        ].join(' ')}
      >
        <HelpCircle size={14} strokeWidth={1.75} aria-hidden="true" />
        <span>{open ? 'Tutup panduan' : 'Panduan'}</span>
      </span>
    </button>
  );
}

export function WidgetGuideDrawer({
  id,
  open,
  steps,
}: {
  id: string;
  open: boolean;
  steps: readonly string[];
}) {
  if (!open) return null;

  return (
    <div
      id={id}
      className="rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3 text-xs text-[var(--ink)]"
    >
      <p className="mb-1.5 font-semibold text-[var(--forest)]">Cara kustomisasi widget</p>
      <ol className="space-y-1.5">
        {steps.map((step, idx) => (
          <li key={idx} className="flex items-start gap-2 leading-relaxed text-[var(--ink-muted)]">
            <span className="tabular-nums mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--forest-soft)] text-[10px] font-bold text-[var(--forest)]">
              {idx + 1}
            </span>
            <span className="text-[var(--ink)]">{step}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function WidgetLiveTip({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-2 rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink-muted)]">
      <Lightbulb
        size={14}
        strokeWidth={1.75}
        aria-hidden="true"
        className="mt-0.5 shrink-0 text-[var(--forest)]"
      />
      <span>{text}</span>
    </div>
  );
}

/**
 * Mengonversi koordinat klien pointer ke sistem koordinat SVG viewBox.
 */
export function svgClientToViewBox(
  svgEl: SVGSVGElement,
  clientX: number,
  clientY: number,
  vbW: number,
  vbH: number,
): { x: number; y: number } {
  const rect = svgEl.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
  return {
    x: ((clientX - rect.left) / rect.width) * vbW,
    y: ((clientY - rect.top) / rect.height) * vbH,
  };
}

/**
 * Petunjuk ringkas interaksi langsung pada kanvas SVG.
 */
export function WidgetDirectHint({ text }: { text: string }) {
  return (
    <p className="mb-1.5 flex items-center justify-center gap-1.5 text-center text-[11px] font-medium text-[var(--ink-muted)]">
      <Hand
        size={13}
        strokeWidth={1.75}
        aria-hidden="true"
        className="shrink-0 text-[var(--forest)]"
      />
      <span>{text}</span>
    </p>
  );
}

export interface WidgetPrecisionPanelProps {
  id: string;
  label?: string;
  openLabel?: string;
  summaryText?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

/**
 * Panel kontrol presisi lipat-tutup (Opsi A): menjaga antarmuka awal minimalis
 * sambil tetap menyediakan slider/stepper lengkap bagi aksesibilitas keyboard & presisi.
 */
export function WidgetPrecisionPanel({
  id,
  label = 'Atur nilai presisi',
  openLabel = 'Tutup nilai presisi',
  summaryText,
  defaultOpen = false,
  children,
}: WidgetPrecisionPanelProps) {
  const [open, setOpen] = useState<boolean>(defaultOpen);

  return (
    <div className="space-y-2">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((prev) => !prev)}
        className="group flex min-h-[44px] w-full items-center justify-between gap-2 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-left transition-colors duration-150 hover:border-[var(--line-strong)] hover:bg-[var(--paper)] motion-reduce:transition-none"
      >
        <span className="inline-flex min-w-0 items-center gap-2 text-xs font-semibold text-[var(--ink)]">
          <SlidersHorizontal
            size={14}
            strokeWidth={1.75}
            aria-hidden="true"
            className="shrink-0 text-[var(--forest)]"
          />
          <span className="truncate">{open ? openLabel : label}</span>
        </span>

        <span className="inline-flex shrink-0 items-center gap-2">
          {summaryText && (
            <span className="tabular-nums hidden rounded-full border border-[var(--line)] bg-[var(--paper)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--ink-muted)] sm:inline-block">
              {summaryText}
            </span>
          )}
          <ChevronDown
            size={15}
            strokeWidth={1.75}
            aria-hidden="true"
            className={[
              'text-[var(--ink-muted)] transition-transform duration-150 motion-reduce:transition-none',
              open ? 'rotate-180' : '',
            ].join(' ')}
          />
        </span>
      </button>

      {open && (
        <div id={id} className="rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3">
          {children}
        </div>
      )}
    </div>
  );
}
