'use client';

import { useId, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Spline } from 'lucide-react';
import { MathFormula } from '@/components/math/math-formula';
import { formatIndoNumber, parseNumericParam, snapStepNumber } from './math-utils';
import { computeQuadraticModel, normalizeNonZeroQuadA } from './kelas-x-part2-math-utils';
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

const SIZE = 280;
const MIN_X = -6;
const MAX_X = 6;
const MIN_Y = -8;
const MAX_Y = 8;
const PAD = 24;

function toSvgX(x: number): number {
  const ratio = (x - MIN_X) / (MAX_X - MIN_X);
  return Number((PAD + ratio * (SIZE - PAD * 2)).toFixed(1));
}

function toSvgY(y: number): number {
  const ratio = (y - MIN_Y) / (MAX_Y - MIN_Y);
  return Number((SIZE - PAD - ratio * (SIZE - PAD * 2)).toFixed(1));
}

function svgToCoordX(sx: number): number {
  const ratio = (sx - PAD) / (SIZE - PAD * 2);
  return MIN_X + ratio * (MAX_X - MIN_X);
}

function svgToCoordY(sy: number): number {
  const ratio = (SIZE - PAD - sy) / (SIZE - PAD * 2);
  return MIN_Y + ratio * (MAX_Y - MIN_Y);
}

const GUIDE_STEPS = [
  'Pilih salah satu Contoh cepat untuk membandingkan diskriminan D > 0, D = 0, D < 0, dan arah buka parabola.',
  'Seret langsung titik puncak P(h; k) pada bidang grafik untuk menggeser parabola secara interaktif.',
  'Buka "Atur nilai presisi" jika ingin mengubah koefisien a (kelengkungan & arah buka), b, dan c secara eksak.',
] as const;

export interface QuadraticParabolaExplorerProps {
  params?: Record<string, string | number | boolean>;
}

/**
 * Widget interaktif grafik fungsi kuadrat f(x) = ax^2 + bx + c (Unit X-07).
 */
export function QuadraticParabolaExplorer({ params }: QuadraticParabolaExplorerProps) {
  const uid = useId();
  const initialA = normalizeNonZeroQuadA(parseNumericParam(params, 'initialA', 1));
  const initialB = snapStepNumber(parseNumericParam(params, 'initialB', -2), -6, 6, 1);
  const initialC = snapStepNumber(parseNumericParam(params, 'initialC', -3), -6, 6, 1);

  const [a, setA] = useState<number>(initialA);
  const [b, setB] = useState<number>(initialB);
  const [c, setC] = useState<number>(initialC);
  const [guideOpen, setGuideOpen] = useState<boolean>(false);
  const [draggingVertex, setDraggingVertex] = useState<boolean>(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const model = useMemo(() => computeQuadraticModel(a, b, c), [a, b, c]);

  function startVertexDrag(e: React.PointerEvent<SVGGElement>) {
    e.stopPropagation();
    setDraggingVertex(true);
    svgRef.current?.setPointerCapture(e.pointerId);
  }

  function handleSvgPointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!draggingVertex || !svgRef.current) return;
    const pt = svgClientToViewBox(svgRef.current, e.clientX, e.clientY, SIZE, SIZE);
    const hx = Math.min(4, Math.max(-4, svgToCoordX(pt.x)));
    const ky = Math.min(6, Math.max(-6, svgToCoordY(pt.y)));
    const nextB = snapStepNumber(-2 * a * hx, -6, 6, 1);
    const actualH = -nextB / (2 * a);
    const nextC = snapStepNumber(ky + a * actualH * actualH, -6, 6, 1);
    setB(nextB);
    setC(nextC);
  }

  function endVertexDrag() {
    setDraggingVertex(false);
  }

  const curvePath = useMemo(() => {
    if (model.curvePoints.length === 0) return '';
    return model.curvePoints
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${toSvgX(pt.x)},${toSvgY(pt.y)}`)
      .join(' ');
  }, [model.curvePoints]);

  const presets = [
    {
      id: 'd-pos',
      label: 'D > 0 (2 akar)',
      a: 1,
      b: -2,
      c: -3,
    },
    {
      id: 'd-zero',
      label: 'D = 0 (menyinggung)',
      a: 1,
      b: -4,
      c: 4,
    },
    {
      id: 'd-neg',
      label: 'D < 0 (definit)',
      a: 1,
      b: 0,
      c: 2,
    },
    {
      id: 'downward',
      label: 'Terbuka bawah (a < 0)',
      a: -1,
      b: 2,
      c: 3,
    },
  ];

  const guideId = `${uid}-guide`;
  const clipId = `${uid}-clip`;
  const originX = toSvgX(0);
  const originY = toSvgY(0);

  const liveTip =
    model.discriminantKind === 'two-roots'
      ? 'Nilai D > 0 membuat parabola memotong sumbu-x di dua titik x₁ dan x₂.'
      : model.discriminantKind === 'one-root'
        ? 'Nilai D = 0 berarti titik puncak tepat menyentuh sumbu-x (memiliki 1 akar kembar).'
        : model.opensUp
          ? 'Karena a > 0 dan D < 0, seluruh parabola berada di atas sumbu-x (definit positif).'
          : 'Karena a < 0 dan D < 0, seluruh parabola berada di bawah sumbu-x (definit negatif).';

  const DirIcon = model.opensUp ? ArrowUp : ArrowDown;

  return (
    <section
      aria-label="Eksplorasi grafik fungsi kuadrat"
      className="space-y-3 rounded-[16px] border border-[var(--line)] bg-[var(--forest-soft)] p-3.5 sm:p-5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <Spline
            size={20}
            strokeWidth={1.75}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-[var(--forest)]"
          />
          <div>
            <h3 className="font-display text-base font-bold text-[var(--ink)] sm:text-lg">
              Eksplorasi grafik fungsi kuadrat
            </h3>
            <p className="text-xs text-[var(--ink-muted)] sm:text-sm">
              Amati pengaruh a, b, dan c terhadap arah parabola, titik puncak, dan diskriminan D.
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

      {/* Preset cepat */}
      <div className="space-y-1 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3">
        <p className="text-[11px] font-semibold text-[var(--ink-muted)]">Contoh cepat</p>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Contoh cepat fungsi kuadrat">
          {presets.map((p) => {
            const active = Math.abs(model.a - p.a) < 1e-6 && model.b === p.b && model.c === p.c;
            return (
              <WidgetChipButton
                key={p.id}
                active={active}
                onClick={() => {
                  setA(p.a);
                  setB(p.b);
                  setC(p.c);
                }}
              >
                {p.label}
              </WidgetChipButton>
            );
          })}
        </div>
      </div>

      {/* Grafik Parabola SVG (seret titik puncak langsung) */}
      <div className="rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3">
        <WidgetDirectHint text="Seret titik puncak P(h; k) langsung pada bidang untuk menggeser parabola." />
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          role="img"
          aria-label={`Grafik fungsi kuadrat dengan puncak di (${formatIndoNumber(model.vertexX, 2)}; ${formatIndoNumber(model.vertexY, 2)}) dan status ${model.statusLabel}`}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={endVertexDrag}
          onPointerCancel={endVertexDrag}
          className="mx-auto block h-auto w-full max-w-[304px] select-none"
        >
          <defs>
            <clipPath id={clipId}>
              <rect x={PAD} y={PAD} width={SIZE - PAD * 2} height={SIZE - PAD * 2} />
            </clipPath>
          </defs>

          {/* Kisi */}
          {[-4, -2, 2, 4].map((gx) => (
            <line
              key={`gx-${gx}`}
              x1={toSvgX(gx)}
              y1={PAD}
              x2={toSvgX(gx)}
              y2={SIZE - PAD}
              stroke="var(--line)"
              strokeWidth={1}
            />
          ))}
          {[-6, -4, -2, 2, 4, 6].map((gy) => (
            <line
              key={`gy-${gy}`}
              x1={PAD}
              y1={toSvgY(gy)}
              x2={SIZE - PAD}
              y2={toSvgY(gy)}
              stroke="var(--line)"
              strokeWidth={1}
            />
          ))}

          {/* Sumbu X & Y */}
          <line
            x1={PAD}
            y1={originY}
            x2={SIZE - PAD}
            y2={originY}
            stroke="var(--line-strong)"
            strokeWidth={1.5}
          />
          <line
            x1={originX}
            y1={PAD}
            x2={originX}
            y2={SIZE - PAD}
            stroke="var(--line-strong)"
            strokeWidth={1.5}
          />

          {[-4, -2, 2, 4].map((n) => (
            <text
              key={`lx-${n}`}
              x={toSvgX(n)}
              y={originY + 12}
              textAnchor="middle"
              fontSize="8.5"
              fill="var(--ink-muted)"
            >
              {n}
            </text>
          ))}
          {[-6, -4, -2, 2, 4, 6].map((n) => (
            <text
              key={`ly-${n}`}
              x={originX - 7}
              y={toSvgY(n) + 3}
              textAnchor="end"
              fontSize="8.5"
              fill="var(--ink-muted)"
            >
              {n}
            </text>
          ))}

          {/* Sumbu simetri x = -b/(2a) */}
          {model.vertexX >= MIN_X && model.vertexX <= MAX_X && (
            <line
              x1={toSvgX(model.vertexX)}
              y1={PAD}
              x2={toSvgX(model.vertexX)}
              y2={SIZE - PAD}
              stroke="var(--ink-muted)"
              strokeWidth={1.3}
              strokeDasharray="4 3"
              clipPath={`url(#${clipId})`}
            />
          )}

          {/* Kurva parabola */}
          {curvePath && (
            <path
              d={curvePath}
              fill="none"
              stroke="var(--forest)"
              strokeWidth={2.6}
              strokeLinecap="round"
              strokeLinejoin="round"
              clipPath={`url(#${clipId})`}
            />
          )}

          {/* Titik potong sumbu Y: (0, c) */}
          {model.yIntercept >= MIN_Y && model.yIntercept <= MAX_Y && (
            <circle
              cx={originX}
              cy={toSvgY(model.yIntercept)}
              r={4.2}
              fill="var(--surface)"
              stroke="var(--forest)"
              strokeWidth={2}
            />
          )}

          {/* Akar-akar pada sumbu X */}
          {model.roots.map((r, idx) => {
            if (r < MIN_X || r > MAX_X) return null;
            return (
              <circle
                key={`root-${idx}`}
                cx={toSvgX(r)}
                cy={originY}
                r={5}
                fill="var(--gold)"
                stroke="var(--ink)"
                strokeWidth={1.6}
              />
            );
          })}

          {/* Titik puncak (vertex) — dapat diseret langsung */}
          {model.vertexX >= MIN_X &&
            model.vertexX <= MAX_X &&
            model.vertexY >= MIN_Y &&
            model.vertexY <= MAX_Y && (
              <g
                onPointerDown={startVertexDrag}
                style={{ touchAction: 'none' }}
                className={draggingVertex ? 'cursor-grabbing' : 'cursor-grab'}
              >
                <circle
                  cx={toSvgX(model.vertexX)}
                  cy={toSvgY(model.vertexY)}
                  r={20}
                  fill="transparent"
                />
                <circle
                  cx={toSvgX(model.vertexX)}
                  cy={toSvgY(model.vertexY)}
                  r={10}
                  fill="none"
                  stroke="var(--berry)"
                  strokeWidth={1.2}
                  strokeOpacity="0.45"
                />
                <circle
                  cx={toSvgX(model.vertexX)}
                  cy={toSvgY(model.vertexY)}
                  r={5.5}
                  fill="var(--berry)"
                  stroke="var(--surface)"
                  strokeWidth={2}
                />
                <text
                  x={Math.min(SIZE - 54, Math.max(54, toSvgX(model.vertexX)))}
                  y={
                    model.opensUp
                      ? Math.min(SIZE - PAD - 6, toSvgY(model.vertexY) + 16)
                      : Math.max(PAD + 12, toSvgY(model.vertexY) - 10)
                  }
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="700"
                  fill="var(--berry)"
                  stroke="var(--surface)"
                  strokeWidth={3}
                  paintOrder="stroke"
                >
                  P({formatIndoNumber(model.vertexX, 1)}; {formatIndoNumber(model.vertexY, 1)})
                </text>
              </g>
            )}
        </svg>

        {/* Legenda */}
        <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-medium text-[var(--ink-muted)]">
          <span className="inline-flex items-center gap-1.5 text-[var(--ink)]">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--berry)]"
              aria-hidden="true"
            />
            <span>Titik puncak</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--ink)]">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full border border-[var(--ink)] bg-[var(--gold)]"
              aria-hidden="true"
            />
            <span>Akar sumbu-x</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block w-3.5 border-t-2 border-dashed border-[var(--ink-muted)]"
              aria-hidden="true"
            />
            <span>Sumbu simetri</span>
          </span>
        </div>
      </div>

      {/* Kontrol koefisien presisi a, b, c (Opsi A: terlipat) */}
      <WidgetPrecisionPanel
        id={`${uid}-precision`}
        summaryText={`a = ${formatIndoNumber(model.a, 1)}, b = ${model.b}, c = ${model.c}`}
      >
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <StepperSliderControl
            id={`${uid}-a`}
            label="Koefisien a (a ≠ 0)"
            value={model.a}
            min={-3}
            max={3}
            step={0.5}
            valueDisplay={formatIndoNumber(model.a, 1)}
            onChange={(next) => setA((prev) => normalizeNonZeroQuadA(next, prev))}
          />
          <StepperSliderControl
            id={`${uid}-b`}
            label="Koefisien b"
            value={model.b}
            min={-6}
            max={6}
            step={1}
            valueDisplay={formatIndoNumber(model.b, 0)}
            onChange={setB}
          />
          <StepperSliderControl
            id={`${uid}-c`}
            label="Konstanta c"
            value={model.c}
            min={-6}
            max={6}
            step={1}
            valueDisplay={formatIndoNumber(model.c, 0)}
            onChange={setC}
          />
        </div>
      </WidgetPrecisionPanel>

      <WidgetLiveTip text={liveTip} />

      {/* Ringkasan live */}
      <div
        aria-live="polite"
        className="space-y-2.5 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="overflow-x-auto overflow-y-hidden text-sm text-[var(--ink)]">
            <MathFormula latex={`${model.standardLatex} \\;\\equiv\\; ${model.vertexFormLatex}`} />
          </div>
          <span
            className={[
              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold',
              model.opensUp
                ? 'border-[var(--forest)] bg-[var(--forest-soft)] text-[var(--forest)]'
                : 'border-[var(--berry)] bg-[var(--berry-soft)] text-[var(--berry)]',
            ].join(' ')}
          >
            <DirIcon size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>{model.statusLabel}</span>
          </span>
        </div>

        <div className="space-y-1 border-t border-[var(--line)] pt-2 text-sm text-[var(--ink)]">
          <div className="overflow-x-auto overflow-y-hidden py-0.5">
            <MathFormula latex={`${model.vertexLatex} \\quad|\\quad ${model.discriminantLatex}`} />
          </div>
          <div className="overflow-x-auto overflow-y-hidden py-0.5">
            <MathFormula latex={model.rootsLatex} />
          </div>
        </div>
      </div>
    </section>
  );
}
