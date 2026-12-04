'use client';

import { useId, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Equal,
  GitCommitHorizontal,
  Grid2x2,
  Infinity as InfinityIcon,
  XCircle,
} from 'lucide-react';
import { MathFormula } from '@/components/math/math-formula';
import { formatIndoNumber, parseNumericParam, snapStepNumber } from './math-utils';
import {
  computeLinearSystemRegionModel,
  opToSymbol,
  parseStringParam,
  type InequalityOp,
  type LinearSystemMode,
  type Point2D,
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

const SIZE = 280;
const MIN_COORD = -6;
const MAX_COORD = 6;
const PAD = 24;

const GUIDE_STEPS = [
  'Pilih mode SPLDV (mencari titik potong dua garis) atau PtLDV (daerah himpunan penyelesaian/DHP).',
  'Seret langsung titik potong sumbu-y (c₁, c₂) pada grafik atau seret titik uji U(x, y) di mode PtLDV.',
  'Buka "Atur nilai presisi" untuk mengubah gradien m₁, m₂ dan angka koordinat secara eksak.',
] as const;

function toSvgX(x: number): number {
  const ratio = (x - MIN_COORD) / (MAX_COORD - MIN_COORD);
  return Number((PAD + ratio * (SIZE - PAD * 2)).toFixed(1));
}

function toSvgY(y: number): number {
  const ratio = (y - MIN_COORD) / (MAX_COORD - MIN_COORD);
  return Number((SIZE - PAD - ratio * (SIZE - PAD * 2)).toFixed(1));
}

function svgToCoordX(sx: number): number {
  const ratio = (sx - PAD) / (SIZE - PAD * 2);
  return MIN_COORD + ratio * (MAX_COORD - MIN_COORD);
}

function svgToCoordY(sy: number): number {
  const ratio = (SIZE - PAD - sy) / (SIZE - PAD * 2);
  return MIN_COORD + ratio * (MAX_COORD - MIN_COORD);
}

function toPolygonPoints(poly: Point2D[]): string {
  return poly.map((pt) => `${toSvgX(pt.x)},${toSvgY(pt.y)}`).join(' ');
}

export interface LinearSystemRegionExplorerProps {
  params?: Record<string, string | number | boolean>;
}

/**
 * Widget interaktif SPLDV (2 garis) dan PtLDV (Daerah Himpunan Penyelesaian) (Unit X-05).
 */
export function LinearSystemRegionExplorer({ params }: LinearSystemRegionExplorerProps) {
  const uid = useId();
  const initialMode = parseStringParam<LinearSystemMode>(
    params,
    'initialMode',
    ['spldv', 'ptldv'],
    'spldv',
  );
  const initialM1 = snapStepNumber(parseNumericParam(params, 'initialM1', 1), -3, 3, 0.5);
  const initialC1 = snapStepNumber(parseNumericParam(params, 'initialC1', 1), -5, 5, 1);
  const initialM2 = snapStepNumber(parseNumericParam(params, 'initialM2', -1), -3, 3, 0.5);
  const initialC2 = snapStepNumber(parseNumericParam(params, 'initialC2', 3), -5, 5, 1);

  const [mode, setMode] = useState<LinearSystemMode>(initialMode);
  const [m1, setM1] = useState<number>(initialM1);
  const [c1, setC1] = useState<number>(initialC1);
  const [op1, setOp1] = useState<InequalityOp>('lte');
  const [m2, setM2] = useState<number>(initialM2);
  const [c2, setC2] = useState<number>(initialC2);
  const [op2, setOp2] = useState<InequalityOp>('gte');
  const [firstQuadrantOnly, setFirstQuadrantOnly] = useState<boolean>(false);
  const [testX, setTestX] = useState<number>(2);
  const [testY, setTestY] = useState<number>(2);
  const [guideOpen, setGuideOpen] = useState<boolean>(false);
  const [dragTarget, setDragTarget] = useState<'test' | 'c1' | 'c2' | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  function startDrag(target: 'test' | 'c1' | 'c2', e: React.PointerEvent<SVGGElement>) {
    e.stopPropagation();
    setDragTarget(target);
    svgRef.current?.setPointerCapture(e.pointerId);
  }

  function handleSvgPointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!dragTarget || !svgRef.current) return;
    const pt = svgClientToViewBox(svgRef.current, e.clientX, e.clientY, SIZE, SIZE);
    const cx = svgToCoordX(pt.x);
    const cy = svgToCoordY(pt.y);

    if (dragTarget === 'test') {
      setTestX(snapStepNumber(cx, -5, 5, 0.5));
      setTestY(snapStepNumber(cy, -5, 5, 0.5));
    } else if (dragTarget === 'c1') {
      setC1(snapStepNumber(cy, -5, 5, 1));
    } else if (dragTarget === 'c2') {
      setC2(snapStepNumber(cy, -5, 5, 1));
    }
  }

  function endDrag() {
    setDragTarget(null);
  }

  const model = useMemo(
    () =>
      computeLinearSystemRegionModel({
        mode,
        m1,
        c1,
        op1,
        m2,
        c2,
        op2,
        firstQuadrantOnly,
        testX,
        testY,
      }),
    [mode, m1, c1, op1, m2, c2, op2, firstQuadrantOnly, testX, testY],
  );

  const presets = [
    {
      id: 'unique',
      label: 'Berpotongan unik',
      active:
        model.mode === 'spldv' &&
        model.m1 === 1 &&
        model.c1 === 1 &&
        model.m2 === -1 &&
        model.c2 === 3,
      apply: () => {
        setMode('spldv');
        setM1(1);
        setC1(1);
        setM2(-1);
        setC2(3);
      },
    },
    {
      id: 'parallel',
      label: 'Sejajar (tanpa solusi)',
      active:
        model.mode === 'spldv' &&
        model.m1 === 1 &&
        model.c1 === 2 &&
        model.m2 === 1 &&
        model.c2 === -2,
      apply: () => {
        setMode('spldv');
        setM1(1);
        setC1(2);
        setM2(1);
        setC2(-2);
      },
    },
    {
      id: 'coincident',
      label: 'Berimpit (tak hingga)',
      active:
        model.mode === 'spldv' &&
        model.m1 === 0.5 &&
        model.c1 === 1 &&
        model.m2 === 0.5 &&
        model.c2 === 1,
      apply: () => {
        setMode('spldv');
        setM1(0.5);
        setC1(1);
        setM2(0.5);
        setC2(1);
      },
    },
    {
      id: 'dhp',
      label: 'DHP 2 pertidaksamaan',
      active:
        model.mode === 'ptldv' &&
        model.m1 === -1 &&
        model.c1 === 4 &&
        model.m2 === 0.5 &&
        model.c2 === 0 &&
        model.firstQuadrantOnly,
      apply: () => {
        setMode('ptldv');
        setM1(-1);
        setC1(4);
        setOp1('lte');
        setM2(0.5);
        setC2(0);
        setOp2('gte');
        setFirstQuadrantOnly(true);
        setTestX(1);
        setTestY(2);
      },
    },
  ];

  const axisOriginX = toSvgX(0);
  const axisOriginY = toSvgY(0);
  const clipId = `${uid}-plot-clip`;
  const hatchId = `${uid}-dhp-hatch`;
  const guideId = `${uid}-guide`;

  const statusBadge = (() => {
    if (model.mode === 'spldv') {
      if (model.spldvStatus === 'unique' && model.intersection) {
        return {
          cls: 'border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ok)]',
          Icon: CheckCircle2,
          text: `1 Titik Potong (${formatIndoNumber(model.intersection.x, 2)}; ${formatIndoNumber(model.intersection.y, 2)})`,
        };
      }
      if (model.spldvStatus === 'parallel') {
        return {
          cls: 'border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)]',
          Icon: XCircle,
          text: 'Sejajar (Tidak Ada Solusi)',
        };
      }
      return {
        cls: 'border-[var(--line-strong)] bg-[var(--mustard-soft)] text-[var(--ink)]',
        Icon: InfinityIcon,
        text: 'Berimpit (Tak Hingga Solusi)',
      };
    }

    if (model.inDhp) {
      return {
        cls: 'border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ok)]',
        Icon: CheckCircle2,
        text: 'Titik Uji di Dalam DHP',
      };
    }
    return {
      cls: 'border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)]',
      Icon: XCircle,
      text: 'Titik Uji di Luar DHP',
    };
  })();
  const StatusIcon = statusBadge.Icon;

  const isLine1Dashed = model.mode === 'ptldv' && (model.op1 === 'lt' || model.op1 === 'gt');
  const isLine2Dashed = model.mode === 'ptldv' && (model.op2 === 'lt' || model.op2 === 'gt');

  const liveTip =
    model.mode === 'spldv'
      ? model.spldvStatus === 'parallel'
        ? 'Dua garis memiliki gradien sama (m₁ = m₂) tetapi intersep berbeda, sehingga tidak pernah berpotongan.'
        : model.spldvStatus === 'coincident'
          ? 'Gradien dan intersep kedua garis sama persis sehingga seluruh titik pada garis adalah solusi.'
          : 'Coba samakan gradien m₁ = m₂ untuk melihat kasus garis sejajar atau berimpit, atau pindah ke mode PtLDV.'
      : model.dhpArea === 0
        ? 'Kedua setengah bidang tidak beririsan (DHP kosong). Ubah tanda atau geser garis agar daerahnya bertemu.'
        : 'Garis putus-putus (< atau >) berarti titik tepat pada garis batas tidak ikut masuk ke DHP.';

  return (
    <section
      aria-label="Eksplorasi SPLDV dan daerah penyelesaian PtLDV"
      className="space-y-3 rounded-[16px] border border-[var(--line)] bg-[var(--forest-soft)] p-3.5 sm:p-5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <Grid2x2
            size={20}
            strokeWidth={1.75}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-[var(--forest)]"
          />
          <div>
            <h3 className="font-display text-base font-bold text-[var(--ink)] sm:text-lg">
              Eksplorasi SPLDV dan daerah penyelesaian PtLDV
            </h3>
            <p className="text-xs text-[var(--ink-muted)] sm:text-sm">
              Amati perpotongan dua garis (SPLDV) atau irisan daerah penyelesaian pertidaksamaan
              (PtLDV).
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

      {/* Panel kontrol terpadu */}
      <div className="space-y-2.5 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3">
        <WidgetSegmentedControl
          label="Mode eksplorasi"
          ariaLabel="Pilih mode sistem linear"
          value={model.mode}
          options={[
            { key: 'spldv', label: 'SPLDV (2 Garis)' },
            { key: 'ptldv', label: 'PtLDV (Arsiran DHP)' },
          ]}
          onChange={setMode}
        />

        <div className="space-y-1">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">Contoh cepat</p>
          <div
            className="flex flex-wrap gap-1"
            role="group"
            aria-label="Contoh cepat sistem linear"
          >
            {presets.map((preset) => (
              <WidgetChipButton key={preset.id} active={preset.active} onClick={preset.apply}>
                {preset.label}
              </WidgetChipButton>
            ))}
          </div>
        </div>
      </div>

      {/* Bidang Kartesius SVG (interaktif seret langsung) */}
      <div className="rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3">
        <WidgetDirectHint
          text={
            model.mode === 'ptldv'
              ? 'Seret titik uji U(x; y) atau titik potong sumbu-y (c₁, c₂) langsung pada grafik.'
              : 'Seret titik potong sumbu-y (c₁, c₂) pada sumbu tegak untuk menggeser posisi garis.'
          }
        />
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          role="img"
          aria-label={`Bidang Kartesius minus 6 sampai 6 menampilkan ${model.mode === 'spldv' ? 'dua garis linear' : 'daerah himpunan penyelesaian dua pertidaksamaan'} dengan status ${statusBadge.text}`}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className="mx-auto block h-auto w-full max-w-[310px] select-none"
        >
          <defs>
            <clipPath id={clipId}>
              <rect x={PAD} y={PAD} width={SIZE - PAD * 2} height={SIZE - PAD * 2} />
            </clipPath>
            <pattern
              id={hatchId}
              width="8"
              height="8"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="8"
                stroke="var(--forest)"
                strokeWidth="1.8"
                strokeOpacity="0.45"
              />
            </pattern>
          </defs>

          {/* Kisi */}
          {[-4, -2, 2, 4].map((g) => (
            <g key={`grid-${g}`}>
              <line
                x1={toSvgX(g)}
                y1={PAD}
                x2={toSvgX(g)}
                y2={SIZE - PAD}
                stroke="var(--line)"
                strokeWidth={1}
              />
              <line
                x1={PAD}
                y1={toSvgY(g)}
                x2={SIZE - PAD}
                y2={toSvgY(g)}
                stroke="var(--line)"
                strokeWidth={1}
              />
            </g>
          ))}

          {/* Arsiran PtLDV ter-clip */}
          {model.mode === 'ptldv' && (
            <g clipPath={`url(#${clipId})`}>
              {model.region1Poly.length >= 3 && (
                <polygon
                  points={toPolygonPoints(model.region1Poly)}
                  fill="var(--forest)"
                  fillOpacity="0.14"
                />
              )}
              {model.region2Poly.length >= 3 && (
                <polygon
                  points={toPolygonPoints(model.region2Poly)}
                  fill="var(--berry)"
                  fillOpacity="0.14"
                />
              )}
              {model.dhpPoly.length >= 3 && (
                <>
                  <polygon
                    points={toPolygonPoints(model.dhpPoly)}
                    fill="var(--forest)"
                    fillOpacity="0.22"
                  />
                  <polygon points={toPolygonPoints(model.dhpPoly)} fill={`url(#${hatchId})`} />
                </>
              )}
            </g>
          )}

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

          {/* Label angka & nama sumbu */}
          {[-4, -2, 2, 4].map((n) => (
            <g key={`lbl-${n}`}>
              <text
                x={toSvgX(n)}
                y={axisOriginY + 12}
                textAnchor="middle"
                fontSize="8.5"
                fill="var(--ink-muted)"
              >
                {n}
              </text>
              <text
                x={axisOriginX - 7}
                y={toSvgY(n) + 3}
                textAnchor="end"
                fontSize="8.5"
                fill="var(--ink-muted)"
              >
                {n}
              </text>
            </g>
          ))}
          <text
            x={SIZE - PAD + 6}
            y={axisOriginY + 3}
            textAnchor="start"
            fontSize="10"
            fontWeight="700"
            fill="var(--ink-muted)"
          >
            x
          </text>
          <text
            x={axisOriginX}
            y={PAD - 6}
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fill="var(--ink-muted)"
          >
            y
          </text>

          {/* Garis batas 1 & 2 */}
          {model.line1Segment && (
            <line
              x1={toSvgX(model.line1Segment[0].x)}
              y1={toSvgY(model.line1Segment[0].y)}
              x2={toSvgX(model.line1Segment[1].x)}
              y2={toSvgY(model.line1Segment[1].y)}
              stroke="var(--forest)"
              strokeWidth={2.5}
              strokeDasharray={isLine1Dashed ? '6 4' : undefined}
              clipPath={`url(#${clipId})`}
            />
          )}
          {model.line2Segment && (
            <line
              x1={toSvgX(model.line2Segment[0].x)}
              y1={toSvgY(model.line2Segment[0].y)}
              x2={toSvgX(model.line2Segment[1].x)}
              y2={toSvgY(model.line2Segment[1].y)}
              stroke="var(--berry)"
              strokeWidth={2.5}
              strokeDasharray={isLine2Dashed ? '6 4' : undefined}
              clipPath={`url(#${clipId})`}
            />
          )}

          {/* Label DHP di centroid (menghindari tumpang tindih dengan titik uji) */}
          {model.mode === 'ptldv' &&
            model.dhpCentroid &&
            model.dhpArea > 0.6 &&
            (() => {
              const rawCx = toSvgX(model.dhpCentroid.x);
              const rawCy = toSvgY(model.dhpCentroid.y);
              const ux = toSvgX(model.testX);
              const uy = toSvgY(model.testY);
              const tooClose = Math.hypot(rawCx - ux, rawCy - uy) < 36;
              const badgeY = tooClose
                ? uy <= rawCy
                  ? Math.min(SIZE - PAD - 14, rawCy + 22)
                  : Math.max(PAD + 14, rawCy - 22)
                : rawCy;
              const badgeX = Math.min(SIZE - PAD - 22, Math.max(PAD + 22, rawCx));
              return (
                <g>
                  <rect
                    x={badgeX - 18}
                    y={badgeY - 9}
                    width={36}
                    height={18}
                    rx={9}
                    fill="var(--surface)"
                    stroke="var(--forest)"
                    strokeWidth={1.2}
                  />
                  <text
                    x={badgeX}
                    y={badgeY + 3.5}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="800"
                    fill="var(--forest)"
                  >
                    DHP
                  </text>
                </g>
              );
            })()}

          {/* Titik potong SPLDV */}
          {model.mode === 'spldv' &&
            model.spldvStatus === 'unique' &&
            model.intersection &&
            Math.abs(model.intersection.x) <= MAX_COORD &&
            Math.abs(model.intersection.y) <= MAX_COORD && (
              <g>
                <circle
                  cx={toSvgX(model.intersection.x)}
                  cy={toSvgY(model.intersection.y)}
                  r={5.5}
                  fill="var(--gold)"
                  stroke="var(--ink)"
                  strokeWidth={2}
                />
                <text
                  x={
                    toSvgX(model.intersection.x) > SIZE - 95
                      ? toSvgX(model.intersection.x) - 10
                      : toSvgX(model.intersection.x) + 10
                  }
                  y={Math.max(PAD + 12, toSvgY(model.intersection.y) - 8)}
                  textAnchor={toSvgX(model.intersection.x) > SIZE - 95 ? 'end' : 'start'}
                  fontSize="10"
                  fontWeight="700"
                  fill="var(--ink)"
                  stroke="var(--surface)"
                  strokeWidth={3}
                  paintOrder="stroke"
                >
                  ({formatIndoNumber(model.intersection.x, 1)};{' '}
                  {formatIndoNumber(model.intersection.y, 1)})
                </text>
              </g>
            )}

          {/* Titik uji PtLDV (seret langsung) */}
          {model.mode === 'ptldv' && (
            <g
              onPointerDown={(e) => startDrag('test', e)}
              style={{ touchAction: 'none' }}
              className={dragTarget === 'test' ? 'cursor-grabbing' : 'cursor-grab'}
            >
              <circle cx={toSvgX(model.testX)} cy={toSvgY(model.testY)} r={18} fill="transparent" />
              <circle
                cx={toSvgX(model.testX)}
                cy={toSvgY(model.testY)}
                r={9}
                fill="none"
                stroke={model.inDhp ? 'var(--ok)' : 'var(--bad)'}
                strokeWidth={1.2}
                strokeOpacity="0.45"
              />
              <circle
                cx={toSvgX(model.testX)}
                cy={toSvgY(model.testY)}
                r={5.5}
                fill={model.inDhp ? 'var(--ok)' : 'var(--bad)'}
                stroke="var(--surface)"
                strokeWidth={2}
              />
              <text
                x={
                  toSvgX(model.testX) > SIZE - 90
                    ? toSvgX(model.testX) - 10
                    : toSvgX(model.testX) + 10
                }
                y={Math.max(PAD + 12, toSvgY(model.testY) - 8)}
                textAnchor={toSvgX(model.testX) > SIZE - 90 ? 'end' : 'start'}
                fontSize="10"
                fontWeight="700"
                fill={model.inDhp ? 'var(--ok)' : 'var(--bad)'}
                stroke="var(--surface)"
                strokeWidth={3}
                paintOrder="stroke"
              >
                U({formatIndoNumber(model.testX, 1)}; {formatIndoNumber(model.testY, 1)})
              </text>
            </g>
          )}

          {/* Pegangan seret intersep sumbu-y (c1 & c2) */}
          <g
            onPointerDown={(e) => startDrag('c1', e)}
            style={{ touchAction: 'none' }}
            className={dragTarget === 'c1' ? 'cursor-ns-resize' : 'cursor-grab'}
          >
            <circle cx={axisOriginX} cy={toSvgY(model.c1)} r={15} fill="transparent" />
            <circle
              cx={axisOriginX}
              cy={toSvgY(model.c1)}
              r={4.5}
              fill="var(--surface)"
              stroke="var(--forest)"
              strokeWidth={2.2}
            />
          </g>
          <g
            onPointerDown={(e) => startDrag('c2', e)}
            style={{ touchAction: 'none' }}
            className={dragTarget === 'c2' ? 'cursor-ns-resize' : 'cursor-grab'}
          >
            <circle
              cx={model.c1 === model.c2 ? axisOriginX + 10 : axisOriginX}
              cy={toSvgY(model.c2)}
              r={15}
              fill="transparent"
            />
            <circle
              cx={model.c1 === model.c2 ? axisOriginX + 10 : axisOriginX}
              cy={toSvgY(model.c2)}
              r={4.5}
              fill="var(--surface)"
              stroke="var(--berry)"
              strokeWidth={2.2}
            />
          </g>
        </svg>

        {/* Legenda */}
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-medium text-[var(--ink-muted)]">
          <span className="inline-flex items-center gap-1.5 text-[var(--ink)]">
            <span
              className="inline-block w-4 border-t-[3px] border-[var(--forest)]"
              aria-hidden="true"
            />
            <span>Garis 1</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--ink)]">
            <span
              className="inline-block w-4 border-t-[3px] border-[var(--berry)]"
              aria-hidden="true"
            />
            <span>Garis 2</span>
          </span>
          {model.mode === 'ptldv' && (
            <span className="inline-flex items-center gap-1.5">
              <GitCommitHorizontal size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Penuh (≤/≥) · Putus-putus (&lt;/&gt;)</span>
            </span>
          )}
        </div>
      </div>

      {/* Kontrol tanda & kuadran khusus PtLDV (tetap ringkas di atas) */}
      {model.mode === 'ptldv' && (
        <div className="space-y-2.5 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <WidgetSegmentedControl
              label="Tanda garis 1"
              ariaLabel="Tanda pertidaksamaan 1"
              value={model.op1}
              options={(['lt', 'lte', 'gt', 'gte'] as const).map((k) => ({
                key: k,
                label: opToSymbol(k),
                ariaLabel: `Tanda garis 1 ${opToSymbol(k)}`,
              }))}
              onChange={setOp1}
            />
            <WidgetSegmentedControl
              label="Tanda garis 2"
              ariaLabel="Tanda pertidaksamaan 2"
              value={model.op2}
              tone="berry"
              options={(['lt', 'lte', 'gt', 'gte'] as const).map((k) => ({
                key: k,
                label: opToSymbol(k),
                ariaLabel: `Tanda garis 2 ${opToSymbol(k)}`,
              }))}
              onChange={setOp2}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-2">
            <span className="text-xs font-semibold text-[var(--ink-muted)]">Pembatas kuadran</span>
            <WidgetChipButton
              active={model.firstQuadrantOnly}
              onClick={() => setFirstQuadrantOnly((prev) => !prev)}
            >
              <Equal size={13} strokeWidth={1.75} aria-hidden="true" />
              <span>Batasi x ≥ 0, y ≥ 0</span>
            </WidgetChipButton>
          </div>
        </div>
      )}

      {/* Kontrol angka presisi (Opsi A: ringkas terlipat) */}
      <WidgetPrecisionPanel
        id={`${uid}-precision`}
        summaryText={`m₁=${formatIndoNumber(model.m1, 1)}, c₁=${model.c1} · m₂=${formatIndoNumber(model.m2, 1)}, c₂=${model.c2}`}
      >
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-2 rounded-[10px] border border-[var(--line)] bg-[var(--paper)] p-2.5">
              <p className="text-xs font-bold text-[var(--forest)]">Garis 1 (y = m₁x + c₁)</p>
              <StepperSliderControl
                id={`${uid}-m1`}
                label="Gradien m₁"
                value={model.m1}
                min={-3}
                max={3}
                step={0.5}
                valueDisplay={formatIndoNumber(model.m1, 1)}
                onChange={setM1}
              />
              <StepperSliderControl
                id={`${uid}-c1`}
                label="Intersep c₁"
                value={model.c1}
                min={-5}
                max={5}
                step={1}
                valueDisplay={formatIndoNumber(model.c1, 0)}
                onChange={setC1}
              />
            </div>

            <div className="space-y-2 rounded-[10px] border border-[var(--line)] bg-[var(--paper)] p-2.5">
              <p className="text-xs font-bold text-[var(--berry)]">Garis 2 (y = m₂x + c₂)</p>
              <StepperSliderControl
                id={`${uid}-m2`}
                label="Gradien m₂"
                value={model.m2}
                min={-3}
                max={3}
                step={0.5}
                valueDisplay={formatIndoNumber(model.m2, 1)}
                onChange={setM2}
              />
              <StepperSliderControl
                id={`${uid}-c2`}
                label="Intersep c₂"
                value={model.c2}
                min={-5}
                max={5}
                step={1}
                valueDisplay={formatIndoNumber(model.c2, 0)}
                onChange={setC2}
              />
            </div>
          </div>

          {model.mode === 'ptldv' && (
            <div className="grid grid-cols-1 gap-2.5 border-t border-[var(--line)] pt-2.5 sm:grid-cols-2">
              <StepperSliderControl
                id={`${uid}-tx`}
                label="Titik uji x"
                value={model.testX}
                min={-5}
                max={5}
                step={0.5}
                valueDisplay={formatIndoNumber(model.testX, 1)}
                onChange={setTestX}
              />
              <StepperSliderControl
                id={`${uid}-ty`}
                label="Titik uji y"
                value={model.testY}
                min={-5}
                max={5}
                step={0.5}
                valueDisplay={formatIndoNumber(model.testY, 1)}
                onChange={setTestY}
              />
            </div>
          )}
        </div>
      </WidgetPrecisionPanel>

      {/* Tip kontekstual */}
      <WidgetLiveTip text={liveTip} />

      {/* Ringkasan live */}
      <div
        aria-live="polite"
        className="space-y-2.5 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3.5"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 overflow-x-auto overflow-y-hidden py-1 text-sm text-[var(--ink)]">
            <MathFormula latex={model.systemLatex} />
          </div>
          <span
            className={`inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border px-3 py-1 text-xs font-bold sm:self-center ${statusBadge.cls}`}
          >
            <StatusIcon size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>{statusBadge.text}</span>
          </span>
        </div>

        <div className="overflow-x-auto overflow-y-hidden border-t border-[var(--line)] pt-2 text-sm text-[var(--ink)]">
          <MathFormula latex={model.solutionLatex} />
        </div>

        {model.mode === 'ptldv' && (
          <div className="grid grid-cols-1 gap-2 border-t border-[var(--line)] pt-2 text-xs sm:grid-cols-2">
            <div className="flex items-center justify-between gap-2 rounded-[8px] bg-[var(--paper)] px-2.5 py-1.5">
              <span className="font-semibold text-[var(--forest)]">Pertidaksamaan 1:</span>
              <span className="inline-flex items-center gap-1 font-semibold text-[var(--ink)]">
                <MathFormula latex={model.testEval1Latex} />
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-[8px] bg-[var(--paper)] px-2.5 py-1.5">
              <span className="font-semibold text-[var(--berry)]">Pertidaksamaan 2:</span>
              <span className="inline-flex items-center gap-1 font-semibold text-[var(--ink)]">
                <MathFormula latex={model.testEval2Latex} />
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
