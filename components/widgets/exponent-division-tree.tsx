'use client';

import { useMemo, useState } from 'react';
import { GitFork } from 'lucide-react';
import { MathFormula } from '@/components/math/math-formula';
import { computeDivisionTreeLevels, parseNumericParam } from './math-utils';

const SVG_WIDTH = 360;
const SVG_HEIGHT = 196;

export interface ExponentDivisionTreeProps {
  params?: Record<string, string | number | boolean>;
}

/**
 * Widget interaktif pohon pembelahan eksponen b^n (konversi dari ilustrasi SVG #m1 EkspoLog.html).
 */
export function ExponentDivisionTree({ params }: ExponentDivisionTreeProps) {
  const rawBase = parseNumericParam(params, 'initialBase', 2);
  const rawStage = parseNumericParam(params, 'initialStage', 2);

  const [base, setBase] = useState<2 | 3>(rawBase === 3 ? 3 : 2);
  const [stage, setStage] = useState<0 | 1 | 2 | 3>(
    rawStage === 0 || rawStage === 1 || rawStage === 2 || rawStage === 3 ? rawStage : 2,
  );

  const levels = useMemo(
    () => computeDivisionTreeLevels(base, stage, SVG_WIDTH, SVG_HEIGHT),
    [base, stage],
  );
  const totalCount = Math.pow(base, stage);

  return (
    <section
      aria-label="Pohon Pembelahan Eksponen"
      className="space-y-4 rounded-[16px] border border-[var(--line)] bg-[var(--forest-soft)] p-4 sm:p-5"
    >
      <div className="flex items-start gap-2.5">
        <GitFork
          size={20}
          strokeWidth={1.75}
          aria-hidden="true"
          className="mt-0.5 shrink-0 text-[var(--forest)]"
        />
        <div>
          <h3 className="font-display text-base font-bold text-[var(--ink)] sm:text-lg">
            Pohon pembelahan eksponen
          </h3>
          <p className="text-sm text-[var(--ink-muted)]">
            Setiap tahap mengalikan jumlah cabang dengan faktor basisnya.
          </p>
        </div>
      </div>

      {/* Kontrol basis & tahap */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Pilih faktor pembelahan">
          {([2, 3] as const).map((b) => {
            const active = base === b;
            return (
              <button
                key={b}
                type="button"
                aria-pressed={active}
                onClick={() => setBase(b)}
                className={[
                  'min-h-[44px] rounded-[12px] border px-3.5 py-2 text-sm font-semibold transition-colors duration-150 motion-reduce:transition-none',
                  active
                    ? 'border-[var(--forest)] bg-[var(--forest)] text-[var(--on-forest)]'
                    : 'border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper)]',
                ].join(' ')}
              >
                Membelah {b}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Pilih tahap n">
          {([0, 1, 2, 3] as const).map((n) => {
            const active = stage === n;
            return (
              <button
                key={n}
                type="button"
                aria-pressed={active}
                onClick={() => setStage(n)}
                className={[
                  'tabular-nums min-h-[44px] min-w-[54px] rounded-[12px] border px-3 py-2 text-sm font-semibold transition-colors duration-150 motion-reduce:transition-none',
                  active
                    ? 'border-[var(--berry)] bg-[var(--berry)] text-[var(--on-berry)]'
                    : 'border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper)]',
                ].join(' ')}
              >
                n = {n}
              </button>
            );
          })}
        </div>
      </div>

      {/* Visualisasi pohon SVG */}
      <div className="rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-2.5 sm:p-3">
        <svg
          viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
          role="img"
          aria-label={`Diagram pohon pembelahan basis ${base} pada tahap ${stage} menghasilkan ${totalCount} simpul`}
          className="h-auto w-full max-w-full select-none"
        >
          {/* Garis penghubung antar-tahap */}
          {levels.map((lvl) =>
            lvl.nodes.map((node) =>
              node.parentX !== undefined && node.parentY !== undefined ? (
                <line
                  key={`edge-${node.id}`}
                  x1={node.parentX}
                  y1={node.parentY}
                  x2={node.x}
                  y2={node.y}
                  stroke="var(--line-strong)"
                  strokeWidth={1.5}
                />
              ) : null,
            ),
          )}

          {/* Simpul tiap tahap */}
          {levels.map((lvl) => {
            const isFinalStage = lvl.stage === stage;
            const radius = lvl.count > 16 ? 4.5 : lvl.count > 8 ? 6.5 : 8.5;
            return lvl.nodes.map((node) => (
              <circle
                key={node.id}
                cx={node.x}
                cy={node.y}
                r={radius}
                fill={isFinalStage ? 'var(--berry)' : 'var(--forest)'}
                stroke="var(--surface)"
                strokeWidth={1.5}
              />
            ));
          })}

          {/* Label tahap di baris terakhir */}
          <text
            x={SVG_WIDTH / 2}
            y={SVG_HEIGHT - 6}
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill="var(--ink-muted)"
          >
            Tahap n = {stage} · {totalCount} simpul aktif
          </text>
        </svg>
      </div>

      {/* Ringkasan live */}
      <div
        aria-live="polite"
        className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] px-4 py-3"
      >
        <div className="text-base text-[var(--ink)]">
          <MathFormula latex={`${base}^{${stage}} = ${totalCount}`} />
        </div>
        <span className="tabular-nums text-sm font-semibold text-[var(--ink-muted)]">
          Jumlah akhir: <strong className="text-[var(--ink)]">{totalCount}</strong>
        </span>
      </div>
    </section>
  );
}
