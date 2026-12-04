'use client';

import { useId, useMemo, useRef, useState } from 'react';
import { BarChart2, Scale, TrendingUp } from 'lucide-react';
import { MathFormula } from '@/components/math/math-formula';
import { formatIndoNumber, snapStepNumber } from './math-utils';
import { computeStatisticsModel } from './kelas-x-part2-math-utils';
import {
  StepperSliderControl,
  svgClientToViewBox,
  WidgetChipButton,
  WidgetDirectHint,
  WidgetGuideDrawer,
  WidgetGuideToggleButton,
  WidgetLiveTip,
  WidgetPrecisionPanel,
} from './widget-controls';

const SVG_W = 360;
const SVG_H = 186;
const PAD_L = 22;
const PAD_R = 22;
const MIN_VAL = 0;
const MAX_VAL = 20;

function toSvgX(val: number): number {
  const ratio = (val - MIN_VAL) / (MAX_VAL - MIN_VAL);
  return Number((PAD_L + ratio * (SVG_W - PAD_L - PAD_R)).toFixed(1));
}

function svgXToVal(sx: number): number {
  const ratio = (sx - PAD_L) / (SVG_W - PAD_L - PAD_R);
  return MIN_VAL + ratio * (MAX_VAL - MIN_VAL);
}

const PRESETS = [
  { id: 'sym', label: 'Data simetris', values: [6, 8, 9, 10, 10, 11, 12, 14] },
  { id: 'skew', label: 'Miring kanan', values: [3, 4, 4, 5, 6, 8, 12, 16] },
  { id: 'outlier', label: 'Dengan pencilan', values: [5, 6, 7, 7, 8, 9, 10, 20] },
] as const;

const GUIDE_STEPS = [
  'Pilih preset Data simetris, Miring kanan, atau Dengan pencilan untuk melihat perbedaan letak Mean dan Median.',
  'Seret titik data mana saja ke kiri atau kanan langsung pada diagram titik (dot plot) untuk melihat efeknya pada Mean, Median, dan box plot.',
  'Buka "Atur nilai presisi" jika ingin mengubah nilai titik yang dipilih menggunakan slider/tombol langkah.',
] as const;

export interface StatisticsDistributionExplorerProps {
  params?: Record<string, string | number | boolean>;
}

/**
 * Widget interaktif eksplorasi statistika: dot plot, box plot, pemusatan & sebaran (Unit X-09).
 */
export function StatisticsDistributionExplorer({}: StatisticsDistributionExplorerProps) {
  const uid = useId();
  const [values, setValues] = useState<number[]>([...PRESETS[0].values]);
  const [selectedIndex, setSelectedIndex] = useState<number>(PRESETS[0].values.length - 1);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [guideOpen, setGuideOpen] = useState<boolean>(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const model = useMemo(() => computeStatisticsModel(values), [values]);
  const safeSelectedIdx = Math.min(selectedIndex, Math.max(0, values.length - 1));
  const activePointVal = values[safeSelectedIdx] ?? 14;
  const lastPointVal = values[values.length - 1] ?? 14;

  // Hitung tumpukan dot plot sambil menjaga indeks asli agar setiap titik bisa diseret langsung
  const dotStackPoints = useMemo(() => {
    const indexed = values
      .map((val, origIdx) => ({ val, origIdx }))
      .sort((x, y) => x.val - y.val || x.origIdx - y.origIdx);
    const counts = new Map<number, number>();
    return indexed.map(({ val, origIdx }) => {
      const stackIdx = counts.get(val) ?? 0;
      counts.set(val, stackIdx + 1);
      return {
        id: `d-${origIdx}`,
        origIdx,
        val,
        x: toSvgX(val),
        y: 86 - stackIdx * 12,
        isOutlierHigh: val >= 18,
      };
    });
  }, [values]);

  function startDotDrag(origIdx: number, e: React.PointerEvent<SVGGElement>) {
    e.stopPropagation();
    setSelectedIndex(origIdx);
    setDragIndex(origIdx);
    svgRef.current?.setPointerCapture(e.pointerId);
  }

  function handleSvgPointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (dragIndex === null || !svgRef.current) return;
    const pt = svgClientToViewBox(svgRef.current, e.clientX, e.clientY, SVG_W, SVG_H);
    const nextVal = snapStepNumber(svgXToVal(pt.x), MIN_VAL, MAX_VAL, 1);
    setValues((prev) => {
      if (prev[dragIndex] === nextVal) return prev;
      const next = [...prev];
      next[dragIndex] = nextVal;
      return next;
    });
  }

  function endDotDrag() {
    setDragIndex(null);
  }

  const guideId = `${uid}-guide`;
  const boxY = 122;
  const boxH = 22;

  const liveTip =
    model.skewKind === 'symmetric'
      ? 'Pada sebaran simetris, Mean dan Median hampir berimpit. Coba geser data terakhir ke 19–20 untuk melihat efek pencilan!'
      : 'Pencilan (outlier) menarik Mean ke arah ekor, sedangkan Median (Q₂) dan IQR tetap stabil.';

  return (
    <section
      aria-label="Eksplorasi statistika dan sebaran data"
      className="space-y-3 rounded-[16px] border border-[var(--line)] bg-[var(--forest-soft)] p-3.5 sm:p-5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <BarChart2
            size={20}
            strokeWidth={1.75}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-[var(--forest)]"
          />
          <div>
            <h3 className="font-display text-base font-bold text-[var(--ink)] sm:text-lg">
              Eksplorasi statistika dan sebaran data
            </h3>
            <p className="text-xs text-[var(--ink-muted)] sm:text-sm">
              Amati hubungan dot plot, box plot (Q₁–Q₃), serta sensitivitas Mean terhadap pencilan.
            </p>
          </div>
        </div>
        <WidgetGuideToggleButton
          open={guideOpen}
          controlsId={guideId}
          onToggle={() => setGuideOpen((prev) => !prev)}
        />
      </div>

      <WidgetGuideDrawer id={guideId} open={guideOpen} steps={GUIDE_STEPS} />

      {/* Preset & aksi data */}
      <div className="space-y-2 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">Pilih dataset contoh</p>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Pilih dataset statistika">
            {PRESETS.map((p) => {
              const isMatch =
                p.values.length === values.length && p.values.every((v, i) => v === values[i]);
              return (
                <WidgetChipButton
                  key={p.id}
                  active={isMatch}
                  onClick={() => {
                    setValues([...p.values]);
                    setSelectedIndex(p.values.length - 1);
                  }}
                >
                  {p.label}
                </WidgetChipButton>
              );
            })}
            <WidgetChipButton
              tone="berry"
              active={lastPointVal === 20}
              onClick={() => {
                setSelectedIndex(values.length - 1);
                setValues((prev) => {
                  const next = [...prev];
                  next[next.length - 1] = 20;
                  return next;
                });
              }}
            >
              Uji pencilan (20)
            </WidgetChipButton>
          </div>
        </div>
      </div>

      {/* Visualisasi Dot Plot + Box Plot (seret titik mana saja) */}
      <div className="rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-2.5 sm:p-3">
        <WidgetDirectHint text="Seret titik data mana saja ke kiri/kanan pada diagram untuk melihat pergeseran Mean & Median." />
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          role="img"
          aria-label={`Diagram titik dan kotak garis untuk ${model.n} data dengan Mean ${formatIndoNumber(model.mean, 2)} dan Median ${formatIndoNumber(model.median, 2)}`}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={endDotDrag}
          onPointerCancel={endDotDrag}
          className="h-auto w-full max-w-full select-none"
        >
          {/* Garis bantu skala 0..20 */}
          {[0, 4, 8, 12, 16, 20].map((tick) => {
            const tx = toSvgX(tick);
            return (
              <g key={`st-${tick}`}>
                <line
                  x1={tx}
                  y1={24}
                  x2={tx}
                  y2={156}
                  stroke="var(--line)"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />
                <text x={tx} y={174} textAnchor="middle" fontSize="9.5" fill="var(--ink-muted)">
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Sumbu bawah */}
          <line
            x1={PAD_L - 4}
            y1={156}
            x2={SVG_W - PAD_R + 4}
            y2={156}
            stroke="var(--line-strong)"
            strokeWidth={1.4}
          />

          {/* Garis vertikal Mean vs Median */}
          <line
            x1={toSvgX(model.median)}
            y1={22}
            x2={toSvgX(model.median)}
            y2={156}
            stroke="var(--forest)"
            strokeWidth={2}
          />
          <line
            x1={toSvgX(model.mean)}
            y1={22}
            x2={toSvgX(model.mean)}
            y2={156}
            stroke="var(--berry)"
            strokeWidth={2}
            strokeDasharray="4 3"
          />

          {/* Label Mean & Median di atas agar tidak bertabrakan */}
          {(() => {
            const medX = toSvgX(model.median);
            const meanX = toSvgX(model.mean);
            const close = Math.abs(medX - meanX) < 42;
            return (
              <>
                <text
                  x={close ? Math.max(44, Math.min(medX, meanX) - 6) : medX}
                  y={14}
                  textAnchor={close ? 'end' : 'middle'}
                  fontSize="9.5"
                  fontWeight="700"
                  fill="var(--forest)"
                >
                  Me: {formatIndoNumber(model.median, 1)}
                </text>
                <text
                  x={close ? Math.min(SVG_W - 44, Math.max(medX, meanX) + 6) : meanX}
                  y={14}
                  textAnchor={close ? 'start' : 'middle'}
                  fontSize="9.5"
                  fontWeight="700"
                  fill="var(--berry)"
                >
                  Mean: {formatIndoNumber(model.mean, 1)}
                </text>
              </>
            );
          })()}

          {/* Dot plot interaktif (setiap titik dapat diseret horizontal) */}
          {dotStackPoints.map((pt) => {
            const isSelected = pt.origIdx === safeSelectedIdx;
            const isDragging = pt.origIdx === dragIndex;
            return (
              <g
                key={pt.id}
                onPointerDown={(e) => startDotDrag(pt.origIdx, e)}
                style={{ touchAction: 'none' }}
                className={isDragging ? 'cursor-ew-resize' : 'cursor-grab'}
              >
                <circle cx={pt.x} cy={pt.y} r={14} fill="transparent" />
                {isSelected && (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={8}
                    fill="none"
                    stroke="var(--berry)"
                    strokeWidth={1.6}
                  />
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSelected ? 5.2 : 4.5}
                  fill={pt.isOutlierHigh ? 'var(--berry)' : 'var(--forest)'}
                  stroke="var(--surface)"
                  strokeWidth={1.2}
                />
              </g>
            );
          })}

          {/* Box-and-Whisker Plot (Min - Q1 - Q2 - Q3 - Max) */}
          <line
            x1={toSvgX(model.min)}
            y1={boxY + boxH / 2}
            x2={toSvgX(model.q1)}
            y2={boxY + boxH / 2}
            stroke="var(--ink)"
            strokeWidth={1.8}
          />
          <line
            x1={toSvgX(model.q3)}
            y1={boxY + boxH / 2}
            x2={toSvgX(model.max)}
            y2={boxY + boxH / 2}
            stroke="var(--ink)"
            strokeWidth={1.8}
          />
          <line
            x1={toSvgX(model.min)}
            y1={boxY + 4}
            x2={toSvgX(model.min)}
            y2={boxY + boxH - 4}
            stroke="var(--ink)"
            strokeWidth={2}
          />
          <line
            x1={toSvgX(model.max)}
            y1={boxY + 4}
            x2={toSvgX(model.max)}
            y2={boxY + boxH - 4}
            stroke="var(--ink)"
            strokeWidth={2}
          />
          <rect
            x={toSvgX(model.q1)}
            y={boxY}
            width={Math.max(4, toSvgX(model.q3) - toSvgX(model.q1))}
            height={boxH}
            rx={4}
            fill="var(--forest-soft)"
            stroke="var(--forest)"
            strokeWidth={2}
          />
          <line
            x1={toSvgX(model.median)}
            y1={boxY}
            x2={toSvgX(model.median)}
            y2={boxY + boxH}
            stroke="var(--forest)"
            strokeWidth={2.5}
          />
        </svg>

        {/* Legenda & data terurut */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-[var(--forest)] font-semibold">
              <span
                className="inline-block w-3.5 border-t-2 border-[var(--forest)]"
                aria-hidden="true"
              />
              <span>Median (Q₂)</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-[var(--berry)] font-semibold">
              <span
                className="inline-block w-3.5 border-t-2 border-dashed border-[var(--berry)]"
                aria-hidden="true"
              />
              <span>Mean (x̄)</span>
            </span>
          </div>
          <span className="tabular-nums text-[11px] font-medium">
            Data terurut: [{model.sorted.join(', ')}]
          </span>
        </div>
      </div>

      {/* Slider nilai presisi untuk titik terpilih (Opsi A: terlipat) */}
      <WidgetPrecisionPanel
        id={`${uid}-precision`}
        summaryText={`Titik #${safeSelectedIdx + 1} = ${formatIndoNumber(activePointVal, 0)}`}
      >
        <StepperSliderControl
          id={`${uid}-last-val`}
          label={`Geser nilai titik #${safeSelectedIdx + 1}`}
          value={activePointVal}
          min={0}
          max={20}
          step={1}
          valueDisplay={formatIndoNumber(activePointVal, 0)}
          onChange={(nextVal) =>
            setValues((prev) => {
              const next = [...prev];
              next[safeSelectedIdx] = nextVal;
              return next;
            })
          }
        />
      </WidgetPrecisionPanel>

      <WidgetLiveTip text={liveTip} />

      {/* Ringkasan live */}
      <div
        aria-live="polite"
        className="space-y-2.5 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)]">
            <Scale size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Ukuran pemusatan &amp; penyebaran</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--forest)] bg-[var(--forest-soft)] px-3 py-1 text-xs font-bold text-[var(--forest)]">
            <TrendingUp size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>{model.skewLabel}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="overflow-x-auto overflow-y-hidden rounded-[8px] bg-[var(--paper)] px-2.5 py-1.5 text-sm text-[var(--ink)]">
            <MathFormula latex={model.meanLatex} />
          </div>
          <div className="overflow-x-auto overflow-y-hidden rounded-[8px] bg-[var(--paper)] px-2.5 py-1.5 text-sm text-[var(--ink)]">
            <MathFormula latex={model.medianLatex} />
          </div>
          <div className="overflow-x-auto overflow-y-hidden rounded-[8px] bg-[var(--paper)] px-2.5 py-1.5 text-sm text-[var(--ink)]">
            <MathFormula latex={model.quartilesLatex} />
          </div>
          <div className="overflow-x-auto overflow-y-hidden rounded-[8px] bg-[var(--paper)] px-2.5 py-1.5 text-sm text-[var(--ink)]">
            <MathFormula latex={model.spreadLatex} />
          </div>
        </div>
      </div>
    </section>
  );
}
