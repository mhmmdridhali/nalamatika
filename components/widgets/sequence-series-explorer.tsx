'use client';

import { useId, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Minus,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { MathFormula } from '@/components/math/math-formula';
import { formatIndoNumber, parseNumericParam, snapStepNumber } from './math-utils';
import {
  computeSequenceSeriesModel,
  parseStringParam,
  type SequenceMode,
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
const VIEWBOX_HEIGHT = 220;
const PAD_LEFT = 42;
const PAD_RIGHT = 16;
const PAD_TOP = 24;
const PAD_BOTTOM = 34;

const GUIDE_STEPS = [
  'Pilih jenis barisan (Aritmetika atau Geometri) atau ketuk Contoh cepat.',
  'Seret langsung lingkaran pegangan di ujung batang U₁ (mengubah a) atau Uₙ (mengubah b/r), dan ketuk batang mana saja untuk memilih banyak suku n.',
  'Buka "Atur nilai presisi" kapan saja jika ingin menyetel angka dengan slider/tombol langkah.',
] as const;

export interface SequenceSeriesExplorerProps {
  params?: Record<string, string | number | boolean>;
}

/**
 * Widget interaktif eksplorasi barisan dan deret aritmetika vs geometri (Unit X-03).
 */
export function SequenceSeriesExplorer({ params }: SequenceSeriesExplorerProps) {
  const uid = useId();
  const initialMode = parseStringParam<SequenceMode>(
    params,
    'initialMode',
    ['arithmetic', 'geometric'],
    'arithmetic',
  );
  const initialA = snapStepNumber(parseNumericParam(params, 'initialA', 2), -6, 8, 1);
  const initialDiff = snapStepNumber(parseNumericParam(params, 'initialDiff', 3), -4, 5, 1);
  const initialRatio = snapStepNumber(
    parseNumericParam(params, 'initialRatio', 0.5),
    -1.5,
    2,
    0.25,
  );
  const initialN = snapStepNumber(parseNumericParam(params, 'initialN', 5), 1, 8, 1);

  const [mode, setMode] = useState<SequenceMode>(initialMode);
  const [a, setA] = useState<number>(initialA);
  const [diff, setDiff] = useState<number>(initialDiff);
  const [ratio, setRatio] = useState<number>(initialRatio);
  const [n, setN] = useState<number>(initialN);
  const [guideOpen, setGuideOpen] = useState<boolean>(false);
  const [dragMode, setDragMode] = useState<'a' | 'step' | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragScaleRef = useRef<{ yMin: number; yMax: number }>({ yMin: 0, yMax: 16 });

  const model = useMemo(
    () => computeSequenceSeriesModel(mode, a, diff, ratio, n),
    [mode, a, diff, ratio, n],
  );

  // Skala Y otomatis agar batang kecil tetap terbaca dan batang ekstrem tidak bertabrakan
  const chart = useMemo(() => {
    const rawValues = model.terms.map((t) => t.value);
    if (model.isConvergent && model.sInfinity !== null && Number.isFinite(model.sInfinity)) {
      rawValues.push(0);
    }
    const maxPos = Math.max(2, ...rawValues.filter((v) => v > 0));
    const minNeg = Math.min(0, ...rawValues.filter((v) => v < 0));
    const yMin = minNeg < 0 ? minNeg * 1.2 : 0;
    const yMax = maxPos * 1.2;
    const span = Math.max(4, yMax - yMin);
    const plotHeight = VIEWBOX_HEIGHT - PAD_TOP - PAD_BOTTOM;
    const plotWidth = VIEWBOX_WIDTH - PAD_LEFT - PAD_RIGHT;

    const toY = (val: number) => {
      const clamped = Math.min(yMax, Math.max(yMin, val));
      const ratioY = (clamped - yMin) / span;
      return Number((PAD_TOP + plotHeight * (1 - ratioY)).toFixed(1));
    };

    const zeroY = toY(0);
    const totalSlots = model.terms.length + (model.n < 8 ? 1 : 0);
    const slotW = plotWidth / totalSlots;
    const barW = Math.min(34, Math.max(18, slotW * 0.62));

    const bars = model.terms.map((term, idx) => {
      const centerX = Number((PAD_LEFT + (idx + 0.5) * slotW).toFixed(1));
      const barY = toY(term.value);
      const top = Math.min(zeroY, barY);
      const height = Math.max(2, Math.abs(zeroY - barY));
      const isActive = term.index === model.n;
      const isNegative = term.value < 0;
      const labelY = isNegative
        ? Math.min(VIEWBOX_HEIGHT - PAD_BOTTOM + 12, barY + 12)
        : Math.max(PAD_TOP - 6, top - 6);

      return {
        index: term.index,
        value: term.value,
        x: Number((centerX - barW / 2).toFixed(1)),
        centerX,
        barW: Number(barW.toFixed(1)),
        barY,
        top: Number(top.toFixed(1)),
        height: Number(height.toFixed(1)),
        labelY: Number(labelY.toFixed(1)),
        isActive,
      };
    });

    const ghostSlot =
      model.n < 8
        ? {
            nextN: model.n + 1,
            centerX: Number((PAD_LEFT + (model.terms.length + 0.5) * slotW).toFixed(1)),
            x: Number((PAD_LEFT + (model.terms.length + 0.5) * slotW - barW / 2).toFixed(1)),
            barW: Number(barW.toFixed(1)),
            top: Math.max(PAD_TOP + 6, zeroY - 38),
            height: 36,
          }
        : null;

    const ticks = [yMax, (yMax + yMin) / 2, yMin].map((v) => ({
      value: Number(v.toFixed(1)),
      y: toY(v),
    }));

    return { yMin, yMax, zeroY, bars, ghostSlot, ticks };
  }, [model]);

  function beginDrag(kind: 'a' | 'step', e: React.PointerEvent<SVGGElement>) {
    e.stopPropagation();
    dragScaleRef.current = { yMin: chart.yMin, yMax: chart.yMax };
    setDragMode(kind);
    svgRef.current?.setPointerCapture(e.pointerId);
  }

  function handleSvgPointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!dragMode || !svgRef.current) return;
    const pt = svgClientToViewBox(
      svgRef.current,
      e.clientX,
      e.clientY,
      VIEWBOX_WIDTH,
      VIEWBOX_HEIGHT,
    );
    const { yMin, yMax } = dragScaleRef.current;
    const plotHeight = VIEWBOX_HEIGHT - PAD_TOP - PAD_BOTTOM;
    const ratioY = 1 - Math.min(1, Math.max(0, (pt.y - PAD_TOP) / plotHeight));
    const val = yMin + ratioY * Math.max(4, yMax - yMin);

    if (dragMode === 'a') {
      setA(snapStepNumber(val, -6, 8, 1));
      return;
    }

    if (mode === 'arithmetic') {
      const denom = Math.max(1, n - 1);
      setDiff(snapStepNumber((val - a) / denom, -4, 5, 1));
      return;
    }

    if (a === 0 || n <= 1) return;
    const exp = n - 1;
    const targetRatio = val / a;
    const mag = Math.pow(Math.abs(targetRatio), 1 / exp);
    const sign = exp % 2 === 1 ? (targetRatio < 0 ? -1 : 1) : ratio < 0 ? -1 : 1;
    setRatio(snapStepNumber(sign * mag, -1.5, 2, 0.25));
  }

  function endDrag() {
    setDragMode(null);
  }

  const presets = [
    {
      id: 'arith-up',
      label: 'Aritmetika naik',
      mode: 'arithmetic' as const,
      a: 2,
      diff: 3,
      ratio: 0.5,
      n: 5,
    },
    {
      id: 'arith-down',
      label: 'Aritmetika turun',
      mode: 'arithmetic' as const,
      a: 8,
      diff: -2,
      ratio: 0.5,
      n: 5,
    },
    {
      id: 'geom-conv',
      label: 'Geometri konvergen',
      mode: 'geometric' as const,
      a: 4,
      diff: 3,
      ratio: 0.5,
      n: 6,
    },
    {
      id: 'geom-div',
      label: 'Geometri divergen',
      mode: 'geometric' as const,
      a: 1,
      diff: 3,
      ratio: 2,
      n: 5,
    },
  ];

  const activePresetId = presets.find((p) => {
    if (p.mode !== model.mode || p.a !== model.a || p.n !== model.n) return false;
    return model.mode === 'arithmetic'
      ? p.diff === model.diff
      : Math.abs(p.ratio - model.ratio) < 1e-6;
  })?.id;

  const badgeMeta = (() => {
    switch (model.statusKind) {
      case 'arith-inc':
        return {
          cls: 'border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ok)]',
          Icon: TrendingUp,
        };
      case 'arith-dec':
        return {
          cls: 'border-[var(--berry)] bg-[var(--berry-soft)] text-[var(--berry)]',
          Icon: TrendingDown,
        };
      case 'arith-const':
        return {
          cls: 'border-[var(--line-strong)] bg-[var(--mustard-soft)] text-[var(--ink)]',
          Icon: Minus,
        };
      case 'geom-convergent':
        return {
          cls: 'border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ok)]',
          Icon: CheckCircle2,
        };
      case 'geom-divergent':
        return {
          cls: 'border-[var(--berry)] bg-[var(--berry-soft)] text-[var(--berry)]',
          Icon: ArrowUpRight,
        };
    }
  })();
  const StatusIcon = badgeMeta.Icon;

  const liveTip =
    model.mode === 'arithmetic'
      ? model.diff < 0
        ? 'Beda b bernilai negatif, sehingga suku barisan terus menurun dan bisa melewati nol.'
        : model.diff === 0
          ? 'Saat b = 0, setiap suku bernilai sama dan jumlah n suku menjadi n · a.'
          : 'Coba geser beda b ke angka negatif atau beralih ke mode Geometri untuk melihat pertumbuhan eksponensial.'
      : model.isConvergent
        ? 'Karena |r| < 1, suku mengecil mendekati 0 dan jumlah tak hingga S∞ memiliki nilai pasti.'
        : 'Karena |r| ≥ 1, suku tidak mengecil menuju 0 sehingga deret tak hingga bersifat divergen.';

  const guideId = `${uid}-guide`;

  return (
    <section
      aria-label="Eksplorasi barisan dan deret"
      className="space-y-3 rounded-[16px] border border-[var(--line)] bg-[var(--forest-soft)] p-3.5 sm:p-5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <BarChart3
            size={20}
            strokeWidth={1.75}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-[var(--forest)]"
          />
          <div>
            <h3 className="font-display text-base font-bold text-[var(--ink)] sm:text-lg">
              Eksplorasi barisan dan deret
            </h3>
            <p className="text-xs text-[var(--ink-muted)] sm:text-sm">
              Bandingkan pola penjumlahan (aritmetika) dan perkalian (geometri) untuk setiap suku.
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
          label="Jenis barisan"
          ariaLabel="Pilih jenis barisan"
          value={model.mode}
          options={[
            { key: 'arithmetic', label: 'Aritmetika (beda b)' },
            { key: 'geometric', label: 'Geometri (rasio r)' },
          ]}
          onChange={setMode}
        />

        <div className="space-y-1">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">Contoh cepat</p>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Contoh cepat barisan">
            {presets.map((preset) => (
              <WidgetChipButton
                key={preset.id}
                active={activePresetId === preset.id}
                tone="berry"
                onClick={() => {
                  setMode(preset.mode);
                  setA(preset.a);
                  setDiff(preset.diff);
                  setRatio(preset.ratio);
                  setN(preset.n);
                }}
              >
                {preset.label}
              </WidgetChipButton>
            ))}
          </div>
        </div>
      </div>

      {/* Grafik batang suku U1..Un (interaktif seret & ketuk) */}
      <div className="rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-2.5 sm:p-3">
        <WidgetDirectHint text="Seret titik di ujung U₁ (ubah a) atau Uₙ (ubah b/r), atau ketuk batang untuk pilih n." />
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
          role="img"
          aria-label={`Grafik batang ${model.mode === 'arithmetic' ? 'barisan aritmetika' : 'barisan geometri'} untuk ${model.n} suku dengan suku ke-${model.n} bernilai ${formatIndoNumber(model.un, 2)} dan jumlah ${formatIndoNumber(model.sn, 2)}`}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className="h-auto w-full max-w-full select-none"
        >
          {/* Kisi nilai Y */}
          {chart.ticks.map((tick, idx) => (
            <g key={`tick-${idx}`}>
              <line
                x1={PAD_LEFT}
                y1={tick.y}
                x2={VIEWBOX_WIDTH - PAD_RIGHT}
                y2={tick.y}
                stroke="var(--line)"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              <text
                x={PAD_LEFT - 6}
                y={tick.y + 3.5}
                textAnchor="end"
                fontSize="9.5"
                fill="var(--ink-muted)"
              >
                {formatIndoNumber(tick.value, 1)}
              </text>
            </g>
          ))}

          {/* Garis acuan y = 0 */}
          <line
            x1={PAD_LEFT}
            y1={chart.zeroY}
            x2={VIEWBOX_WIDTH - PAD_RIGHT}
            y2={chart.zeroY}
            stroke="var(--line-strong)"
            strokeWidth={1.5}
          />

          {/* Keterangan kecenderungan geometri */}
          {model.mode === 'geometric' && (
            <text
              x={VIEWBOX_WIDTH - PAD_RIGHT}
              y={14}
              textAnchor="end"
              fontSize="9.5"
              fontWeight="600"
              fill={model.isConvergent ? 'var(--ok)' : 'var(--berry)'}
            >
              {model.isConvergent
                ? 'Suku mengecil menuju 0 (konvergen)'
                : 'Suku tidak menuju 0 (divergen)'}
            </text>
          )}

          {/* Batang suku U1..Un */}
          {chart.bars.map((bar) => (
            <g key={`bar-${bar.index}`} onClick={() => setN(bar.index)} className="cursor-pointer">
              <rect
                x={bar.x}
                y={bar.top}
                width={bar.barW}
                height={bar.height}
                rx={4}
                fill={bar.isActive ? 'var(--berry)' : 'var(--forest)'}
              />
              <text
                x={bar.centerX}
                y={bar.labelY}
                textAnchor="middle"
                fontSize="9.5"
                fontWeight={bar.isActive ? '700' : '600'}
                fill={bar.isActive ? 'var(--berry)' : 'var(--ink)'}
              >
                {formatIndoNumber(bar.value, Math.abs(bar.value) < 1 ? 2 : 1)}
              </text>
              <text
                x={bar.centerX}
                y={VIEWBOX_HEIGHT - 10}
                textAnchor="middle"
                fontSize="10"
                fontWeight={bar.isActive ? '700' : '500'}
                fill={bar.isActive ? 'var(--berry)' : 'var(--ink-muted)'}
              >
                U{bar.index}
              </text>
            </g>
          ))}

          {/* Batang bayangan +U(n+1) untuk menambah suku langsung */}
          {chart.ghostSlot && (
            <g
              onClick={() => setN(chart.ghostSlot!.nextN)}
              className="cursor-pointer opacity-75 hover:opacity-100"
            >
              <rect
                x={chart.ghostSlot.x}
                y={chart.ghostSlot.top}
                width={chart.ghostSlot.barW}
                height={chart.ghostSlot.height}
                rx={4}
                fill="var(--paper)"
                stroke="var(--line-strong)"
                strokeWidth={1.3}
                strokeDasharray="3 2"
              />
              <text
                x={chart.ghostSlot.centerX}
                y={chart.ghostSlot.top + chart.ghostSlot.height / 2 + 4}
                textAnchor="middle"
                fontSize="12"
                fontWeight="700"
                fill="var(--forest)"
              >
                +
              </text>
              <text
                x={chart.ghostSlot.centerX}
                y={VIEWBOX_HEIGHT - 10}
                textAnchor="middle"
                fontSize="9.5"
                fontWeight="500"
                fill="var(--ink-muted)"
              >
                U{chart.ghostSlot.nextN}
              </text>
            </g>
          )}

          {/* Pegangan seret ujung U1 (mengubah a) */}
          {chart.bars[0] && (
            <g
              onPointerDown={(e) => beginDrag('a', e)}
              style={{ touchAction: 'none' }}
              className={dragMode === 'a' ? 'cursor-ns-resize' : 'cursor-grab'}
            >
              <circle
                cx={chart.bars[0].centerX}
                cy={chart.bars[0].barY}
                r={16}
                fill="transparent"
              />
              <circle
                cx={chart.bars[0].centerX}
                cy={chart.bars[0].barY}
                r={5}
                fill="var(--gold)"
                stroke="var(--ink)"
                strokeWidth={1.8}
              />
            </g>
          )}

          {/* Pegangan seret ujung Un (mengubah b atau r) */}
          {model.n >= 2 && chart.bars[chart.bars.length - 1] && (
            <g
              onPointerDown={(e) => beginDrag('step', e)}
              style={{ touchAction: 'none' }}
              className={dragMode === 'step' ? 'cursor-ns-resize' : 'cursor-grab'}
            >
              <circle
                cx={chart.bars[chart.bars.length - 1]!.centerX}
                cy={chart.bars[chart.bars.length - 1]!.barY}
                r={16}
                fill="transparent"
              />
              <circle
                cx={chart.bars[chart.bars.length - 1]!.centerX}
                cy={chart.bars[chart.bars.length - 1]!.barY}
                r={5.5}
                fill="var(--surface)"
                stroke="var(--berry)"
                strokeWidth={2.4}
              />
            </g>
          )}
        </svg>

        {/* Legenda non-warna + tombol cepat jumlah suku di grafik */}
        <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-medium text-[var(--ink-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full border border-[var(--ink)] bg-[var(--gold)]"
              aria-hidden="true"
            />
            <span>Seret U₁ (a)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--ink)]">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full border-2 border-[var(--berry)] bg-[var(--surface)]"
              aria-hidden="true"
            />
            <span>
              Seret Uₙ ({model.mode === 'arithmetic' ? 'b' : 'r'}, n = {model.n})
            </span>
          </span>
        </div>
      </div>

      {/* Kontrol nilai presisi (Opsi A: ringkas & terlipat secara bawaan) */}
      <WidgetPrecisionPanel
        id={`${uid}-precision`}
        summaryText={`a = ${formatIndoNumber(model.a, 0)} · ${model.mode === 'arithmetic' ? `b = ${formatIndoNumber(model.diff, 0)}` : `r = ${formatIndoNumber(model.ratio, 2)}`} · n = ${model.n}`}
      >
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <StepperSliderControl
            id={`${uid}-a`}
            label="Suku pertama a"
            value={model.a}
            min={-6}
            max={8}
            step={1}
            valueDisplay={formatIndoNumber(model.a, 0)}
            onChange={setA}
          />

          {model.mode === 'arithmetic' ? (
            <StepperSliderControl
              id={`${uid}-diff`}
              label="Beda b"
              value={model.diff}
              min={-4}
              max={5}
              step={1}
              valueDisplay={formatIndoNumber(model.diff, 0)}
              onChange={setDiff}
            />
          ) : (
            <StepperSliderControl
              id={`${uid}-ratio`}
              label="Rasio r"
              value={model.ratio}
              min={-1.5}
              max={2}
              step={0.25}
              valueDisplay={formatIndoNumber(model.ratio, 2)}
              onChange={setRatio}
            />
          )}

          <StepperSliderControl
            id={`${uid}-n`}
            label="Banyak suku n"
            value={model.n}
            min={1}
            max={8}
            step={1}
            valueDisplay={formatIndoNumber(model.n, 0)}
            onChange={setN}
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)]">
            <Activity size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Hasil perhitungan</span>
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${badgeMeta.cls}`}
          >
            <StatusIcon size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>{model.statusLabel}</span>
          </span>
        </div>

        <div className="space-y-1.5 text-sm text-[var(--ink)]">
          <div className="overflow-x-auto overflow-y-hidden py-0.5">
            <MathFormula latex={model.unLatex} />
          </div>
          <div className="overflow-x-auto overflow-y-hidden py-0.5">
            <MathFormula latex={model.snLatex} />
          </div>
          {model.mode === 'geometric' && model.sInfLatex && (
            <div className="overflow-x-auto overflow-y-hidden rounded-[8px] border border-[var(--line)] bg-[var(--paper)] px-2.5 py-1.5">
              <MathFormula latex={model.sInfLatex} />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
