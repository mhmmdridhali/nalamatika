'use client';

import { Minus, Plus } from 'lucide-react';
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
 * Kontrol slider + tombol stepper (- / +) yang memenuhi target sentuh >= 44x44px
 * dan dapat diakses penuh lewat papan ketik (Design.md bagian 12).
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
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-semibold text-[var(--ink)]">
          {label}
        </label>
        <span className="tabular-nums rounded-full border border-[var(--line)] bg-[var(--surface)] px-2.5 py-0.5 text-sm font-bold text-[var(--ink)]">
          {formatted}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onChange(snapStepNumber(value - step, min, max, step))}
          disabled={!canDecrement}
          aria-label={`Kurangi ${label}`}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--paper)] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:transition-none"
        >
          <Minus size={18} strokeWidth={1.75} aria-hidden="true" />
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
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--paper)] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:transition-none"
        >
          <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
