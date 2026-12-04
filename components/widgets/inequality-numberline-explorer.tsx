'use client';

import { useId, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, MoveHorizontal, XCircle } from 'lucide-react';
import { MathFormula } from '@/components/math/math-formula';
import { formatIndoNumber, parseNumericParam, snapStepNumber } from './math-utils';
import {
  computeInequalityNumberlineModel,
  normalizeNonZeroA,
  opToSymbol,
  parseStringParam,
  type InequalityMode,
  type InequalityOp,
} from './stage2-math-utils';
import {
  StepperSliderControl,
  svgClientToViewBox,
  WidgetChipButton,
  WidgetDirectHint,
  WidgetGuideDrawer,
  WidgetGuideToggleButton,
  WidgetLiveTip,
  WidgetPrecisionPanel,
  WidgetSegmentedControl,
} from './widget-controls';

const VIEWBOX_WIDTH = 360;
const VIEWBOX_HEIGHT = 140;
const MIN_X = -10;
const MAX_X = 10;
const PAD_X = 24;
const AXIS_Y = 76;

const GUIDE_STEPS = [
  'Pilih bentuk pertidaksamaan (PtLSV atau Nilai Mutlak) serta tanda pembanding (<, ≤, >, ≥).',
  'Seret langsung pin uji atau titik batas (dan titik pusat p pada mode Nilai Mutlak) di sepanjang garis bilangan.',
  'Buka "Atur nilai presisi" jika ingin mengubah koefisien a, b, c atau titik uji menggunakan slider/stepper.',
] as const;

function toSvgX(x: number): number {
  const clamped = Math.min(MAX_X, Math.max(MIN_X, x));
  const ratio = (clamped - MIN_X) / (MAX_X - MIN_X);
  return Number((PAD_X + ratio * (VIEWBOX_WIDTH - PAD_X * 2)).toFixed(1));
}

function svgXToVal(sx: number): number {
  const ratio = (sx - PAD_X) / (VIEWBOX_WIDTH - PAD_X * 2);
  return MIN_X + ratio * (MAX_X - MIN_X);
}

export interface InequalityNumberlineExplorerProps {
  params?: Record<string, string | number | boolean>;
}

/**
 * Widget interaktif garis bilangan PtLSV dan pertidaksamaan nilai mutlak (Unit X-04).
 */
export function InequalityNumberlineExplorer({ params }: InequalityNumberlineExplorerProps) {
  const uid = useId();
  const initialMode = parseStringParam<InequalityMode>(
    params,
    'initialMode',
    ['ptlsv', 'abs'],
    'ptlsv',
  );
  const initialOp = parseStringParam<InequalityOp>(
    params,
    'initialOp',
    ['lt', 'lte', 'gt', 'gte'],
    'lte',
  );
  const initialA = normalizeNonZeroA(parseNumericParam(params, 'initialA', -2));
  const initialB = snapStepNumber(parseNumericParam(params, 'initialB', 4), -8, 8, 1);
  const initialC = snapStepNumber(parseNumericParam(params, 'initialC', 2), -10, 10, 1);
  const initialP = snapStepNumber(parseNumericParam(params, 'initialP', 2), -5, 5, 1);
  const initialK = snapStepNumber(parseNumericParam(params, 'initialK', 3), 0, 6, 1);
  const initialTestX = snapStepNumber(parseNumericParam(params, 'initialTestX', 2), -10, 10, 0.5);

  const [mode, setMode] = useState<InequalityMode>(initialMode);
  const [op, setOp] = useState<InequalityOp>(initialOp);
  const [a, setA] = useState<number>(initialA);
  const [b, setB] = useState<number>(initialB);
  const [c, setC] = useState<number>(initialC);
  const [p, setP] = useState<number>(initialP);
  const [k, setK] = useState<number>(initialK);
  const [testX, setTestX] = useState<number>(initialTestX);
  const [guideOpen, setGuideOpen] = useState<boolean>(false);
  const [dragTarget, setDragTarget] = useState<
    'test' | 'ptlsv-boundary' | 'abs-center' | 'abs-radius' | null
  >(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  function startDrag(
    target: 'test' | 'ptlsv-boundary' | 'abs-center' | 'abs-radius',
    e: React.PointerEvent<SVGGElement>,
  ) {
    e.stopPropagation();
    setDragTarget(target);
    svgRef.current?.setPointerCapture(e.pointerId);
  }

  function handleSvgPointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!dragTarget || !svgRef.current) return;
    const pt = svgClientToViewBox(
      svgRef.current,
      e.clientX,
      e.clientY,
      VIEWBOX_WIDTH,
      VIEWBOX_HEIGHT,
    );
    const rawVal = svgXToVal(pt.x);

    if (dragTarget === 'test') {
      setTestX(snapStepNumber(rawVal, -10, 10, 0.5));
    } else if (dragTarget === 'ptlsv-boundary') {
      const snappedX = snapStepNumber(rawVal, -8, 8, 0.5);
      setC(snapStepNumber(a * snappedX + b, -10, 10, 1));
    } else if (dragTarget === 'abs-center') {
      setP(snapStepNumber(rawVal, -5, 5, 1));
    } else if (dragTarget === 'abs-radius') {
      setK(snapStepNumber(Math.abs(rawVal - p), 0, 6, 1));
    }
  }

  function endDrag() {
    setDragTarget(null);
  }

  const model = useMemo(
    () =>
      computeInequalityNumberlineModel({
        mode,
        op,
        a,
        b,
        c,
        p,
        k,
        testX,
      }),
    [mode, op, a, b, c, p, k, testX],
  );

  const presets = [
    {
      id: 'neg-a',
      label: '-2x + 4 ≤ 2 (a < 0)',
      active:
        model.mode === 'ptlsv' &&
        model.op === 'lte' &&
        model.a === -2 &&
        model.b === 4 &&
        model.c === 2,
      apply: () => {
        setMode('ptlsv');
        setOp('lte');
        setA(-2);
        setB(4);
        setC(2);
        setTestX(2);
      },
    },
    {
      id: 'abs-lt',
      label: '|x - 2| < 3 (antara)',
      active: model.mode === 'abs' && model.op === 'lt' && model.p === 2 && model.k === 3,
      apply: () => {
        setMode('abs');
        setOp('lt');
        setP(2);
        setK(3);
        setTestX(1);
      },
    },
    {
      id: 'abs-gte',
      label: '|x + 1| ≥ 2 (luar)',
      active: model.mode === 'abs' && model.op === 'gte' && model.p === -1 && model.k === 2,
      apply: () => {
        setMode('abs');
        setOp('gte');
        setP(-1);
        setK(2);
        setTestX(2);
      },
    },
  ];

  const ticks = [-10, -8, -6, -4, -2, 0, 2, 4, 6, 8, 10];
  const testSvgX = toSvgX(model.testX);
  const guideId = `${uid}-guide`;

  const liveTip =
    model.mode === 'ptlsv'
      ? model.flipped
        ? 'Karena koefisien a negatif, membagi kedua ruas dengan a membalik arah tanda pertidaksamaan.'
        : 'Coba geser koefisien a ke nilai negatif untuk mengamati pembalikan tanda pertidaksamaan.'
      : model.k === 0
        ? 'Saat jarak k = 0, perhatikan perbedaan hasil antara < (kosong), ≤ (satu titik), > (kecuali satu titik), dan ≥ (semua x).'
        : 'Tanda < / ≤ membentuk satu interval di antara dua batas, sedangkan > / ≥ membentuk dua arah ke luar.';

  return (
    <section
      aria-label="Garis bilangan pertidaksamaan dan nilai mutlak"
      className="space-y-3 rounded-[16px] border border-[var(--line)] bg-[var(--forest-soft)] p-3.5 sm:p-5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <MoveHorizontal
            size={20}
            strokeWidth={1.75}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-[var(--forest)]"
          />
          <div>
            <h3 className="font-display text-base font-bold text-[var(--ink)] sm:text-lg">
              Garis bilangan pertidaksamaan &amp; nilai mutlak
            </h3>
            <p className="text-xs text-[var(--ink-muted)] sm:text-sm">
              Amati titik batas penuh/kosong, pembalikan tanda saat a &lt; 0, dan uji nilai x.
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

      {/* Panel kontrol terpadu & rapi untuk HP, tablet, desktop */}
      <div className="space-y-2.5 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end sm:justify-between">
          <WidgetSegmentedControl
            label="Bentuk pertidaksamaan"
            ariaLabel="Pilih bentuk pertidaksamaan"
            value={model.mode}
            options={[
              { key: 'ptlsv', label: 'PtLSV (ax + b)' },
              { key: 'abs', label: 'Nilai Mutlak |x - p|' },
            ]}
            onChange={setMode}
          />

          <WidgetSegmentedControl
            label="Tanda pembanding"
            ariaLabel="Pilih tanda pertidaksamaan"
            value={model.op}
            tone="berry"
            options={(['lt', 'lte', 'gt', 'gte'] as const).map((opKey) => ({
              key: opKey,
              label: opToSymbol(opKey),
              ariaLabel: `Tanda ${opToSymbol(opKey)}`,
            }))}
            onChange={setOp}
          />
        </div>

        <div className="space-y-1">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">Contoh cepat</p>
          <div
            className="flex flex-wrap gap-1"
            role="group"
            aria-label="Contoh cepat pertidaksamaan"
          >
            {presets.map((preset) => (
              <WidgetChipButton key={preset.id} active={preset.active} onClick={preset.apply}>
                {preset.label}
              </WidgetChipButton>
            ))}
          </div>
        </div>
      </div>

      {/* Garis Bilangan SVG (seret pin uji & titik batas langsung) */}
      <div className="rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-2.5 sm:p-3">
        <WidgetDirectHint
          text={
            model.mode === 'abs'
              ? 'Seret pin uji, titik pusat (kuning), atau titik batas jarak k di garis bilangan.'
              : 'Seret pin uji atau titik batas di sepanjang garis bilangan.'
          }
        />
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
          role="img"
          aria-label={`Garis bilangan dari minus 10 sampai 10 dengan titik uji x sama dengan ${formatIndoNumber(model.testX, 1)} yang ${model.satisfiesTest ? 'memenuhi' : 'tidak memenuhi'} himpunan penyelesaian`}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className="h-auto w-full max-w-full select-none"
        >
          {/* Sumbu dasar */}
          <line
            x1={PAD_X - 8}
            y1={AXIS_Y}
            x2={VIEWBOX_WIDTH - PAD_X + 8}
            y2={AXIS_Y}
            stroke="var(--line-strong)"
            strokeWidth={2}
          />
          <polygon
            points={`${PAD_X - 12},${AXIS_Y} ${PAD_X - 4},${AXIS_Y - 4} ${PAD_X - 4},${AXIS_Y + 4}`}
            fill="var(--line-strong)"
          />
          <polygon
            points={`${VIEWBOX_WIDTH - PAD_X + 12},${AXIS_Y} ${VIEWBOX_WIDTH - PAD_X + 4},${AXIS_Y - 4} ${VIEWBOX_WIDTH - PAD_X + 4},${AXIS_Y + 4}`}
            fill="var(--line-strong)"
          />

          {/* Tick -10..10 */}
          {ticks.map((tick) => {
            const tx = toSvgX(tick);
            const isZero = tick === 0;
            return (
              <g key={`t-${tick}`}>
                <line
                  x1={tx}
                  y1={AXIS_Y - (isZero ? 7 : 5)}
                  x2={tx}
                  y2={AXIS_Y + (isZero ? 7 : 5)}
                  stroke="var(--line-strong)"
                  strokeWidth={isZero ? 1.8 : 1.2}
                />
                <text
                  x={tx}
                  y={AXIS_Y + 22}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight={isZero ? '700' : '500'}
                  fill="var(--ink-muted)"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Arsiran interval himpunan penyelesaian */}
          {model.intervals.map((interval, idx) => {
            const xStart = interval.from === null ? PAD_X - 8 : toSvgX(interval.from);
            const xEnd = interval.to === null ? VIEWBOX_WIDTH - PAD_X + 8 : toSvgX(interval.to);
            if (xEnd < xStart) return null;
            return (
              <g key={`int-${idx}`}>
                <line
                  x1={xStart}
                  y1={AXIS_Y}
                  x2={xEnd}
                  y2={AXIS_Y}
                  stroke="var(--forest)"
                  strokeWidth={6}
                  strokeLinecap="round"
                />
                {interval.from === null && (
                  <polygon
                    points={`${PAD_X - 13},${AXIS_Y} ${PAD_X - 3},${AXIS_Y - 5} ${PAD_X - 3},${AXIS_Y + 5}`}
                    fill="var(--forest)"
                  />
                )}
                {interval.to === null && (
                  <polygon
                    points={`${VIEWBOX_WIDTH - PAD_X + 13},${AXIS_Y} ${VIEWBOX_WIDTH - PAD_X + 3},${AXIS_Y - 5} ${VIEWBOX_WIDTH - PAD_X + 3},${AXIS_Y + 5}`}
                    fill="var(--forest)"
                  />
                )}
              </g>
            );
          })}

          {/* Pin titik uji x_uji (dapat diseret horizontal) */}
          <g
            onPointerDown={(e) => startDrag('test', e)}
            style={{ touchAction: 'none' }}
            className={dragTarget === 'test' ? 'cursor-ew-resize' : 'cursor-grab'}
          >
            <rect x={testSvgX - 18} y={6} width={36} height={AXIS_Y - 12} fill="transparent" />
            <line
              x1={testSvgX}
              y1={32}
              x2={testSvgX}
              y2={AXIS_Y - 8}
              stroke={model.satisfiesTest ? 'var(--ok)' : 'var(--berry)'}
              strokeWidth={1.8}
              strokeDasharray="3 2"
            />
            <polygon
              points={`${testSvgX - 6.5},24 ${testSvgX + 6.5},24 ${testSvgX},35`}
              fill={model.satisfiesTest ? 'var(--ok)' : 'var(--berry)'}
            />
            <text
              x={testSvgX}
              y={17}
              textAnchor={
                testSvgX < 64 ? 'start' : testSvgX > VIEWBOX_WIDTH - 64 ? 'end' : 'middle'
              }
              fontSize="10.5"
              fontWeight="700"
              fill={model.satisfiesTest ? 'var(--ok)' : 'var(--berry)'}
              stroke="var(--surface)"
              strokeWidth={3}
              paintOrder="stroke"
            >
              uji: {formatIndoNumber(model.testX, 1)}
            </text>
          </g>

          {/* Pegangan pusat p khusus mode Nilai Mutlak */}
          {model.mode === 'abs' && (
            <g
              onPointerDown={(e) => startDrag('abs-center', e)}
              style={{ touchAction: 'none' }}
              className={dragTarget === 'abs-center' ? 'cursor-ew-resize' : 'cursor-grab'}
            >
              <circle cx={toSvgX(model.p)} cy={AXIS_Y} r={16} fill="transparent" />
              <polygon
                points={`${toSvgX(model.p)},${AXIS_Y + 6} ${toSvgX(model.p) + 5},${AXIS_Y + 12} ${toSvgX(model.p)},${AXIS_Y + 18} ${toSvgX(model.p) - 5},${AXIS_Y + 12}`}
                fill="var(--gold)"
                stroke="var(--ink)"
                strokeWidth={1.4}
              />
            </g>
          )}

          {/* Titik batas penuh (<=, >=) atau berongga (<, >) dengan offset & seret langsung */}
          {model.boundaries.map((bPt, idx) => {
            const bx = toSvgX(bPt.value);
            const nearTest = Math.abs(bx - testSvgX) < 16;
            const shiftRight = bx < VIEWBOX_WIDTH - 56;
            const labelX = nearTest ? (shiftRight ? bx + 13 : bx - 13) : bx;
            const anchor = nearTest ? (shiftRight ? 'start' : 'end') : 'middle';
            const boundaryTarget = model.mode === 'ptlsv' ? 'ptlsv-boundary' : 'abs-radius';
            return (
              <g
                key={`b-${idx}`}
                onPointerDown={(e) => startDrag(boundaryTarget, e)}
                style={{ touchAction: 'none' }}
                className={dragTarget === boundaryTarget ? 'cursor-ew-resize' : 'cursor-grab'}
              >
                <circle cx={bx} cy={AXIS_Y} r={16} fill="transparent" />
                <circle
                  cx={bx}
                  cy={AXIS_Y}
                  r={6.5}
                  fill={bPt.inclusive ? 'var(--forest)' : 'var(--surface)'}
                  stroke="var(--forest)"
                  strokeWidth={2.5}
                />
                <text
                  x={labelX}
                  y={AXIS_Y - 14}
                  textAnchor={anchor}
                  fontSize="10.5"
                  fontWeight="700"
                  fill="var(--forest)"
                  stroke="var(--surface)"
                  strokeWidth={3}
                  paintOrder="stroke"
                >
                  {bPt.label}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Legenda non-warna */}
        <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-medium text-[var(--ink-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-3 w-3 rounded-full bg-[var(--forest)]"
              aria-hidden="true"
            />
            <span>Titik penuh (≤ / ≥, batas ikut)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-3 w-3 rounded-full border-2 border-[var(--forest)] bg-[var(--surface)]"
              aria-hidden="true"
            />
            <span>Titik kosong (&lt; / &gt;, batas tidak ikut)</span>
          </span>
        </div>
      </div>

      {/* Kontrol parameter presisi (Opsi A: ringkas terlipat) */}
      <WidgetPrecisionPanel
        id={`${uid}-precision`}
        summaryText={
          model.mode === 'ptlsv'
            ? `a=${model.a}, b=${model.b}, c=${model.c} · uji=${formatIndoNumber(model.testX, 1)}`
            : `p=${model.p}, k=${model.k} · uji=${formatIndoNumber(model.testX, 1)}`
        }
      >
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {model.mode === 'ptlsv' ? (
            <>
              <StepperSliderControl
                id={`${uid}-a`}
                label="Koefisien a (a ≠ 0)"
                value={model.a}
                min={-4}
                max={4}
                step={1}
                valueDisplay={formatIndoNumber(model.a, 0)}
                onChange={(next) => setA((prev) => normalizeNonZeroA(next, prev))}
              />
              <StepperSliderControl
                id={`${uid}-b`}
                label="Konstanta b"
                value={model.b}
                min={-8}
                max={8}
                step={1}
                valueDisplay={formatIndoNumber(model.b, 0)}
                onChange={setB}
              />
              <StepperSliderControl
                id={`${uid}-c`}
                label="Ruas kanan c"
                value={model.c}
                min={-10}
                max={10}
                step={1}
                valueDisplay={formatIndoNumber(model.c, 0)}
                onChange={setC}
              />
            </>
          ) : (
            <>
              <StepperSliderControl
                id={`${uid}-p`}
                label="Pusat p"
                value={model.p}
                min={-5}
                max={5}
                step={1}
                valueDisplay={formatIndoNumber(model.p, 0)}
                onChange={setP}
              />
              <StepperSliderControl
                id={`${uid}-k`}
                label="Jarak k"
                value={model.k}
                min={0}
                max={6}
                step={1}
                valueDisplay={formatIndoNumber(model.k, 0)}
                onChange={setK}
              />
            </>
          )}

          <StepperSliderControl
            id={`${uid}-test-x`}
            label="Titik uji x"
            value={model.testX}
            min={-10}
            max={10}
            step={0.5}
            valueDisplay={formatIndoNumber(model.testX, 1)}
            onChange={setTestX}
          />
        </div>
      </WidgetPrecisionPanel>

      {/* Tip kontekstual */}
      <WidgetLiveTip text={liveTip} />

      {/* Ringkasan live */}
      <div
        aria-live="polite"
        className="space-y-2.5 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3.5"
      >
        {model.flipped && (
          <div className="flex items-start gap-2 rounded-[10px] border border-[var(--line-strong)] bg-[var(--mustard-soft)] px-3 py-2 text-xs font-semibold text-[var(--ink)]">
            <AlertTriangle
              size={15}
              strokeWidth={1.75}
              aria-hidden="true"
              className="mt-0.5 shrink-0"
            />
            <span>Dibagi bilangan negatif (a = {model.a}), tanda pertidaksamaan berbalik.</span>
          </div>
        )}

        <div className="space-y-1.5 text-sm text-[var(--ink)]">
          <div className="overflow-x-auto overflow-y-hidden py-0.5">
            <MathFormula
              latex={`${model.initialLatex} \\;\\Longrightarrow\\; ${model.stepLatex}`}
            />
          </div>
          <div className="overflow-x-auto overflow-y-hidden py-0.5">
            <MathFormula latex={model.solutionSetLatex} />
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-[var(--line)] pt-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="overflow-x-auto overflow-y-hidden text-sm text-[var(--ink)]">
            <MathFormula latex={model.testEvalLatex} />
          </div>

          <span
            className={[
              'inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border px-3 py-1 text-xs font-bold sm:self-center',
              model.satisfiesTest
                ? 'border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ok)]'
                : 'border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)]',
            ].join(' ')}
          >
            {model.satisfiesTest ? (
              <CheckCircle2 size={14} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <XCircle size={14} strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>{model.satisfiesTest ? 'Memenuhi HP' : 'Tidak memenuhi HP'}</span>
          </span>
        </div>
      </div>
    </section>
  );
}
