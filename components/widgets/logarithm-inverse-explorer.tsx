'use client';

import { useId, useMemo, useState } from 'react';
import { FlipHorizontal2 } from 'lucide-react';
import { MathFormula } from '@/components/math/math-formula';
import {
  computeInverseReflectionPair,
  formatIndoNumber,
  parseNumericParam,
  snapStepNumber,
} from './math-utils';
import { StepperSliderControl } from './widget-controls';

const SIZE = 240;
const MIN_COORD = -1.5;
const MAX_COORD = 5.5;
const PAD = 22;

function toSvgCoord(val: number): number {
  const ratio = (val - MIN_COORD) / (MAX_COORD - MIN_COORD);
  return Number((PAD + ratio * (SIZE - PAD * 2)).toFixed(1));
}

function toSvgYCoord(val: number): number {
  const ratio = (val - MIN_COORD) / (MAX_COORD - MIN_COORD);
  return Number((SIZE - PAD - ratio * (SIZE - PAD * 2)).toFixed(1));
}

export interface LogarithmInverseExplorerProps {
  params?: Record<string, string | number | boolean>;
}

/**
 * Widget interaktif refleksi kurva y = b^x dan y = {}^b log(x) terhadap garis y = x
 * (konversi dari EkspoLog.html #m4).
 */
export function LogarithmInverseExplorer({ params }: LogarithmInverseExplorerProps) {
  const uid = useId();
  const initialBase = snapStepNumber(parseNumericParam(params, 'initialBase', 2), 2, 5, 1);
  const initialT = snapStepNumber(parseNumericParam(params, 'initialT', 1), -1, 2, 0.5);

  const [base, setBase] = useState<number>(initialBase);
  const [tVal, setTVal] = useState<number>(initialT);

  const model = computeInverseReflectionPair(base, tVal);

  const { expPath, logPath } = useMemo(() => {
    const expPts: string[] = [];
    const logPts: string[] = [];

    for (let x = -1.4; x <= 3.0; x += 0.08) {
      const y = Math.pow(base, x);
      if (y >= MIN_COORD && y <= MAX_COORD) {
        expPts.push(`${expPts.length === 0 ? 'M' : 'L'}${toSvgCoord(x)},${toSvgYCoord(y)}`);
      }
    }

    for (let x = 0.08; x <= MAX_COORD; x += 0.08) {
      const y = Math.log(x) / Math.log(base);
      if (y >= MIN_COORD && y <= MAX_COORD) {
        logPts.push(`${logPts.length === 0 ? 'M' : 'L'}${toSvgCoord(x)},${toSvgYCoord(y)}`);
      }
    }

    return { expPath: expPts.join(' '), logPath: logPts.join(' ') };
  }, [base]);

  const pX = toSvgCoord(Math.min(MAX_COORD, Math.max(MIN_COORD, model.pointP.x)));
  const pY = toSvgYCoord(Math.min(MAX_COORD, Math.max(MIN_COORD, model.pointP.y)));
  const pPrimeX = toSvgCoord(Math.min(MAX_COORD, Math.max(MIN_COORD, model.pointPPrime.x)));
  const pPrimeY = toSvgYCoord(Math.min(MAX_COORD, Math.max(MIN_COORD, model.pointPPrime.y)));

  const axisOriginX = toSvgCoord(0);
  const axisOriginY = toSvgYCoord(0);

  return (
    <section
      aria-label="Hubungan Eksponen dan Logaritma"
      className="space-y-4 rounded-[16px] border border-[var(--line)] bg-[var(--forest-soft)] p-4 sm:p-5"
    >
      <div className="flex items-start gap-2.5">
        <FlipHorizontal2
          size={20}
          strokeWidth={1.75}
          aria-hidden="true"
          className="mt-0.5 shrink-0 text-[var(--forest)]"
        />
        <div>
          <h3 className="font-display text-base font-bold text-[var(--ink)] sm:text-lg">
            Hubungan eksponen dan logaritma
          </h3>
          <p className="text-sm text-[var(--ink-muted)]">
            Kurva logaritma adalah hasil pencerminan kurva eksponen terhadap garis simetri y = x.
          </p>
        </div>
      </div>

      {/* Pilihan basis */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Pilih basis">
        {[2, 3, 4, 5].map((b) => {
          const active = base === b;
          return (
            <button
              key={b}
              type="button"
              aria-pressed={active}
              onClick={() => setBase(b)}
              className={[
                'min-h-[44px] min-w-[60px] rounded-[12px] border px-3.5 py-2 text-sm font-semibold transition-colors duration-150 motion-reduce:transition-none',
                active
                  ? 'border-[var(--forest)] bg-[var(--forest)] text-[var(--on-forest)]'
                  : 'border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper)]',
              ].join(' ')}
            >
              Basis {b}
            </button>
          );
        })}
      </div>

      {/* Grafik SVG simetris 1:1 */}
      <div className="rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3">
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          role="img"
          aria-label={`Grafik pencerminan kurva eksponen basis ${model.base} dan logaritma terhadap garis y sama dengan x dengan titik P(${formatIndoNumber(model.pointP.x, 1)}, ${formatIndoNumber(model.pointP.y, 2)}) dan P aksen (${formatIndoNumber(model.pointPPrime.x, 2)}, ${formatIndoNumber(model.pointPPrime.y, 1)})`}
          className="mx-auto block h-auto w-full max-w-[280px] select-none"
        >
          {/* Kisi */}
          {[-1, 1, 2, 3, 4, 5].map((g) => (
            <g key={`grid-${g}`}>
              <line
                x1={toSvgCoord(g)}
                y1={PAD}
                x2={toSvgCoord(g)}
                y2={SIZE - PAD}
                stroke="var(--line)"
                strokeWidth={1}
              />
              <line
                x1={PAD}
                y1={toSvgYCoord(g)}
                x2={SIZE - PAD}
                y2={toSvgYCoord(g)}
                stroke="var(--line)"
                strokeWidth={1}
              />
            </g>
          ))}

          {/* Sumbu X & Y */}
          <line
            x1={PAD}
            y1={axisOriginY}
            x2={SIZE - PAD}
            y2={axisOriginY}
            stroke="var(--line-strong)"
            strokeWidth={1.5}
          />
          <line
            x1={axisOriginX}
            y1={PAD}
            x2={axisOriginX}
            y2={SIZE - PAD}
            stroke="var(--line-strong)"
            strokeWidth={1.5}
          />

          {/* Label angka sumbu */}
          {[1, 2, 3, 4, 5].map((n) => (
            <g key={`lbl-${n}`}>
              <text
                x={toSvgCoord(n)}
                y={axisOriginY + 13}
                textAnchor="middle"
                fontSize="9"
                fill="var(--ink-muted)"
              >
                {n}
              </text>
              <text
                x={axisOriginX - 8}
                y={toSvgYCoord(n) + 3}
                textAnchor="end"
                fontSize="9"
                fill="var(--ink-muted)"
              >
                {n}
              </text>
            </g>
          ))}

          {/* Garis simetri y = x */}
          <line
            x1={toSvgCoord(MIN_COORD)}
            y1={toSvgYCoord(MIN_COORD)}
            x2={toSvgCoord(MAX_COORD)}
            y2={toSvgYCoord(MAX_COORD)}
            stroke="var(--ink-muted)"
            strokeWidth={1.4}
            strokeDasharray="5 4"
          />

          {/* Kurva eksponen dan logaritma */}
          {expPath && (
            <path
              d={expPath}
              fill="none"
              stroke="var(--forest)"
              strokeWidth={2.5}
              strokeLinecap="round"
            />
          )}
          {logPath && (
            <path
              d={logPath}
              fill="none"
              stroke="var(--berry)"
              strokeWidth={2.5}
              strokeLinecap="round"
            />
          )}

          {/* Garis penghubung pencerminan P <-> P' */}
          <line
            x1={pX}
            y1={pY}
            x2={pPrimeX}
            y2={pPrimeY}
            stroke="var(--line-strong)"
            strokeWidth={1.3}
            strokeDasharray="3 3"
          />

          {/* Titik P pada kurva eksponen (lingkaran forest) */}
          <circle
            cx={pX}
            cy={pY}
            r={5.5}
            fill="var(--forest)"
            stroke="var(--surface)"
            strokeWidth={1.8}
          />

          {/* Titik P' pada kurva logaritma (belah ketupat berry) */}
          <polygon
            points={`${pPrimeX},${pPrimeY - 6} ${pPrimeX + 6},${pPrimeY} ${pPrimeX},${pPrimeY + 6} ${pPrimeX - 6},${pPrimeY}`}
            fill="var(--berry)"
            stroke="var(--surface)"
            strokeWidth={1.5}
          />
        </svg>

        {/* Legenda */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs font-medium text-[var(--ink)]">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--forest)]"
              aria-hidden="true"
            />
            <span>Kurva eksponen (titik P)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 rotate-45 bg-[var(--berry)]"
              aria-hidden="true"
            />
            <span>Kurva logaritma (titik P&apos;)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--ink-muted)]">
            <span
              className="inline-block w-4 border-t-2 border-dashed border-[var(--ink-muted)]"
              aria-hidden="true"
            />
            <span>Garis y = x</span>
          </span>
        </div>
      </div>

      {/* Kontrol t */}
      <StepperSliderControl
        id={`${uid}-t`}
        label="Nilai masukan t"
        value={model.t}
        min={-1}
        max={2}
        step={0.5}
        valueDisplay={formatIndoNumber(model.t, 1)}
        onChange={setTVal}
      />

      {/* Ringkasan koordinat & rumus */}
      <div
        aria-live="polite"
        className="space-y-2 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="tabular-nums font-semibold text-[var(--forest)]">
            P({formatIndoNumber(model.pointP.x, 1)}; {formatIndoNumber(model.pointP.y, 2)})
          </span>
          <span className="tabular-nums font-semibold text-[var(--berry)]">
            P&apos;({formatIndoNumber(model.pointPPrime.x, 2)};{' '}
            {formatIndoNumber(model.pointPPrime.y, 1)})
          </span>
        </div>
        <div className="overflow-x-auto overflow-y-hidden py-1 text-sm text-[var(--ink)]">
          <MathFormula latex={model.latex} />
        </div>
      </div>
    </section>
  );
}
