'use client';

import { useId, useMemo, useRef, useState } from 'react';
import { CheckCircle2, GitCompareArrows, XCircle } from 'lucide-react';
import { MathFormula } from '@/components/math/math-formula';
import { formatIndoNumber, parseNumericParam, snapStepNumber } from './math-utils';
import {
  analyzeMappingRelation,
  analyzeVerticalLineTest,
  MAPPING_PRESETS,
  type MappingPresetKey,
  type VerticalCurveKind,
} from './kelas-x-part2-math-utils';
import { parseStringParam } from './stage2-math-utils';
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

type FunctionExplorerMode = 'mapping' | 'vertical-test';

const ARROW_W = 340;
const ARROW_H = 204;

const GRAPH_SIZE = 272;
const GRAPH_MIN = -4;
const GRAPH_MAX = 4;
const GRAPH_PAD = 24;

function toGraphX(x: number): number {
  const ratio = (x - GRAPH_MIN) / (GRAPH_MAX - GRAPH_MIN);
  return Number((GRAPH_PAD + ratio * (GRAPH_SIZE - GRAPH_PAD * 2)).toFixed(1));
}

function toGraphY(y: number): number {
  const ratio = (y - GRAPH_MIN) / (GRAPH_MAX - GRAPH_MIN);
  return Number((GRAPH_SIZE - GRAPH_PAD - ratio * (GRAPH_SIZE - GRAPH_PAD * 2)).toFixed(1));
}

function svgGraphXToVal(sx: number): number {
  const ratio = (sx - GRAPH_PAD) / (GRAPH_SIZE - GRAPH_PAD * 2);
  return GRAPH_MIN + ratio * (GRAPH_MAX - GRAPH_MIN);
}

const GUIDE_STEPS = [
  'Pilih mode Diagram Panah (cek syarat fungsi, injektif, surjektif, bijektif) atau Uji Garis Vertikal pada grafik.',
  'Di Diagram Panah, seret dari titik Domain (A) ke Kodomain (B) (atau ketuk keduanya secara berurutan) untuk memasang/melepas panah, atau ketuk panah untuk menghapus.',
  'Di Uji Garis Vertikal, seret garis x = c langsung ke kiri/kanan pada grafik, atau buka "Atur nilai presisi".',
] as const;

export interface FunctionMappingExplorerProps {
  params?: Record<string, string | number | boolean>;
}

/**
 * Widget interaktif relasi, fungsi, sifat pemetaan, dan uji garis vertikal (Unit X-06).
 */
export function FunctionMappingExplorer({ params }: FunctionMappingExplorerProps) {
  const uid = useId();
  const initialMode = parseStringParam<FunctionExplorerMode>(
    params,
    'initialMode',
    ['mapping', 'vertical-test'],
    'mapping',
  );
  const initialPreset = parseStringParam<MappingPresetKey>(
    params,
    'initialPreset',
    ['bijective', 'injective-only', 'surjective-only', 'not-fn-branching', 'not-fn-unmapped'],
    'bijective',
  );
  const initialCurve = parseStringParam<VerticalCurveKind>(
    params,
    'initialCurve',
    ['linear', 'parabola', 'circle'],
    'parabola',
  );
  const initialX = snapStepNumber(parseNumericParam(params, 'initialX', 1), -3.5, 3.5, 0.5);

  const presetObj = MAPPING_PRESETS.find((p) => p.key === initialPreset) ?? MAPPING_PRESETS[0]!;

  const [mode, setMode] = useState<FunctionExplorerMode>(initialMode);
  const [activePresetKey, setActivePresetKey] = useState<MappingPresetKey | 'custom'>(
    presetObj.key,
  );
  const [domain, setDomain] = useState<readonly string[]>(presetObj.domain);
  const [codomain, setCodomain] = useState<readonly string[]>(presetObj.codomain);
  const [pairs, setPairs] = useState<Array<readonly [string, string]>>([...presetObj.pairs]);

  const [curve, setCurve] = useState<VerticalCurveKind>(initialCurve);
  const [xTest, setXTest] = useState<number>(initialX);
  const [guideOpen, setGuideOpen] = useState<boolean>(false);

  // Interaksi seret/ketuk langsung pada SVG
  const arrowSvgRef = useRef<SVGSVGElement | null>(null);
  const graphSvgRef = useRef<SVGSVGElement | null>(null);
  const [selectedDomain, setSelectedDomain] = useState<string | null>(null);
  const [dragArrow, setDragArrow] = useState<{
    from: string;
    startX: number;
    startY: number;
    x: number;
    y: number;
  } | null>(null);
  const [draggingLine, setDraggingLine] = useState<boolean>(false);

  const mapping = useMemo(
    () => analyzeMappingRelation(domain, codomain, pairs),
    [domain, codomain, pairs],
  );
  const vertical = useMemo(() => analyzeVerticalLineTest(curve, xTest), [curve, xTest]);

  function applyPreset(preset: (typeof MAPPING_PRESETS)[number]) {
    setActivePresetKey(preset.key);
    setDomain(preset.domain);
    setCodomain(preset.codomain);
    setPairs([...preset.pairs]);
    setSelectedDomain(null);
  }

  function setDomainTarget(dItem: string, cItem: string) {
    setActivePresetKey('custom');
    setPairs((prev) => {
      const exists = prev.some(([d, c]) => d === dItem && c === cItem);
      if (exists) {
        return prev.filter(([d, c]) => !(d === dItem && c === cItem));
      }
      return [...prev, [dItem, cItem]];
    });
  }

  const domainPositions = useMemo(() => {
    const startY = 44;
    const endY = ARROW_H - 34;
    const gap = domain.length > 1 ? (endY - startY) / (domain.length - 1) : 0;
    return domain.map((label, idx) => ({
      label,
      x: 92,
      y: Number((startY + idx * gap).toFixed(1)),
    }));
  }, [domain]);

  const codomainPositions = useMemo(() => {
    const startY = 44;
    const endY = ARROW_H - 34;
    const gap = codomain.length > 1 ? (endY - startY) / (codomain.length - 1) : 0;
    return codomain.map((label, idx) => ({
      label,
      x: ARROW_W - 92,
      y: Number((startY + idx * gap).toFixed(1)),
    }));
  }, [codomain]);

  function startArrowDrag(
    dLabel: string,
    dX: number,
    dY: number,
    e: React.PointerEvent<SVGGElement>,
  ) {
    e.stopPropagation();
    const pt = arrowSvgRef.current
      ? svgClientToViewBox(arrowSvgRef.current, e.clientX, e.clientY, ARROW_W, ARROW_H)
      : { x: dX, y: dY };
    setDragArrow({ from: dLabel, startX: pt.x, startY: pt.y, x: pt.x, y: pt.y });
    arrowSvgRef.current?.setPointerCapture(e.pointerId);
  }

  function moveArrowDrag(e: React.PointerEvent<SVGSVGElement>) {
    if (!dragArrow || !arrowSvgRef.current) return;
    const pt = svgClientToViewBox(arrowSvgRef.current, e.clientX, e.clientY, ARROW_W, ARROW_H);
    setDragArrow((prev) => (prev ? { ...prev, x: pt.x, y: pt.y } : null));
  }

  function endArrowDrag(e: React.PointerEvent<SVGSVGElement>) {
    if (!dragArrow || !arrowSvgRef.current) return;
    const pt = svgClientToViewBox(arrowSvgRef.current, e.clientX, e.clientY, ARROW_W, ARROW_H);
    const movedDist = Math.hypot(pt.x - dragArrow.startX, pt.y - dragArrow.startY);

    let closestTarget: string | null = null;
    let bestDist = 30;
    for (const cPos of codomainPositions) {
      const dist = Math.hypot(pt.x - cPos.x, pt.y - cPos.y);
      if (dist <= bestDist) {
        bestDist = dist;
        closestTarget = cPos.label;
      }
    }

    if (closestTarget) {
      setDomainTarget(dragArrow.from, closestTarget);
      setSelectedDomain(null);
    } else if (movedDist < 8) {
      setSelectedDomain((prev) => (prev === dragArrow.from ? null : dragArrow.from));
    }

    setDragArrow(null);
  }

  function startLineDrag(e: React.PointerEvent<SVGGElement>) {
    e.stopPropagation();
    setDraggingLine(true);
    graphSvgRef.current?.setPointerCapture(e.pointerId);
  }

  function moveLineDrag(e: React.PointerEvent<SVGSVGElement>) {
    if (!draggingLine || !graphSvgRef.current) return;
    const pt = svgClientToViewBox(
      graphSvgRef.current,
      e.clientX,
      e.clientY,
      GRAPH_SIZE,
      GRAPH_SIZE,
    );
    setXTest(snapStepNumber(svgGraphXToVal(pt.x), -3.5, 3.5, 0.5));
  }

  function endLineDrag() {
    setDraggingLine(false);
  }

  const curvePathTop = useMemo(() => {
    if (vertical.curvePointsTop.length === 0) return '';
    return vertical.curvePointsTop
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${toGraphX(pt.x)},${toGraphY(pt.y)}`)
      .join(' ');
  }, [vertical.curvePointsTop]);

  const curvePathBottom = useMemo(() => {
    if (vertical.curvePointsBottom.length === 0) return '';
    return vertical.curvePointsBottom
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${toGraphX(pt.x)},${toGraphY(pt.y)}`)
      .join(' ');
  }, [vertical.curvePointsBottom]);

  const guideId = `${uid}-guide`;
  const arrowHeadId = `${uid}-arrow`;

  const liveTip =
    mode === 'mapping'
      ? mapping.reasonText
      : vertical.isCurveFunction
        ? 'Setiap garis vertikal x = c memotong kurva paling banyak di 1 titik, sehingga grafik ini adalah fungsi.'
        : 'Pada lingkaran x² + y² = 9, garis vertikal antara -3 dan 3 memotong kurva di 2 titik sehingga bukan fungsi.';

  return (
    <section
      aria-label="Eksplorasi relasi, fungsi, dan grafik"
      className="space-y-3 rounded-[16px] border border-[var(--line)] bg-[var(--forest-soft)] p-3.5 sm:p-5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <GitCompareArrows
            size={20}
            strokeWidth={1.75}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-[var(--forest)]"
          />
          <div>
            <h3 className="font-display text-base font-bold text-[var(--ink)] sm:text-lg">
              Eksplorasi relasi, fungsi, dan grafik
            </h3>
            <p className="text-xs text-[var(--ink-muted)] sm:text-sm">
              Bandingkan diagram panah (syarat fungsi &amp; sifatnya) serta uji garis vertikal pada
              grafik.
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
          label="Mode representasi"
          ariaLabel="Pilih mode relasi dan fungsi"
          value={mode}
          options={[
            { key: 'mapping', label: 'Diagram Panah' },
            { key: 'vertical-test', label: 'Uji Garis Vertikal' },
          ]}
          onChange={setMode}
        />

        {mode === 'mapping' ? (
          <div className="space-y-1">
            <p className="text-[11px] font-semibold text-[var(--ink-muted)]">Contoh sifat relasi</p>
            <div
              className="flex flex-wrap gap-1"
              role="group"
              aria-label="Pilih contoh diagram panah"
            >
              {MAPPING_PRESETS.map((preset) => (
                <WidgetChipButton
                  key={preset.key}
                  active={activePresetKey === preset.key}
                  onClick={() => applyPreset(preset)}
                >
                  {preset.label}
                </WidgetChipButton>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-1">
            <p className="text-[11px] font-semibold text-[var(--ink-muted)]">Pilih kurva grafik</p>
            <div
              className="flex flex-wrap gap-1"
              role="group"
              aria-label="Pilih kurva uji vertikal"
            >
              {(
                [
                  { key: 'linear', label: 'Linear (x + 1)' },
                  { key: 'parabola', label: 'Parabola (0,5x² - 1)' },
                  { key: 'circle', label: 'Lingkaran (x² + y² = 9)' },
                ] as const
              ).map((opt) => (
                <WidgetChipButton
                  key={opt.key}
                  active={curve === opt.key}
                  onClick={() => setCurve(opt.key)}
                >
                  {opt.label}
                </WidgetChipButton>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Visualisasi SVG (interaktif seret/ketuk langsung) */}
      {mode === 'mapping' ? (
        <>
          <div className="space-y-2 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3">
            <WidgetDirectHint
              text={
                selectedDomain
                  ? `Domain "${selectedDomain}" dipilih — ketuk titik di Kodomain (B) untuk memasang/melepas panah.`
                  : 'Seret dari Domain (A) ke Kodomain (B) untuk menambah panah, atau ketuk panah untuk menghapus.'
              }
            />
            <svg
              ref={arrowSvgRef}
              viewBox={`0 0 ${ARROW_W} ${ARROW_H}`}
              role="img"
              aria-label={`Diagram panah relasi dari himpunan A ke himpunan B dengan status ${mapping.classificationLabel}`}
              onPointerMove={moveArrowDrag}
              onPointerUp={endArrowDrag}
              onPointerCancel={() => setDragArrow(null)}
              className="mx-auto block h-auto w-full max-w-[360px] select-none"
            >
              <defs>
                <marker
                  id={arrowHeadId}
                  markerWidth="7"
                  markerHeight="7"
                  refX="5.5"
                  refY="3.5"
                  orient="auto"
                >
                  <polygon points="0 0, 7 3.5, 0 7" fill="var(--forest)" />
                </marker>
              </defs>

              {/* Oval himpunan A (Domain) & B (Kodomain) */}
              <rect
                x="44"
                y="20"
                width="72"
                height={ARROW_H - 34}
                rx="36"
                fill="var(--paper)"
                stroke="var(--line-strong)"
                strokeWidth="1.5"
              />
              <text
                x="80"
                y="14"
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="700"
                fill="var(--forest)"
              >
                Domain (A)
              </text>

              <rect
                x={ARROW_W - 116}
                y="20"
                width="72"
                height={ARROW_H - 34}
                rx="36"
                fill="var(--paper)"
                stroke="var(--line-strong)"
                strokeWidth="1.5"
              />
              <text
                x={ARROW_W - 80}
                y="14"
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="700"
                fill="var(--berry)"
              >
                Kodomain (B)
              </text>

              {/* Panah relasi (ketuk untuk lepas) */}
              {pairs.map(([dVal, cVal], idx) => {
                const dPos = domainPositions.find((p) => p.label === dVal);
                const cPos = codomainPositions.find((p) => p.label === cVal);
                if (!dPos || !cPos) return null;
                const isMulti = mapping.multiMappedDomain.includes(dVal);
                return (
                  <g
                    key={`arr-${dVal}-${cVal}-${idx}`}
                    onClick={() => setDomainTarget(dVal, cVal)}
                    className="cursor-pointer"
                  >
                    <line
                      x1={dPos.x + 6}
                      y1={dPos.y}
                      x2={cPos.x - 9}
                      y2={cPos.y}
                      stroke="transparent"
                      strokeWidth={14}
                    />
                    <line
                      x1={dPos.x + 6}
                      y1={dPos.y}
                      x2={cPos.x - 9}
                      y2={cPos.y}
                      stroke={isMulti ? 'var(--berry)' : 'var(--forest)'}
                      strokeWidth={2.2}
                      markerEnd={`url(#${arrowHeadId})`}
                    />
                  </g>
                );
              })}

              {/* Pratinjau garis karet saat menyeret */}
              {dragArrow &&
                (() => {
                  const fromPt = domainPositions.find((p) => p.label === dragArrow.from);
                  if (!fromPt) return null;
                  return (
                    <line
                      x1={fromPt.x + 6}
                      y1={fromPt.y}
                      x2={dragArrow.x}
                      y2={dragArrow.y}
                      stroke="var(--berry)"
                      strokeWidth={2}
                      strokeDasharray="4 3"
                    />
                  );
                })()}

              {/* Titik Domain (seret/ketuk untuk memilih asal panah) */}
              {domainPositions.map((pt) => {
                const hasIssue =
                  mapping.unmappedDomain.includes(pt.label) ||
                  mapping.multiMappedDomain.includes(pt.label);
                const isSelected = selectedDomain === pt.label || dragArrow?.from === pt.label;
                return (
                  <g
                    key={`dom-${pt.label}`}
                    onPointerDown={(e) => startArrowDrag(pt.label, pt.x, pt.y, e)}
                    style={{ touchAction: 'none' }}
                    className="cursor-grab active:cursor-grabbing"
                  >
                    <circle cx={pt.x} cy={pt.y} r={18} fill="transparent" />
                    {isSelected && (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={10}
                        fill="var(--gold-soft)"
                        stroke="var(--gold-press)"
                        strokeWidth={1.6}
                      />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={5.5}
                      fill={hasIssue ? 'var(--bad)' : 'var(--forest)'}
                    />
                    <text
                      x={pt.x - 16}
                      y={pt.y + 4}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight="700"
                      fill={hasIssue ? 'var(--bad)' : 'var(--ink)'}
                    >
                      {pt.label}
                    </text>
                  </g>
                );
              })}

              {/* Titik Kodomain (ketuk saat Domain terpilih untuk toggle panah) */}
              {codomainPositions.map((pt) => {
                const inRange = mapping.range.includes(pt.label);
                return (
                  <g
                    key={`cod-${pt.label}`}
                    onClick={() => {
                      if (selectedDomain) {
                        setDomainTarget(selectedDomain, pt.label);
                        setSelectedDomain(null);
                      }
                    }}
                    className={selectedDomain ? 'cursor-pointer' : undefined}
                  >
                    <circle cx={pt.x} cy={pt.y} r={18} fill="transparent" />
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={5.5}
                      fill={inRange ? 'var(--berry)' : 'var(--surface)'}
                      stroke="var(--berry)"
                      strokeWidth={1.8}
                    />
                    <text
                      x={pt.x + 16}
                      y={pt.y + 4}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight="700"
                      fill="var(--ink)"
                    >
                      {pt.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Matriks pasangan lewat tombol (Opsi A: terlipat secara bawaan) */}
          <WidgetPrecisionPanel
            id={`${uid}-pairs`}
            label="Atur pasangan lewat tombol"
            openLabel="Tutup tombol pasangan"
            summaryText={`${pairs.length} pasangan`}
          >
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-[var(--ink-muted)]">
                Ubah pasangan domain → kodomain (ketuk untuk pasang/lepas)
              </p>
              <div className="space-y-1">
                {domain.map((dItem) => (
                  <div key={`row-${dItem}`} className="flex flex-wrap items-center gap-1">
                    <span className="tabular-nums inline-flex min-w-[26px] items-center justify-center text-xs font-bold text-[var(--forest)]">
                      {dItem} →
                    </span>
                    {codomain.map((cItem) => {
                      const active = pairs.some(([d, c]) => d === dItem && c === cItem);
                      return (
                        <WidgetChipButton
                          key={`pair-${dItem}-${cItem}`}
                          active={active}
                          ariaLabel={`Pasangkan ${dItem} ke ${cItem}`}
                          onClick={() => setDomainTarget(dItem, cItem)}
                        >
                          {cItem}
                        </WidgetChipButton>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </WidgetPrecisionPanel>
        </>
      ) : (
        <>
          <div className="space-y-2 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3">
            <WidgetDirectHint text="Seret garis vertikal putus-putus x = c ke kiri atau kanan pada grafik." />
            <svg
              ref={graphSvgRef}
              viewBox={`0 0 ${GRAPH_SIZE} ${GRAPH_SIZE}`}
              role="img"
              aria-label={`Grafik ${vertical.curveLabel} diuji dengan garis vertikal x = ${formatIndoNumber(vertical.xTest, 1)}, memotong di ${vertical.intersections.length} titik`}
              onPointerMove={moveLineDrag}
              onPointerUp={endLineDrag}
              onPointerCancel={endLineDrag}
              className="mx-auto block h-auto w-full max-w-[296px] select-none"
            >
              {/* Kisi */}
              {[-3, -2, -1, 1, 2, 3].map((g) => (
                <g key={`vg-${g}`}>
                  <line
                    x1={toGraphX(g)}
                    y1={GRAPH_PAD}
                    x2={toGraphX(g)}
                    y2={GRAPH_SIZE - GRAPH_PAD}
                    stroke="var(--line)"
                    strokeWidth={1}
                  />
                  <line
                    x1={GRAPH_PAD}
                    y1={toGraphY(g)}
                    x2={GRAPH_SIZE - GRAPH_PAD}
                    y2={toGraphY(g)}
                    stroke="var(--line)"
                    strokeWidth={1}
                  />
                </g>
              ))}

              {/* Sumbu X & Y */}
              <line
                x1={GRAPH_PAD}
                y1={toGraphY(0)}
                x2={GRAPH_SIZE - GRAPH_PAD}
                y2={toGraphY(0)}
                stroke="var(--line-strong)"
                strokeWidth={1.5}
              />
              <line
                x1={toGraphX(0)}
                y1={GRAPH_PAD}
                x2={toGraphX(0)}
                y2={GRAPH_SIZE - GRAPH_PAD}
                stroke="var(--line-strong)"
                strokeWidth={1.5}
              />

              {/* Kurva */}
              {vertical.curve === 'circle' ? (
                <circle
                  cx={toGraphX(0)}
                  cy={toGraphY(0)}
                  r={toGraphX(3) - toGraphX(0)}
                  fill="none"
                  stroke="var(--forest)"
                  strokeWidth={2.5}
                />
              ) : (
                <>
                  {curvePathTop && (
                    <path
                      d={curvePathTop}
                      fill="none"
                      stroke="var(--forest)"
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                  {curvePathBottom && (
                    <path
                      d={curvePathBottom}
                      fill="none"
                      stroke="var(--forest)"
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                </>
              )}

              {/* Garis vertikal uji x = c (seret horizontal) */}
              <g
                onPointerDown={startLineDrag}
                style={{ touchAction: 'none' }}
                className="cursor-ew-resize"
              >
                <rect
                  x={toGraphX(vertical.xTest) - 14}
                  y={GRAPH_PAD}
                  width={28}
                  height={GRAPH_SIZE - GRAPH_PAD * 2}
                  fill="transparent"
                />
                <line
                  x1={toGraphX(vertical.xTest)}
                  y1={GRAPH_PAD}
                  x2={toGraphX(vertical.xTest)}
                  y2={GRAPH_SIZE - GRAPH_PAD}
                  stroke="var(--berry)"
                  strokeWidth={2}
                  strokeDasharray="5 3"
                />
                <circle
                  cx={toGraphX(vertical.xTest)}
                  cy={GRAPH_SIZE - GRAPH_PAD - 8}
                  r={5}
                  fill="var(--surface)"
                  stroke="var(--berry)"
                  strokeWidth={2}
                />
                <text
                  x={
                    toGraphX(vertical.xTest) > GRAPH_SIZE - 56
                      ? toGraphX(vertical.xTest) - 6
                      : toGraphX(vertical.xTest) + 6
                  }
                  y={GRAPH_PAD + 10}
                  textAnchor={toGraphX(vertical.xTest) > GRAPH_SIZE - 56 ? 'end' : 'start'}
                  fontSize="9.5"
                  fontWeight="700"
                  fill="var(--berry)"
                  stroke="var(--surface)"
                  strokeWidth={3}
                  paintOrder="stroke"
                >
                  x = {formatIndoNumber(vertical.xTest, 1)}
                </text>
              </g>

              {/* Titik potong */}
              {vertical.intersections.map((pt, idx) => (
                <circle
                  key={`hit-${idx}`}
                  cx={toGraphX(pt.x)}
                  cy={toGraphY(pt.y)}
                  r={5.5}
                  fill={vertical.intersections.length > 1 ? 'var(--bad)' : 'var(--gold)'}
                  stroke="var(--ink)"
                  strokeWidth={1.8}
                />
              ))}
            </svg>
          </div>

          <WidgetPrecisionPanel
            id={`${uid}-precision`}
            summaryText={`x = ${formatIndoNumber(vertical.xTest, 1)}`}
          >
            <StepperSliderControl
              id={`${uid}-xtest`}
              label="Garis uji vertikal x"
              value={vertical.xTest}
              min={-3.5}
              max={3.5}
              step={0.5}
              valueDisplay={formatIndoNumber(vertical.xTest, 1)}
              onChange={setXTest}
            />
          </WidgetPrecisionPanel>
        </>
      )}

      <WidgetLiveTip text={liveTip} />

      {/* Ringkasan live */}
      <div
        aria-live="polite"
        className="space-y-2.5 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3.5"
      >
        {mode === 'mapping' ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={[
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold',
                  mapping.isFunction
                    ? 'border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ok)]'
                    : 'border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)]',
                ].join(' ')}
              >
                {mapping.isFunction ? (
                  <CheckCircle2 size={14} strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <XCircle size={14} strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>{mapping.classificationLabel}</span>
              </span>

              {mapping.isFunction && (
                <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                  <span className="rounded-full border border-[var(--line)] bg-[var(--paper)] px-2.5 py-0.5 text-[var(--ink)]">
                    Injektif: {mapping.isInjective ? 'Ya' : 'Tidak'}
                  </span>
                  <span className="rounded-full border border-[var(--line)] bg-[var(--paper)] px-2.5 py-0.5 text-[var(--ink)]">
                    Surjektif: {mapping.isSurjective ? 'Ya' : 'Tidak'}
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-1 text-sm text-[var(--ink)]">
              <div className="overflow-x-auto overflow-y-hidden py-0.5">
                <MathFormula latex={mapping.relationLatex} />
              </div>
              <div className="overflow-x-auto overflow-y-hidden py-0.5">
                <MathFormula latex={`${mapping.domainLatex},\\; ${mapping.rangeLatex}`} />
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="overflow-x-auto overflow-y-hidden text-sm font-semibold text-[var(--ink)]">
                <MathFormula latex={vertical.curveLatex} />
              </div>
              <span
                className={[
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold',
                  vertical.isCurveFunction
                    ? 'border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ok)]'
                    : 'border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)]',
                ].join(' ')}
              >
                {vertical.isCurveFunction ? (
                  <CheckCircle2 size={14} strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <XCircle size={14} strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>
                  {vertical.isCurveFunction
                    ? 'Memenuhi Uji Garis Vertikal (Fungsi)'
                    : 'Gagal Uji Garis Vertikal (Bukan Fungsi)'}
                </span>
              </span>
            </div>

            <div className="overflow-x-auto overflow-y-hidden border-t border-[var(--line)] pt-2 text-sm text-[var(--ink)]">
              <MathFormula latex={vertical.resultLatex} />
            </div>
          </>
        )}
      </div>
    </section>
  );
}
