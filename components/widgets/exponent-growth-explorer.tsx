'use client';

import { useId, useMemo, useState } from 'react';
import { Minus, SlidersHorizontal, TrendingDown, TrendingUp } from 'lucide-react';
import { MathFormula } from '@/components/math/math-formula';
import {
  classifyExponentGrowth,
  evaluateExponentCurvePoints,
  formatIndoNumber,
  parseNumericParam,
  snapStepNumber,
} from './math-utils';
import { StepperSliderControl } from './widget-controls';

const VIEWBOX_WIDTH = 360;
const VIEWBOX_HEIGHT = 220;
const ORIGIN_X = 180;
const ORIGIN_Y = 188;
const SCALE_X = 46;
const SCALE_Y = 20;
const Y_CAP = 8.4;

function toSvgX(x: number): number {
  return Number((ORIGIN_X + x * SCALE_X).toFixed(1));
}

function toSvgY(y: number): number {
  const clamped = Math.min(Y_CAP, Math.max(0, y));
  return Number((ORIGIN_Y - clamped * SCALE_Y).toFixed(1));
}

export interface ExponentGrowthExplorerProps {
  params?: Record<string, string | number | boolean>;
}

/**
 * Widget interaktif eksplorasi fungsi eksponen f(x) = a * b^x (konversi dari EkspoLog.html #m5/#m3).
 */
export function ExponentGrowthExplorer({ params }: ExponentGrowthExplorerProps) {
  const uid = useId();
  const initialBase = snapStepNumber(parseNumericParam(params, 'initialBase', 2), 0.25, 3, 0.25);
  const initialX = snapStepNumber(parseNumericParam(params, 'initialX', 1), -3, 3, 0.5);
  const scale = snapStepNumber(parseNumericParam(params, 'initialScale', 1), 0.5, 4, 0.5);

  const [base, setBase] = useState<number>(initialBase);
  const [xVal, setXVal] = useState<number>(initialX);

  const trend = classifyExponentGrowth(base);
  const yVal = Number((scale * Math.pow(base, xVal)).toFixed(4));
  const isClipped = yVal > Y_CAP;

  const curvePath = useMemo(() => {
    const pts = evaluateExponentCurvePoints(base, scale, -3.2, 3.2, 0.1, Y_CAP);
    if (pts.length === 0) return '';
    return pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${toSvgX(p.x)},${toSvgY(p.y)}`).join(' ');
  }, [base, scale]);

  const activeSvgX = toSvgX(xVal);
  const activeSvgY = toSvgY(yVal);
  const interceptSvgY = toSvgY(scale);

  const baseDotLatex = formatIndoNumber(base, 2).replace(',', '.');
  const xDotLatex = formatIndoNumber(xVal, 1).replace(',', '.');
  const yDisplay = formatIndoNumber(yVal, 2);
  const formulaLatex =
    scale === 1
      ? `f(${xDotLatex}) = (${baseDotLatex})^{${xDotLatex}} \\approx ${yDisplay.replace(',', '.')}`
      : `f(${xDotLatex}) = ${formatIndoNumber(scale, 1).replace(',', '.')}\\cdot(${baseDotLatex})^{${xDotLatex}} \\approx ${yDisplay.replace(',', '.')}`;

  const presets = [
    { label: 'Peluruhan (b = 0,5)', value: 0.5 },
    { label: 'Konstan (b = 1)', value: 1 },
    { label: 'Pertumbuhan (b = 2)', value: 2 },
  ] as const;

  const statusMeta =
    trend === 'growth'
      ? {
          label: 'Pertumbuhan (monoton naik)',
          badgeClass: 'border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ok)]',
          Icon: TrendingUp,
        }
      : trend === 'decay'
        ? {
            label: 'Peluruhan (monoton turun)',
            badgeClass: 'border-[var(--berry)] bg-[var(--berry-soft)] text-[var(--berry)]',
            Icon: TrendingDown,
          }
        : {
            label: `Konstan (y = ${formatIndoNumber(scale, 1)})`,
            badgeClass: 'border-[var(--line-strong)] bg-[var(--mustard-soft)] text-[var(--ink)]',
            Icon: Minus,
          };

  const StatusIcon = statusMeta.Icon;

  return (
    <section
      aria-label="Eksplorasi Pertumbuhan Eksponen"
      className="space-y-4 rounded-[16px] border border-[var(--line)] bg-[var(--forest-soft)] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <SlidersHorizontal
            size={20}
            strokeWidth={1.75}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-[var(--forest)]"
          />
          <div>
            <h3 className="font-display text-base font-bold text-[var(--ink)] sm:text-lg">
              Eksplorasi pertumbuhan eksponen
            </h3>
            <p className="text-sm text-[var(--ink-muted)]">
              Ubah basis dan nilai x untuk mengamati bentuk kurva serta titik koordinatnya.
            </p>
          </div>
        </div>
      </div>

      {/* Preset cepat */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Pilihan cepat basis">
        {presets.map((preset) => {
          const active = Math.abs(base - preset.value) < 1e-6;
          return (
            <button
              key={preset.value}
              type="button"
              aria-pressed={active}
              onClick={() => setBase(preset.value)}
              className={[
                'min-h-[44px] rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors duration-150 motion-reduce:transition-none',
                active
                  ? 'border-[var(--forest)] bg-[var(--forest)] text-[var(--on-forest)]'
                  : 'border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper)]',
              ].join(' ')}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {/* Grafik SVG */}
      <div className="rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-2.5 sm:p-3">
        <svg
          viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
          role="img"
          aria-label={`Grafik fungsi eksponen dengan basis ${formatIndoNumber(base, 2)} pada titik x sama dengan ${formatIndoNumber(xVal, 1)} menghasilkan y sekitar ${yDisplay}`}
          className="h-auto w-full max-w-full select-none"
        >
          {/* Garis kisi */}
          {[-3, -2, -1, 1, 2, 3].map((gx) => (
            <line
              key={`gx-${gx}`}
              x1={toSvgX(gx)}
              y1={14}
              x2={toSvgX(gx)}
              y2={ORIGIN_Y}
              stroke="var(--line)"
              strokeWidth={1}
            />
          ))}
          {[2, 4, 6, 8].map((gy) => (
            <line
              key={`gy-${gy}`}
              x1={22}
              y1={toSvgY(gy)}
              x2={VIEWBOX_WIDTH - 18}
              y2={toSvgY(gy)}
              stroke="var(--line)"
              strokeWidth={1}
            />
          ))}

          {/* Sumbu X & Y */}
          <line
            x1={22}
            y1={ORIGIN_Y}
            x2={VIEWBOX_WIDTH - 16}
            y2={ORIGIN_Y}
            stroke="var(--line-strong)"
            strokeWidth={1.5}
          />
          <line
            x1={ORIGIN_X}
            y1={14}
            x2={ORIGIN_X}
            y2={ORIGIN_Y + 8}
            stroke="var(--line-strong)"
            strokeWidth={1.5}
          />

          {/* Label sumbu */}
          {[-3, -2, -1, 0, 1, 2, 3].map((gx) => (
            <text
              key={`lx-${gx}`}
              x={toSvgX(gx)}
              y={ORIGIN_Y + 18}
              textAnchor="middle"
              fontSize="10"
              fill="var(--ink-muted)"
            >
              {gx}
            </text>
          ))}
          {[2, 4, 6, 8].map((gy) => (
            <text
              key={`ly-${gy}`}
              x={ORIGIN_X - 7}
              y={toSvgY(gy) + 3.5}
              textAnchor="end"
              fontSize="10"
              fill="var(--ink-muted)"
            >
              {gy}
            </text>
          ))}
          <text
            x={VIEWBOX_WIDTH - 14}
            y={ORIGIN_Y - 6}
            textAnchor="end"
            fontSize="10"
            fontWeight="600"
            fill="var(--ink-muted)"
          >
            x
          </text>
          <text
            x={ORIGIN_X + 8}
            y={22}
            textAnchor="start"
            fontSize="10"
            fontWeight="600"
            fill="var(--ink-muted)"
          >
            y
          </text>

          {/* Kurva eksponen */}
          {curvePath && (
            <path
              d={curvePath}
              fill="none"
              stroke="var(--forest)"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Garis bantu proyeksi vertikal ke titik aktif */}
          <line
            x1={activeSvgX}
            y1={ORIGIN_Y}
            x2={activeSvgX}
            y2={activeSvgY}
            stroke="var(--berry)"
            strokeWidth={1.5}
            strokeDasharray="4 3"
          />

          {/* Titik potong sumbu Y: (0, scale) */}
          <circle
            cx={ORIGIN_X}
            cy={interceptSvgY}
            r={4}
            fill="var(--surface)"
            stroke="var(--forest)"
            strokeWidth={2}
          />

          {/* Titik aktif (x, y) */}
          <circle
            cx={activeSvgX}
            cy={activeSvgY}
            r={6}
            fill="var(--berry)"
            stroke="var(--surface)"
            strokeWidth={2}
          />
          <text
            x={
              trend === 'growth' && activeSvgX > 120
                ? Math.max(82, activeSvgX - 10)
                : Math.min(VIEWBOX_WIDTH - 48, Math.max(46, activeSvgX + 10))
            }
            y={Math.max(24, activeSvgY - 10)}
            textAnchor={trend === 'growth' && activeSvgX > 120 ? 'end' : 'start'}
            fontSize="11"
            fontWeight="700"
            fill="var(--ink)"
          >
            ({formatIndoNumber(xVal, 1)}; {isClipped ? '>8,4' : yDisplay})
          </text>
        </svg>
      </div>

      {/* Kontrol slider */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <StepperSliderControl
          id={`${uid}-base`}
          label="Basis b"
          value={base}
          min={0.25}
          max={3}
          step={0.25}
          valueDisplay={formatIndoNumber(base, 2)}
          onChange={setBase}
        />
        <StepperSliderControl
          id={`${uid}-x`}
          label="Nilai x"
          value={xVal}
          min={-3}
          max={3}
          step={0.5}
          valueDisplay={formatIndoNumber(xVal, 1)}
          onChange={setXVal}
        />
      </div>

      {/* Ringkasan live */}
      <div
        aria-live="polite"
        className="flex flex-col gap-2.5 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3.5 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="min-w-0 space-y-1">
          <div className="overflow-x-auto overflow-y-hidden py-1 text-sm text-[var(--ink)]">
            <MathFormula latex={formulaLatex} />
          </div>
          {isClipped && (
            <p className="text-xs text-[var(--ink-muted)]">
              Titik berada di atas batas grafik (y = {yDisplay}), ditandai di tepi atas sumbu y.
            </p>
          )}
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border px-3 py-1 text-xs font-bold sm:self-center ${statusMeta.badgeClass}`}
        >
          <StatusIcon size={15} strokeWidth={1.75} aria-hidden="true" />
          <span>{statusMeta.label}</span>
        </span>
      </div>
    </section>
  );
}
