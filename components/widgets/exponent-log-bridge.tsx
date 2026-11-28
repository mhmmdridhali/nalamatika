'use client';

import { useId, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { MathFormula } from '@/components/math/math-formula';
import { computeExpLogBridge, parseNumericParam, snapStepNumber } from './math-utils';
import { StepperSliderControl } from './widget-controls';

export interface ExponentLogBridgeProps {
  params?: Record<string, string | number | boolean>;
}

/**
 * Widget interaktif jembatan ekuivalensi Eksponen <=> Logaritma (konversi dari EkspoLog.html #m5).
 */
export function ExponentLogBridge({ params }: ExponentLogBridgeProps) {
  const uid = useId();
  const initialBase = snapStepNumber(parseNumericParam(params, 'initialBase', 2), 2, 5, 1);
  const initialExponent = snapStepNumber(parseNumericParam(params, 'initialExponent', 3), -3, 4, 1);

  const [base, setBase] = useState<number>(initialBase);
  const [exponent, setExponent] = useState<number>(initialExponent);

  const model = computeExpLogBridge(base, exponent);

  return (
    <section
      aria-label="Jembatan Eksponen dan Logaritma"
      className="space-y-4 rounded-[16px] border border-[var(--line)] bg-[var(--forest-soft)] p-4 sm:p-5"
    >
      <div className="flex items-start gap-2.5">
        <ArrowLeftRight
          size={20}
          strokeWidth={1.75}
          aria-hidden="true"
          className="mt-0.5 shrink-0 text-[var(--forest)]"
        />
        <div>
          <h3 className="font-display text-base font-bold text-[var(--ink)] sm:text-lg">
            Jembatan eksponen dan logaritma
          </h3>
          <p className="text-sm text-[var(--ink-muted)]">
            Amati bagaimana perpangkatan dan logaritma menyatakan hubungan tiga bilangan yang sama.
          </p>
        </div>
      </div>

      {/* Kontrol basis a dan pangkat c */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <StepperSliderControl
          id={`${uid}-base`}
          label="Basis a"
          value={model.base}
          min={2}
          max={5}
          step={1}
          valueDisplay={String(model.base)}
          onChange={setBase}
        />
        <StepperSliderControl
          id={`${uid}-exp`}
          label="Pangkat c"
          value={model.exponent}
          min={-3}
          max={4}
          step={1}
          valueDisplay={String(model.exponent)}
          onChange={setExponent}
        />
      </div>

      {/* Dua kartu ekuivalen */}
      <div aria-live="polite" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-4 text-center">
          <p className="text-xs font-semibold text-[var(--ink-muted)]">Bentuk eksponen</p>
          <div className="overflow-x-auto overflow-y-hidden py-2 text-lg leading-normal text-[var(--ink)]">
            <MathFormula latex={model.exponentLatex} />
          </div>
        </div>

        <div className="space-y-1.5 rounded-[12px] border border-[var(--forest)] bg-[var(--surface)] p-4 text-center">
          <p className="text-xs font-semibold text-[var(--forest)]">Bentuk logaritma</p>
          <div className="overflow-x-auto overflow-y-hidden py-2 text-lg leading-normal text-[var(--ink)]">
            <MathFormula latex={model.logLatex} />
          </div>
        </div>
      </div>

      {/* Penanda peran bilangan */}
      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
        <span className="tabular-nums rounded-full border border-[var(--forest)] bg-[var(--surface)] px-3 py-1 text-[var(--forest)]">
          Basis = {model.base}
        </span>
        <span className="tabular-nums rounded-full border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-1 text-[var(--ink)]">
          Numerus / hasil = {model.valueDisplay}
        </span>
        <span className="tabular-nums rounded-full border border-[var(--berry)] bg-[var(--berry-soft)] px-3 py-1 text-[var(--berry)]">
          Pangkat / hasil log = {model.exponent}
        </span>
      </div>
    </section>
  );
}
