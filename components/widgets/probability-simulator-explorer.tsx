'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Dices, Hand, RotateCcw, Sparkles, XCircle } from 'lucide-react';
import { MathFormula } from '@/components/math/math-formula';
import { formatIndoNumber } from './math-utils';
import {
  computeProbabilitySummary,
  getProbabilityBins,
  PROBABILITY_EVENTS,
  simulateProbabilityTrials,
  type ProbabilityMode,
  type SimulatedOutcome,
} from './kelas-x-part2-math-utils';
import { parseStringParam } from './stage2-math-utils';
import {
  WidgetChipButton,
  WidgetGuideDrawer,
  WidgetGuideToggleButton,
  WidgetLiveTip,
  WidgetSegmentedControl,
} from './widget-controls';

const CHART_W = 360;
const CHART_H = 166;
const CHART_PAD_L = 34;
const CHART_PAD_R = 14;
const CHART_PAD_T = 20;
const CHART_PAD_B = 28;

const DIE_PIPS: Record<number, ReadonlyArray<readonly [number, number]>> = {
  1: [[24, 24]],
  2: [
    [13, 13],
    [35, 35],
  ],
  3: [
    [13, 13],
    [24, 24],
    [35, 35],
  ],
  4: [
    [13, 13],
    [35, 13],
    [13, 35],
    [35, 35],
  ],
  5: [
    [13, 13],
    [35, 13],
    [24, 24],
    [13, 35],
    [35, 35],
  ],
  6: [
    [13, 12],
    [35, 12],
    [13, 24],
    [35, 24],
    [13, 36],
    [35, 36],
  ],
};

function CoinVisual({
  face,
  animateKey,
  stagger = false,
}: {
  face: 'A' | 'G';
  animateKey: number;
  stagger?: boolean;
}) {
  const isAnimating = animateKey > 0;
  const flipClass = isAnimating
    ? face === 'A'
      ? 'animate-nala-coin-a motion-reduce:animate-none'
      : 'animate-nala-coin-g motion-reduce:animate-none'
    : face === 'G'
      ? 'nala-coin-rest-g'
      : '';

  return (
    <div key={`${face}-${animateKey}`} className="nala-stage-3d flex flex-col items-center">
      <div
        className={[
          'nala-coin-3d transition-transform duration-150',
          flipClass,
          isAnimating && stagger ? 'nala-toss-delay-1' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {/* Sisi Depan: Angka (A) */}
        <svg
          viewBox="0 0 60 60"
          className="nala-coin-face h-[60px] w-[60px] select-none"
          aria-hidden="true"
        >
          <circle cx="30" cy="32" r="25" fill="var(--gold-press)" opacity="0.65" />
          <circle cx="30" cy="29" r="25" fill="var(--gold)" stroke="var(--ink)" strokeWidth="2.4" />
          <circle
            cx="30"
            cy="29"
            r="19.5"
            fill="none"
            stroke="var(--ink)"
            strokeWidth="1.1"
            strokeDasharray="3 2"
          />
          <path
            d="M15 17 A 18 18 0 0 1 39 13"
            fill="none"
            stroke="var(--surface)"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.55"
          />
          <text
            x="30"
            y="35"
            textAnchor="middle"
            fontSize="19"
            fontWeight="800"
            fill="var(--on-gold)"
          >
            A
          </text>
        </svg>

        {/* Sisi Belakang: Gambar (G) */}
        <svg
          viewBox="0 0 60 60"
          className="nala-coin-face nala-coin-face-back h-[60px] w-[60px] select-none"
          aria-hidden="true"
        >
          <circle cx="30" cy="32" r="25" fill="var(--forest-press)" opacity="0.6" />
          <circle
            cx="30"
            cy="29"
            r="25"
            fill="var(--forest-soft)"
            stroke="var(--forest)"
            strokeWidth="2.4"
          />
          <circle
            cx="30"
            cy="29"
            r="19.5"
            fill="none"
            stroke="var(--forest)"
            strokeWidth="1.1"
            strokeDasharray="3 2"
          />
          <path
            d="M15 17 A 18 18 0 0 1 39 13"
            fill="none"
            stroke="var(--surface)"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.65"
          />
          <text
            x="30"
            y="35"
            textAnchor="middle"
            fontSize="19"
            fontWeight="800"
            fill="var(--forest)"
          >
            G
          </text>
        </svg>
      </div>

      {/* Bayangan lantai dinamis */}
      <svg viewBox="0 0 56 12" className="-mt-0.5 h-2.5 w-12 select-none" aria-hidden="true">
        <ellipse
          cx="28"
          cy="6"
          rx="20"
          ry="4"
          fill="var(--ink)"
          opacity="0.24"
          className={
            isAnimating
              ? [
                  'origin-center animate-nala-toss-shadow motion-reduce:animate-none',
                  stagger ? 'nala-toss-delay-1' : '',
                ]
                  .filter(Boolean)
                  .join(' ')
              : ''
          }
        />
      </svg>
    </div>
  );
}

function DieVisual({
  value,
  animateKey,
  stagger = false,
}: {
  value: number;
  animateKey: number;
  stagger?: boolean;
}) {
  const pips = DIE_PIPS[value] ?? DIE_PIPS[1]!;
  const isAnimating = animateKey > 0;

  return (
    <div key={`${value}-${animateKey}`} className="nala-stage-3d flex flex-col items-center">
      <div
        className={[
          isAnimating ? 'animate-nala-die-3d motion-reduce:animate-none' : '',
          isAnimating && stagger ? 'nala-toss-delay-1' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <svg viewBox="0 0 54 54" className="h-[54px] w-[54px] select-none" aria-hidden="true">
          {/* Sisi ketebalan kubus semi-3D */}
          <rect
            x="6"
            y="7"
            width="42"
            height="43"
            rx="10"
            fill="var(--line-strong)"
            opacity="0.32"
          />
          <rect
            x="5"
            y="3"
            width="42"
            height="42"
            rx="10"
            fill="var(--surface)"
            stroke="var(--line-strong)"
            strokeWidth="2.2"
          />
          <rect
            x="8"
            y="6"
            width="36"
            height="36"
            rx="7"
            fill="none"
            stroke="var(--line)"
            strokeWidth="1"
          />
          {pips.map(([cx, cy], idx) => (
            <circle
              key={idx}
              cx={cx + 2}
              cy={cy}
              r="3.8"
              fill={value === 1 || value === 6 ? 'var(--berry)' : 'var(--ink)'}
            />
          ))}
        </svg>
      </div>

      {/* Bayangan lantai dinamis */}
      <svg viewBox="0 0 54 12" className="-mt-1 h-2.5 w-12 select-none" aria-hidden="true">
        <ellipse
          cx="27"
          cy="6"
          rx="19"
          ry="4"
          fill="var(--ink)"
          opacity="0.24"
          className={
            isAnimating
              ? [
                  'origin-center animate-nala-toss-shadow motion-reduce:animate-none',
                  stagger ? 'nala-toss-delay-1' : '',
                ]
                  .filter(Boolean)
                  .join(' ')
              : ''
          }
        />
      </svg>
    </div>
  );
}

const GUIDE_STEPS = [
  'Pilih jenis percobaan (1 Koin, 2 Koin, 1 Dadu, atau 2 Dadu) dan pilih kejadian target A yang ingin diamati.',
  'Ketuk atau tahan langsung panggung koin/dadu 3D untuk melempar 1× dengan animasi, atau gunakan Lempar 10× / 50×.',
  'Bandingkan batang frekuensi relatif hasil percobaan dengan garis putus-putus peluang teoretis P(A) — makin banyak lemparan, keduanya makin mendekat.',
] as const;

export interface ProbabilitySimulatorExplorerProps {
  params?: Record<string, string | number | boolean>;
}

/**
 * Widget simulasi interaktif lempar koin & dadu beranimasi + statistik peluang dasar (Unit X-10).
 */
export function ProbabilitySimulatorExplorer({ params }: ProbabilitySimulatorExplorerProps) {
  const uid = useId();
  const initialMode = parseStringParam<ProbabilityMode>(
    params,
    'initialMode',
    ['coin1', 'coin2', 'die1', 'die2'],
    'die1',
  );

  const [mode, setMode] = useState<ProbabilityMode>(initialMode);
  const [eventId, setEventId] = useState<string>(PROBABILITY_EVENTS[initialMode][0]!.id);
  const [totalTrials, setTotalTrials] = useState<number>(0);
  const [binCounts, setBinCounts] = useState<Record<string, number>>({});
  const [eventHits, setEventHits] = useState<Record<string, number>>({});
  const [recentOutcomes, setRecentOutcomes] = useState<SimulatedOutcome[]>([]);
  const [tossSeq, setTossSeq] = useState<number>(0);
  const [guideOpen, setGuideOpen] = useState<boolean>(false);
  const [isCharging, setIsCharging] = useState<boolean>(false);
  const [chargeLevel, setChargeLevel] = useState<number>(0);
  const chargeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (chargeTimerRef.current !== null) {
        window.clearInterval(chargeTimerRef.current);
      }
    };
  }, []);

  function startCharge() {
    setIsCharging(true);
    setChargeLevel(15);
    if (chargeTimerRef.current !== null) {
      window.clearInterval(chargeTimerRef.current);
    }
    chargeTimerRef.current = window.setInterval(() => {
      setChargeLevel((prev) => Math.min(100, prev + 14));
    }, 55);
  }

  function stopCharge() {
    setIsCharging(false);
    setChargeLevel(0);
    if (chargeTimerRef.current !== null) {
      window.clearInterval(chargeTimerRef.current);
      chargeTimerRef.current = null;
    }
  }

  const modeEvents = PROBABILITY_EVENTS[mode];
  const bins = useMemo(() => getProbabilityBins(mode), [mode]);
  const currentEventId = modeEvents.some((e) => e.id === eventId) ? eventId : modeEvents[0]!.id;

  const summary = useMemo(
    () =>
      computeProbabilitySummary(mode, currentEventId, totalTrials, eventHits[currentEventId] ?? 0),
    [mode, currentEventId, totalTrials, eventHits],
  );

  function resetSimulation(nextMode?: ProbabilityMode) {
    if (nextMode) {
      setMode(nextMode);
      setEventId(PROBABILITY_EVENTS[nextMode][0]!.id);
    }
    setTotalTrials(0);
    setBinCounts({});
    setEventHits({});
    setRecentOutcomes([]);
    setTossSeq(0);
  }

  function handleToss(count: number) {
    const batch = simulateProbabilityTrials(mode, count);
    setTotalTrials((prev) => prev + count);
    setBinCounts((prev) => {
      const next = { ...prev };
      for (const [k, v] of Object.entries(batch.binIncrements)) {
        next[k] = (next[k] ?? 0) + v;
      }
      return next;
    });
    setEventHits((prev) => {
      const next = { ...prev };
      for (const [k, v] of Object.entries(batch.eventHitIncrements)) {
        next[k] = (next[k] ?? 0) + v;
      }
      return next;
    });
    setRecentOutcomes((prev) => [...batch.outcomes.slice(-8).reverse(), ...prev].slice(0, 8));
    setTossSeq((prev) => prev + 1);
  }

  const latestOutcome = recentOutcomes[0] ?? null;

  // Skala grafik batang frekuensi relatif vs peluang teoretis
  const chartBars = useMemo(() => {
    const empiricalProbs = bins.map((b) =>
      totalTrials > 0 ? (binCounts[b.key] ?? 0) / totalTrials : 0,
    );
    const maxY = Math.max(
      0.35,
      ...bins.map((b) => b.theoreticalProb * 1.25),
      ...empiricalProbs.map((p) => p * 1.2),
    );
    const plotW = CHART_W - CHART_PAD_L - CHART_PAD_R;
    const plotH = CHART_H - CHART_PAD_T - CHART_PAD_B;
    const slotW = plotW / bins.length;
    const barW = Math.min(34, Math.max(12, slotW * 0.62));

    const toY = (prob: number) => {
      const clamped = Math.min(maxY, Math.max(0, prob));
      return Number((CHART_PAD_T + plotH * (1 - clamped / maxY)).toFixed(1));
    };

    return {
      baseY: toY(0),
      midProb: Number((maxY / 2).toFixed(2)),
      midY: toY(maxY / 2),
      topProb: Number(maxY.toFixed(2)),
      topY: toY(maxY),
      items: bins.map((b, idx) => {
        const emp = totalTrials > 0 ? (binCounts[b.key] ?? 0) / totalTrials : 0;
        const barTop = toY(emp);
        const theoY = toY(b.theoreticalProb);
        const cx = Number((CHART_PAD_L + (idx + 0.5) * slotW).toFixed(1));
        return {
          key: b.key,
          label: b.label,
          cx,
          x: Number((cx - barW / 2).toFixed(1)),
          barW: Number(barW.toFixed(1)),
          barTop,
          barH: Math.max(2, Number((toY(0) - barTop).toFixed(1))),
          theoY,
          slotLeft: Number((cx - slotW * 0.4).toFixed(1)),
          slotRight: Number((cx + slotW * 0.4).toFixed(1)),
          count: binCounts[b.key] ?? 0,
        };
      }),
    };
  }, [bins, binCounts, totalTrials]);

  const guideId = `${uid}-guide`;

  const liveTip =
    totalTrials === 0
      ? 'Tekan Lempar 1× untuk melihat animasi atau Lempar 50× untuk mengamati Hukum Bilangan Besar.'
      : totalTrials < 20
        ? 'Dengan jumlah percobaan masih sedikit, frekuensi relatif bisa cukup jauh dari P(A). Coba tambah Lempar 50×!'
        : `Dari ${totalTrials} percobaan, selisih frekuensi relatif dan peluang teoretis adalah ${formatIndoNumber(summary.absError ?? 0, 3)}.`;

  return (
    <section
      aria-label="Simulasi lempar koin, dadu, dan peluang dasar"
      className="space-y-3 rounded-[16px] border border-[var(--line)] bg-[var(--forest-soft)] p-3.5 sm:p-5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <Dices
            size={20}
            strokeWidth={1.75}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-[var(--forest)]"
          />
          <div>
            <h3 className="font-display text-base font-bold text-[var(--ink)] sm:text-lg">
              Simulasi lempar koin, dadu, dan peluang dasar
            </h3>
            <p className="text-xs text-[var(--ink-muted)] sm:text-sm">
              Uji lemparan secara langsung dan bandingkan frekuensi relatif terhadap peluang
              teoretis.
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

      {/* Panel mode & kejadian target A */}
      <div className="space-y-2.5 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3">
        <WidgetSegmentedControl
          label="Jenis percobaan"
          ariaLabel="Pilih jenis percobaan peluang"
          value={mode}
          options={[
            { key: 'coin1', label: '1 Koin' },
            { key: 'coin2', label: '2 Koin' },
            { key: 'die1', label: '1 Dadu' },
            { key: 'die2', label: '2 Dadu' },
          ]}
          onChange={(nextMode) => resetSimulation(nextMode)}
        />

        <div className="space-y-1">
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">Kejadian target A</p>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Pilih kejadian target A">
            {modeEvents.map((ev) => (
              <WidgetChipButton
                key={ev.id}
                tone="berry"
                active={currentEventId === ev.id}
                onClick={() => setEventId(ev.id)}
              >
                {ev.label}
              </WidgetChipButton>
            ))}
          </div>
        </div>
      </div>

      {/* Panggung lempar animasi interaktif + tombol lempar */}
      <div className="space-y-3 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3.5">
        <button
          type="button"
          onPointerDown={startCharge}
          onPointerUp={stopCharge}
          onPointerCancel={stopCharge}
          onPointerLeave={stopCharge}
          onClick={() => handleToss(1)}
          aria-label="Ketuk atau tahan panggung koin atau dadu untuk melempar 1 kali"
          className={[
            'group relative flex min-h-[116px] w-full flex-col items-center justify-between gap-3 overflow-hidden rounded-[12px] border px-4 py-3 text-left transition-all duration-150 sm:flex-row motion-reduce:transition-none',
            isCharging
              ? 'scale-[0.985] border-[var(--forest)] bg-[var(--forest-soft)]'
              : 'border-[var(--line)] bg-[var(--paper)] hover:border-[var(--line-strong)]',
          ].join(' ')}
        >
          <div className="flex min-h-[72px] items-center justify-center gap-4">
            {mode === 'coin1' && (
              <CoinVisual face={latestOutcome?.coins?.[0] ?? 'A'} animateKey={tossSeq} />
            )}
            {mode === 'coin2' && (
              <>
                <CoinVisual face={latestOutcome?.coins?.[0] ?? 'A'} animateKey={tossSeq} />
                <CoinVisual face={latestOutcome?.coins?.[1] ?? 'G'} animateKey={tossSeq} stagger />
              </>
            )}
            {mode === 'die1' && (
              <DieVisual value={latestOutcome?.dice?.[0] ?? 1} animateKey={tossSeq} />
            )}
            {mode === 'die2' && (
              <>
                <DieVisual value={latestOutcome?.dice?.[0] ?? 3} animateKey={tossSeq} />
                <DieVisual value={latestOutcome?.dice?.[1] ?? 4} animateKey={tossSeq} stagger />
              </>
            )}
          </div>

          <div className="text-center sm:text-right">
            <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ink-muted)]">
              <Hand
                size={12}
                strokeWidth={1.75}
                aria-hidden="true"
                className="text-[var(--forest)]"
              />
              <span>
                {latestOutcome
                  ? 'Hasil terakhir · Ketuk panggung untuk lempar'
                  : 'Ketuk atau tahan panggung untuk melempar'}
              </span>
            </p>
            <p className="font-display text-base font-bold text-[var(--ink)]">
              {latestOutcome ? latestOutcome.displayLabel : 'Siap dilempar'}
            </p>
            {latestOutcome && (
              <span
                className={[
                  'mt-1 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold',
                  summary.eventMeta.matchesOutcome(latestOutcome)
                    ? 'border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ok)]'
                    : 'border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink-muted)]',
                ].join(' ')}
              >
                {summary.eventMeta.matchesOutcome(latestOutcome) ? (
                  <>
                    <CheckCircle2 size={12} strokeWidth={2} aria-hidden="true" />
                    <span>Memenuhi A</span>
                  </>
                ) : (
                  <>
                    <XCircle size={12} strokeWidth={2} aria-hidden="true" />
                    <span>Di luar A</span>
                  </>
                )}
              </span>
            )}
          </div>

          {isCharging && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-0 bottom-0 left-0 h-1 bg-[var(--forest-soft)]"
            >
              <span
                className="block h-full bg-[var(--forest)] transition-all duration-75"
                style={{ width: `${chargeLevel}%` }}
              />
            </span>
          )}
        </button>

        {/* Tombol lempar interaktif (>= 44px) */}
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Aksi lemparan"
        >
          <button
            type="button"
            onClick={() => handleToss(1)}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-[11px] border-b-2 border-[var(--forest-press)] bg-[var(--forest)] px-3 text-xs font-bold text-[var(--on-forest)] transition-colors duration-150 hover:bg-[var(--forest-press)] active:translate-y-px sm:flex-initial sm:text-sm motion-reduce:transition-none"
          >
            <Sparkles size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>Lempar 1×</span>
          </button>

          <button
            type="button"
            onClick={() => handleToss(10)}
            className="inline-flex min-h-[44px] items-center justify-center rounded-[11px] border border-[var(--line-strong)] bg-[var(--paper)] px-3 text-xs font-bold text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--forest-soft)] sm:text-sm motion-reduce:transition-none"
          >
            Lempar 10×
          </button>

          <button
            type="button"
            onClick={() => handleToss(50)}
            className="inline-flex min-h-[44px] items-center justify-center rounded-[11px] border border-[var(--line-strong)] bg-[var(--paper)] px-3 text-xs font-bold text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--forest-soft)] sm:text-sm motion-reduce:transition-none"
          >
            Lempar 50×
          </button>

          <button
            type="button"
            onClick={() => resetSimulation()}
            disabled={totalTrials === 0}
            aria-label="Reset simulasi"
            className="ml-auto inline-flex min-h-[44px] items-center justify-center gap-1 rounded-[11px] border border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink-muted)] hover:bg-[var(--paper)] disabled:opacity-45"
          >
            <RotateCcw size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>

        {/* Strip 8 lemparan terakhir */}
        {recentOutcomes.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--line)] pt-2.5 text-[11px]">
            <span className="font-semibold text-[var(--ink-muted)]">8 terakhir:</span>
            {recentOutcomes.map((item, idx) => {
              const hit = summary.eventMeta.matchesOutcome(item);
              return (
                <span
                  key={`rec-${idx}`}
                  className={[
                    'tabular-nums inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-semibold',
                    hit
                      ? 'border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ok)]'
                      : 'border-[var(--line)] bg-[var(--paper)] text-[var(--ink-muted)]',
                  ].join(' ')}
                >
                  {hit ? (
                    <CheckCircle2 size={11} strokeWidth={2} aria-hidden="true" />
                  ) : (
                    <XCircle size={11} strokeWidth={2} aria-hidden="true" />
                  )}
                  <span>{item.displayLabel}</span>
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Grafik distribusi frekuensi relatif vs garis teoretis */}
      <div className="rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-2.5 sm:p-3">
        <svg
          viewBox={`0 0 ${CHART_W} ${CHART_H}`}
          role="img"
          aria-label={`Grafik distribusi ${totalTrials} lemparan dibandingkan peluang teoretis`}
          className="h-auto w-full max-w-full select-none"
        >
          {/* Kisi Y */}
          {[
            { y: chartBars.topY, label: formatIndoNumber(chartBars.topProb, 2) },
            { y: chartBars.midY, label: formatIndoNumber(chartBars.midProb, 2) },
            { y: chartBars.baseY, label: '0' },
          ].map((tick, idx) => (
            <g key={`ptick-${idx}`}>
              <line
                x1={CHART_PAD_L}
                y1={tick.y}
                x2={CHART_W - CHART_PAD_R}
                y2={tick.y}
                stroke="var(--line)"
                strokeWidth={1}
              />
              <text
                x={CHART_PAD_L - 5}
                y={tick.y + 3}
                textAnchor="end"
                fontSize="8.5"
                fill="var(--ink-muted)"
              >
                {tick.label}
              </text>
            </g>
          ))}

          {/* Batang empiris + garis target teoretis per bin */}
          {chartBars.items.map((item) => (
            <g key={item.key}>
              <rect
                x={item.x}
                y={item.barTop}
                width={item.barW}
                height={item.barH}
                rx={3}
                fill="var(--forest)"
                fillOpacity={totalTrials > 0 ? 0.85 : 0.2}
              />
              <line
                x1={item.slotLeft}
                y1={item.theoY}
                x2={item.slotRight}
                y2={item.theoY}
                stroke="var(--berry)"
                strokeWidth={2.2}
                strokeDasharray="4 2"
              />
              <text
                x={item.cx}
                y={CHART_H - 9}
                textAnchor="middle"
                fontSize="9.5"
                fontWeight="600"
                fill="var(--ink-muted)"
              >
                {item.label}
              </text>
            </g>
          ))}
        </svg>

        <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-medium text-[var(--ink-muted)]">
          <span className="inline-flex items-center gap-1.5 text-[var(--ink)]">
            <span
              className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[var(--forest)]"
              aria-hidden="true"
            />
            <span>Frekuensi relatif percobaan</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--berry)]">
            <span
              className="inline-block w-4 border-t-2 border-dashed border-[var(--berry)]"
              aria-hidden="true"
            />
            <span>Target peluang teoretis</span>
          </span>
        </div>
      </div>

      <WidgetLiveTip text={liveTip} />

      {/* Ringkasan statistik & KaTeX */}
      <div
        aria-live="polite"
        className="space-y-2.5 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
          <span className="text-[var(--ink-muted)]">
            Kejadian: <strong className="text-[var(--ink)]">{summary.eventMeta.label}</strong>
          </span>
          <span className="tabular-nums rounded-full border border-[var(--forest)] bg-[var(--forest-soft)] px-3 py-0.5 text-[var(--forest)]">
            N = {summary.totalTrials} percobaan · Sukses = {summary.favorableHits}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="overflow-x-auto overflow-y-hidden rounded-[8px] bg-[var(--paper)] px-2.5 py-1.5 text-sm text-[var(--ink)]">
            <MathFormula latex={summary.theoreticalLatex} />
          </div>
          <div className="overflow-x-auto overflow-y-hidden rounded-[8px] bg-[var(--paper)] px-2.5 py-1.5 text-sm text-[var(--ink)]">
            <MathFormula latex={summary.complementLatex} />
          </div>
          <div className="overflow-x-auto overflow-y-hidden rounded-[8px] bg-[var(--paper)] px-2.5 py-1.5 text-sm text-[var(--ink)]">
            <MathFormula latex={summary.empiricalLatex} />
          </div>
          <div className="overflow-x-auto overflow-y-hidden rounded-[8px] bg-[var(--paper)] px-2.5 py-1.5 text-sm text-[var(--ink)]">
            <MathFormula latex={summary.expectedFreqLatex} />
          </div>
        </div>
      </div>
    </section>
  );
}
