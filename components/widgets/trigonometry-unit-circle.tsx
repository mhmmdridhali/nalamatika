'use client';

import { useId, useMemo, useRef, useState } from 'react';
import { AlertCircle, Compass } from 'lucide-react';
import { MathFormula } from '@/components/math/math-formula';
import { formatIndoNumber, parseNumericParam, snapStepNumber } from './math-utils';
import { computeUnitCircleModel } from './stage2-math-utils';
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
const CX = SIZE / 2;
const CY = SIZE / 2;
const RADIUS = 96;
const ARC_RADIUS = 26;

const QUICK_ANGLES = [0, 30, 45, 60, 90, 120, 135, 150, 180, 225, 270, 315, 360] as const;

const GUIDE_STEPS = [
  'Seret langsung titik merah P mengelilingi lingkaran satuan (otomatis menempel ke kelipatan 15°) atau ketuk Sudut istimewa.',
  'Amati garis mendatar hijau untuk nilai cos θ dan garis tegak merah untuk nilai sin θ pada lingkaran r = 1.',
  'Buka "Atur nilai presisi" jika ingin menggeser sudut θ dengan slider/stepper.',
] as const;

export interface TrigonometryUnitCircleProps {
  params?: Record<string, string | number | boolean>;
}

/**
 * Widget interaktif lingkaran satuan dan sudut istimewa (Unit X-08).
 */
export function TrigonometryUnitCircle({ params }: TrigonometryUnitCircleProps) {
  const uid = useId();
  const initialAngle = snapStepNumber(parseNumericParam(params, 'initialAngle', 30), 0, 360, 15);

  const [angleDeg, setAngleDeg] = useState<number>(initialAngle);
  const [guideOpen, setGuideOpen] = useState<boolean>(false);
  const [draggingPoint, setDraggingPoint] = useState<boolean>(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const model = useMemo(() => computeUnitCircleModel(angleDeg), [angleDeg]);

  function updateAngleFromPointer(clientX: number, clientY: number) {
    if (!svgRef.current) return;
    const pt = svgClientToViewBox(svgRef.current, clientX, clientY, SIZE, SIZE);
    const rawDeg = (Math.atan2(CY - pt.y, pt.x - CX) * 180) / Math.PI;
    const wrapped = rawDeg < 0 ? rawDeg + 360 : rawDeg;
    setAngleDeg(snapStepNumber(wrapped, 0, 360, 15));
  }

  function startPointDrag(e: React.PointerEvent<SVGElement>) {
    e.stopPropagation();
    setDraggingPoint(true);
    svgRef.current?.setPointerCapture(e.pointerId);
    updateAngleFromPointer(e.clientX, e.clientY);
  }

  function movePointDrag(e: React.PointerEvent<SVGSVGElement>) {
    if (!draggingPoint) return;
    updateAngleFromPointer(e.clientX, e.clientY);
  }

  function endPointDrag() {
    setDraggingPoint(false);
  }

  const rad = (model.angleDeg * Math.PI) / 180;
  const px = Number((CX + RADIUS * Math.cos(rad)).toFixed(1));
  const py = Number((CY - RADIUS * Math.sin(rad)).toFixed(1));

  // Busur sudut berlawanan jarum jam dari sumbu X positif
  const arcPath = useMemo(() => {
    if (model.angleDeg === 0) return '';
    if (model.angleDeg === 360) {
      return `M ${CX + ARC_RADIUS},${CY} A ${ARC_RADIUS} ${ARC_RADIUS} 0 1 0 ${CX + ARC_RADIUS - 0.1},${CY}`;
    }
    const endX = Number((CX + ARC_RADIUS * Math.cos(rad)).toFixed(1));
    const endY = Number((CY - ARC_RADIUS * Math.sin(rad)).toFixed(1));
    const largeArc = model.angleDeg > 180 ? 1 : 0;
    return `M ${CX + ARC_RADIUS},${CY} A ${ARC_RADIUS} ${ARC_RADIUS} 0 ${largeArc} 0 ${endX},${endY}`;
  }, [model.angleDeg, rad]);

  // Tanda siku-siku kecil di kaki proyeksi (px, CY)
  const showTriangle = Math.abs(px - CX) > 10 && Math.abs(py - CY) > 10;
  const rxDir = px > CX ? -7 : 7;
  const ryDir = py < CY ? -7 : 7;
  const guideId = `${uid}-guide`;

  const liveTip = model.isTanUndefined
    ? `Pada θ = ${model.angleDeg}°, nilai cos θ = 0 sehingga tan θ = sin θ / cos θ tidak terdefinisi.`
    : model.quadrant === 0
      ? 'Sudut ini berada tepat di sumbu koordinat; salah satu nilai sin atau cos bernilai 0.'
      : `Di ${model.quadrantLabel} (${model.signRuleLabel}), sudut berelasinya merujuk pada sudut lancip ${model.referenceAngleDeg}° di Kuadran I.`;

  return (
    <section
      aria-label="Lingkaran satuan dan sudut istimewa"
      className="space-y-3 rounded-[16px] border border-[var(--line)] bg-[var(--forest-soft)] p-3.5 sm:p-5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <Compass
            size={20}
            strokeWidth={1.75}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-[var(--forest)]"
          />
          <div>
            <h3 className="font-display text-base font-bold text-[var(--ink)] sm:text-lg">
              Lingkaran satuan dan sudut istimewa
            </h3>
            <p className="text-xs text-[var(--ink-muted)] sm:text-sm">
              Proyeksi mendatar menunjukkan cos θ dan proyeksi tegak menunjukkan sin θ pada r = 1.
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

      {/* Tombol preset sudut istimewa dalam panel rapi */}
      <div className="space-y-1 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3">
        <p className="text-[11px] font-semibold text-[var(--ink-muted)]">Sudut istimewa</p>
        <div className="flex flex-wrap gap-0.5" role="group" aria-label="Pilih sudut istimewa">
          {QUICK_ANGLES.map((deg) => (
            <WidgetChipButton
              key={deg}
              active={model.angleDeg === deg}
              className="tabular-nums"
              onClick={() => setAngleDeg(deg)}
            >
              {deg}°
            </WidgetChipButton>
          ))}
        </div>
      </div>

      {/* Visualisasi SVG lingkaran satuan (seret titik P atau lintasan lingkaran) */}
      <div className="rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3">
        <WidgetDirectHint text="Seret titik P mengelilingi lingkaran satuan (kelipatan 15°) atau pilih sudut istimewa." />
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          role="img"
          aria-label={`Lingkaran satuan sudut ${model.angleDeg} derajat pada ${model.quadrantLabel}, cosinus ${formatIndoNumber(model.cosVal, 3)}, sinus ${formatIndoNumber(model.sinVal, 3)}`}
          onPointerMove={movePointDrag}
          onPointerUp={endPointDrag}
          onPointerCancel={endPointDrag}
          className="mx-auto block h-auto w-full max-w-[296px] select-none"
        >
          {/* Label kuadran + aturan tanda Semua-Sin-Tan-Cos */}
          <text
            x={SIZE - 14}
            y={22}
            textAnchor="end"
            fontSize="9.5"
            fontWeight={model.quadrant === 1 ? '700' : '500'}
            fill={model.quadrant === 1 ? 'var(--forest)' : 'var(--ink-muted)'}
          >
            Kuadran I · Semua
          </text>
          <text
            x={14}
            y={22}
            textAnchor="start"
            fontSize="9.5"
            fontWeight={model.quadrant === 2 ? '700' : '500'}
            fill={model.quadrant === 2 ? 'var(--forest)' : 'var(--ink-muted)'}
          >
            Kuadran II · Sin
          </text>
          <text
            x={14}
            y={SIZE - 12}
            textAnchor="start"
            fontSize="9.5"
            fontWeight={model.quadrant === 3 ? '700' : '500'}
            fill={model.quadrant === 3 ? 'var(--forest)' : 'var(--ink-muted)'}
          >
            Kuadran III · Tan
          </text>
          <text
            x={SIZE - 14}
            y={SIZE - 12}
            textAnchor="end"
            fontSize="9.5"
            fontWeight={model.quadrant === 4 ? '700' : '500'}
            fill={model.quadrant === 4 ? 'var(--forest)' : 'var(--ink-muted)'}
          >
            Kuadran IV · Cos
          </text>

          {/* Sumbu X & Y */}
          <line
            x1={18}
            y1={CY}
            x2={SIZE - 18}
            y2={CY}
            stroke="var(--line-strong)"
            strokeWidth={1.3}
          />
          <line
            x1={CX}
            y1={18}
            x2={CX}
            y2={SIZE - 18}
            stroke="var(--line-strong)"
            strokeWidth={1.3}
          />

          {/* Lingkaran r = 1 (cincin lintasan interaktif untuk memutar sudut) */}
          <circle
            cx={CX}
            cy={CY}
            r={RADIUS}
            fill="none"
            stroke="var(--line-strong)"
            strokeWidth={1.6}
          />
          <circle
            cx={CX}
            cy={CY}
            r={RADIUS}
            fill="none"
            stroke="transparent"
            strokeWidth={22}
            onPointerDown={startPointDrag}
            style={{ touchAction: 'none' }}
            className={draggingPoint ? 'cursor-grabbing' : 'cursor-pointer'}
          />

          {/* Label batas 1 & -1 */}
          <text x={CX + RADIUS + 6} y={CY + 12} fontSize="9.5" fill="var(--ink-muted)">
            1
          </text>
          <text x={CX - RADIUS - 12} y={CY + 12} fontSize="9.5" fill="var(--ink-muted)">
            -1
          </text>
          <text x={CX + 6} y={CY - RADIUS - 6} fontSize="9.5" fill="var(--ink-muted)">
            1
          </text>
          <text x={CX + 6} y={CY + RADIUS + 12} fontSize="9.5" fill="var(--ink-muted)">
            -1
          </text>

          {/* Busur sudut theta */}
          {arcPath && (
            <path
              d={arcPath}
              fill="none"
              stroke="var(--gold)"
              strokeWidth={3}
              strokeLinecap="round"
            />
          )}

          {/* Proyeksi cos theta (alas mendatar) */}
          <line
            x1={CX}
            y1={CY}
            x2={px}
            y2={CY}
            stroke="var(--forest)"
            strokeWidth={3.5}
            strokeLinecap="round"
          />

          {/* Proyeksi sin theta (tinggi vertikal) */}
          <line
            x1={px}
            y1={CY}
            x2={px}
            y2={py}
            stroke="var(--berry)"
            strokeWidth={3.5}
            strokeLinecap="round"
          />

          {/* Simbol siku-siku */}
          {showTriangle && (
            <polyline
              points={`${px + rxDir},${CY} ${px + rxDir},${CY + ryDir} ${px},${CY + ryDir}`}
              fill="none"
              stroke="var(--ink-muted)"
              strokeWidth={1.2}
            />
          )}

          {/* Jari-jari r = 1 */}
          <line
            x1={CX}
            y1={CY}
            x2={px}
            y2={py}
            stroke="var(--ink)"
            strokeWidth={2.2}
            strokeLinecap="round"
          />

          {/* Titik pusat O & titik P (pegangan seret langsung) */}
          <circle cx={CX} cy={CY} r={3.5} fill="var(--ink)" />
          <g
            onPointerDown={startPointDrag}
            style={{ touchAction: 'none' }}
            className={draggingPoint ? 'cursor-grabbing' : 'cursor-grab'}
          >
            <circle cx={px} cy={py} r={22} fill="transparent" />
            <circle
              cx={px}
              cy={py}
              r={10.5}
              fill="none"
              stroke="var(--berry)"
              strokeWidth={1.3}
              strokeOpacity="0.45"
            />
            <circle
              cx={px}
              cy={py}
              r={6}
              fill="var(--berry)"
              stroke="var(--surface)"
              strokeWidth={2}
            />
          </g>

          {/* Label sudut dan titik P (diposisikan aman di dalam viewBox tanpa menabrak sumbu) */}
          {(() => {
            const onVerticalAxis = Math.abs(px - CX) < 6;
            const labelX = onVerticalAxis ? CX + 44 : Math.min(SIZE - 56, Math.max(56, px));
            const labelY = py <= CY ? Math.max(38, py - 12) : Math.min(SIZE - 30, py + 17);
            return (
              <text
                x={labelX}
                y={labelY}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="700"
                fill="var(--ink)"
                stroke="var(--surface)"
                strokeWidth={3}
                paintOrder="stroke"
              >
                P({formatIndoNumber(model.cosVal, 2)}; {formatIndoNumber(model.sinVal, 2)})
              </text>
            );
          })()}
        </svg>

        {/* Legenda */}
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-medium text-[var(--ink-muted)]">
          <span className="inline-flex items-center gap-1.5 text-[var(--ink)]">
            <span
              className="inline-block w-4 border-t-[3px] border-[var(--forest)]"
              aria-hidden="true"
            />
            <span>cos θ (mendatar)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--ink)]">
            <span
              className="inline-block w-4 border-t-[3px] border-[var(--berry)]"
              aria-hidden="true"
            />
            <span>sin θ (tegak)</span>
          </span>
        </div>
      </div>

      {/* Slider sudut presisi 0..360 (Opsi A: terlipat) */}
      <WidgetPrecisionPanel id={`${uid}-precision`} summaryText={`θ = ${model.angleDeg}°`}>
        <StepperSliderControl
          id={`${uid}-angle`}
          label="Sudut θ"
          value={model.angleDeg}
          min={0}
          max={360}
          step={15}
          valueDisplay={`${model.angleDeg}°`}
          onChange={setAngleDeg}
        />
      </WidgetPrecisionPanel>

      {/* Tip kontekstual */}
      <WidgetLiveTip text={liveTip} />

      {/* Ringkasan nilai eksak & sudut berelasi */}
      <div
        aria-live="polite"
        className="space-y-3 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="overflow-x-auto overflow-y-hidden text-sm font-semibold text-[var(--ink)]">
            <MathFormula latex={`${model.angleDeg}^\\circ = ${model.radianLatex}`} />
          </div>
          <span className="rounded-full border border-[var(--forest)] bg-[var(--forest-soft)] px-3 py-1 text-xs font-bold text-[var(--forest)]">
            {model.quadrantLabel} · {model.signRuleLabel}
          </span>
        </div>

        {/* 3 kartu sin, cos, tan */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-center">
            <p className="text-xs font-semibold text-[var(--berry)]">sin θ</p>
            <div className="overflow-x-auto overflow-y-hidden py-1 text-base text-[var(--ink)]">
              <MathFormula latex={model.sinLatex} />
            </div>
            <p className="tabular-nums text-xs text-[var(--ink-muted)]">
              ≈ {formatIndoNumber(model.sinVal, 3)}
            </p>
          </div>

          <div className="rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-center">
            <p className="text-xs font-semibold text-[var(--forest)]">cos θ</p>
            <div className="overflow-x-auto overflow-y-hidden py-1 text-base text-[var(--ink)]">
              <MathFormula latex={model.cosLatex} />
            </div>
            <p className="tabular-nums text-xs text-[var(--ink-muted)]">
              ≈ {formatIndoNumber(model.cosVal, 3)}
            </p>
          </div>

          <div className="rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-center">
            <p className="text-xs font-semibold text-[var(--ink)]">tan θ</p>
            {model.isTanUndefined || !model.tanLatex ? (
              <div className="flex min-h-[34px] items-center justify-center gap-1 py-1 text-xs font-bold text-[var(--bad)]">
                <AlertCircle size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>Tak terdefinisi</span>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto overflow-y-hidden py-1 text-base text-[var(--ink)]">
                  <MathFormula latex={model.tanLatex} />
                </div>
                <p className="tabular-nums text-xs text-[var(--ink-muted)]">
                  ≈ {formatIndoNumber(model.tanVal ?? 0, 3)}
                </p>
              </>
            )}
          </div>
        </div>

        {/* Sudut berelasi */}
        <div className="overflow-x-auto overflow-y-hidden rounded-[8px] border border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-sm text-[var(--ink)]">
          <MathFormula latex={model.relatedAngleLatex} />
        </div>
      </div>
    </section>
  );
}
