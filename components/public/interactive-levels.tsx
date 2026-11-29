'use client';

import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { MasteryShapeIcon, type MasteryLevelCode } from '@/components/ui/mastery-icons';

interface LevelStage {
  code: MasteryLevelCode;
  levelNum: 1 | 2 | 3 | 4;
  title: string;
  sub: string;
  description: string;
  focusGoal: string;
  unlockHint: string;
  x: number;
  y: number;
  barActiveClass: string;
  titleColorClass: string;
  nodeFill: string;
  badgeClass: string;
}

const LEVEL_STAGES: readonly [LevelStage, LevelStage, LevelStage, LevelStage] = [
  {
    code: 'FND',
    levelNum: 1,
    title: 'Level 1',
    sub: 'Dasar',
    description: 'Mengenal arti konsep, aturan hitung, dan contoh paling sederhana.',
    focusGoal: 'Fokus: paham konsep inti & notasi dasar.',
    unlockHint: 'Terbuka langsung di setiap bab',
    x: 56,
    y: 176,
    barActiveClass: 'border-[var(--lvl-1-border)] bg-[var(--lvl-1-bg)] shadow-[var(--shadow-sm)]',
    titleColorClass: 'text-[var(--lvl-1-fg)]',
    nodeFill: 'var(--forest)',
    badgeClass: 'bg-[var(--surface)] text-[var(--lvl-1-fg)] border-[var(--lvl-1-border)]',
  },
  {
    code: 'APP',
    levelNum: 2,
    title: 'Level 2',
    sub: 'Penerapan',
    description: 'Memakai rumus pada soal cerita sehari-hari, tabel, dan grafik.',
    focusGoal: 'Fokus: menerapkan konsep ke soal kontekstual.',
    unlockHint: 'Terbuka setelah Level 1 mencapai skor ≥ 70%',
    x: 156,
    y: 132,
    barActiveClass: 'border-[var(--lvl-2-border)] bg-[var(--lvl-2-bg)] shadow-[var(--shadow-sm)]',
    titleColorClass: 'text-[var(--lvl-2-fg)]',
    nodeFill: 'var(--gold)',
    badgeClass: 'bg-[var(--surface)] text-[var(--lvl-2-fg)] border-[var(--lvl-2-border)]',
  },
  {
    code: 'ADV',
    levelNum: 3,
    title: 'Level 3',
    sub: 'Lanjutan',
    description: 'Menghubungkan beberapa langkah hitung dengan strategi yang pas.',
    focusGoal: 'Fokus: penalaran beberapa langkah berurutan.',
    unlockHint: 'Terbuka setelah Level 2 mencapai skor ≥ 70%',
    x: 260,
    y: 84,
    barActiveClass: 'border-[var(--lvl-3-border)] bg-[var(--lvl-3-bg)] shadow-[var(--shadow-sm)]',
    titleColorClass: 'text-[var(--lvl-3-fg)]',
    nodeFill: 'var(--forest)',
    badgeClass: 'bg-[var(--surface)] text-[var(--lvl-3-fg)] border-[var(--lvl-3-border)]',
  },
  {
    code: 'MST',
    levelNum: 4,
    title: 'Level 4',
    sub: 'Mahir',
    description: 'Menyelesaikan soal penalaran dan tantangan gabungan antar topik.',
    focusGoal: 'Fokus: pemodelan terbuka & lintas topik.',
    unlockHint: 'Terbuka setelah Level 3 mencapai skor ≥ 70%',
    x: 364,
    y: 38,
    barActiveClass: 'border-[var(--lvl-4-border)] bg-[var(--lvl-4-bg)] shadow-[var(--shadow-sm)]',
    titleColorClass: 'text-[var(--lvl-4-fg)]',
    nodeFill: 'var(--berry)',
    badgeClass: 'bg-[var(--surface)] text-[var(--lvl-4-fg)] border-[var(--lvl-4-border)]',
  },
];

const CURVE_SEGMENTS = [
  'M 56 176 C 102 176, 114 132, 156 132',
  'M 156 132 C 204 132, 218 84, 260 84',
  'M 260 84 C 308 84, 324 38, 364 38',
] as const;

function renderCurveNodeShape(stage: LevelStage, isActive: boolean, isReached: boolean) {
  const fill = isReached ? stage.nodeFill : 'var(--surface)';
  const stroke = isReached
    ? stage.code === 'APP'
      ? 'var(--on-gold)'
      : stage.nodeFill
    : 'var(--line-strong)';

  switch (stage.code) {
    case 'FND':
      return (
        <circle
          cx={stage.x}
          cy={stage.y}
          r={isActive ? 12 : 9.5}
          fill={fill}
          stroke={stroke}
          strokeWidth="2.5"
        />
      );
    case 'APP': {
      const r = isActive ? 13 : 10.5;
      return (
        <path
          d={`M ${stage.x} ${stage.y - r} L ${stage.x + r} ${stage.y} L ${stage.x} ${stage.y + r} L ${stage.x - r} ${stage.y} Z`}
          fill={fill}
          stroke={stroke}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      );
    }
    case 'ADV': {
      const w = isActive ? 13 : 10.5;
      const hTop = isActive ? 13 : 10.5;
      const hBot = isActive ? 10 : 8;
      return (
        <path
          d={`M ${stage.x} ${stage.y - hTop} L ${stage.x + w} ${stage.y + hBot} H ${stage.x - w} Z`}
          fill={fill}
          stroke={stroke}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      );
    }
    case 'MST': {
      const rOut = isActive ? 14.5 : 11.5;
      const rIn = isActive ? 5.2 : 4;
      return (
        <path
          d={`M ${stage.x} ${stage.y - rOut} L ${stage.x + rIn} ${stage.y - rIn} L ${stage.x + rOut} ${stage.y} L ${stage.x + rIn} ${stage.y + rIn} L ${stage.x} ${stage.y + rOut} L ${stage.x - rIn} ${stage.y + rIn} L ${stage.x - rOut} ${stage.y} L ${stage.x - rIn} ${stage.y - rIn} Z`}
          fill={fill}
          stroke={stroke}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      );
    }
  }
}

/**
 * Seksi 4 Level Penguasaan interaktif:
 * Kiri: 4 stacked bars yang merespons hover/fokus/klik.
 * Kanan: ilustrasi kurva penguasaan SVG yang bergerak sinkron mengikuti level aktif.
 */
export function InteractiveLevels() {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeStage = LEVEL_STAGES[activeIndex] ?? LEVEL_STAGES[0];

  return (
    <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12 lg:gap-8">
      {/* Kolom Kiri: 4 Stacked Interactive Level Bars */}
      <div
        className="flex flex-col justify-between gap-3 lg:col-span-6"
        role="tablist"
        aria-label="Pilih level penguasaan"
      >
        {LEVEL_STAGES.map((stage, idx) => {
          const isActive = idx === activeIndex;
          return (
            <button
              key={stage.code}
              type="button"
              role="tab"
              aria-selected={isActive}
              onMouseEnter={() => setActiveIndex(idx)}
              onFocus={() => setActiveIndex(idx)}
              onClick={() => setActiveIndex(idx)}
              className={[
                'group flex w-full items-center gap-4 rounded-[18px] border px-4 py-3.5 text-left transition-all duration-200 ease-[var(--ease-out)] sm:px-5',
                isActive
                  ? `${stage.barActiveClass} translate-x-1`
                  : 'border-[var(--line)] bg-[var(--surface)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-soft)]',
              ].join(' ')}
            >
              <div className="shrink-0 transition-transform duration-200 group-hover:scale-105">
                <MasteryShapeIcon
                  level={stage.code}
                  status={idx <= activeIndex ? 'achieved' : 'not_started'}
                  size={28}
                />
              </div>

              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={[
                      'font-display text-base font-bold sm:text-lg',
                      isActive ? stage.titleColorClass : 'text-[var(--ink)]',
                    ].join(' ')}
                  >
                    {stage.title} · {stage.sub}
                  </span>
                </div>
                <p className="text-sm leading-snug text-[var(--ink-muted)]">{stage.description}</p>
              </div>

              <ChevronRight
                size={18}
                strokeWidth={2}
                aria-hidden="true"
                className={[
                  'shrink-0 transition-all duration-200',
                  isActive
                    ? 'translate-x-0.5 text-[var(--forest)] opacity-100'
                    : 'text-[var(--ink-muted)] opacity-40 group-hover:translate-x-0.5 group-hover:opacity-80',
                ].join(' ')}
              />
            </button>
          );
        })}
      </div>

      {/* Kolom Kanan: Ilustrasi Kurva Penguasaan Sinkron (tinggi statis & simetris) */}
      <div className="lg:col-span-6">
        <div className="flex h-full flex-col justify-between rounded-[24px] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-md)] sm:p-6">
          <div className="flex items-center justify-between gap-2 pb-4">
            <span
              className={[
                'inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold whitespace-nowrap',
                activeStage.badgeClass,
              ].join(' ')}
            >
              {activeStage.title} · {activeStage.sub}
            </span>
            <span className="truncate text-xs font-medium text-[var(--ink-muted)]">
              Skor minimal 70% untuk naik level
            </span>
          </div>

          <div className="bg-graph-paper flex flex-1 items-center rounded-[18px] border border-[var(--line)] px-3 py-4 sm:px-5 sm:py-5">
            <svg
              viewBox="0 0 420 220"
              fill="none"
              role="img"
              aria-label={`Kurva penguasaan menyorot ${activeStage.title} ${activeStage.sub}`}
              className="h-auto w-full overflow-visible"
            >
              {/* Sumbu koordinat halus */}
              <line
                x1="28"
                y1="196"
                x2="394"
                y2="196"
                stroke="var(--line-strong)"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <line
                x1="28"
                y1="20"
                x2="28"
                y2="196"
                stroke="var(--line-strong)"
                strokeWidth="1.5"
                strokeLinecap="round"
              />

              {/* Garis panduan putus-putus penuh */}
              <path
                d="M 56 176 C 102 176, 114 132, 156 132 C 204 132, 218 84, 260 84 C 308 84, 324 38, 364 38"
                stroke="var(--line-strong)"
                strokeWidth="2.5"
                strokeDasharray="6 6"
                strokeLinecap="round"
                opacity="0.45"
              />

              {/* Segmen progres aktif yang menggambar mulus hingga level terpilih */}
              {CURVE_SEGMENTS.map((d, segIdx) => {
                const isDrawn = activeIndex >= segIdx + 1;
                return (
                  <path
                    key={d}
                    d={d}
                    pathLength={100}
                    stroke="var(--forest)"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={100}
                    strokeDashoffset={isDrawn ? 0 : 100}
                    style={{
                      transition: 'stroke-dashoffset 450ms var(--ease-out)',
                    }}
                  />
                );
              })}

              {/* Garis proyeksi halus dari node aktif ke sumbu */}
              <line
                x1={activeStage.x}
                y1={activeStage.y}
                x2={activeStage.x}
                y2={196}
                stroke="var(--forest)"
                strokeWidth="1.5"
                strokeDasharray="3 4"
                opacity="0.5"
                style={{ transition: 'all 320ms var(--ease-out)' }}
              />

              {/* Cincin sorotan aktif */}
              <circle
                cx={activeStage.x}
                cy={activeStage.y}
                r="22"
                fill="var(--forest-soft)"
                fillOpacity="0.6"
                stroke="var(--forest)"
                strokeWidth="1.5"
                strokeOpacity="0.45"
                style={{ transition: 'cx 320ms var(--ease-out), cy 320ms var(--ease-out)' }}
              />

              {/* 4 Simpul Level interaktif di dalam kurva */}
              {LEVEL_STAGES.map((stage, idx) => {
                const isActive = idx === activeIndex;
                const isReached = idx <= activeIndex;

                return (
                  <g
                    key={stage.code}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => setActiveIndex(idx)}
                    className="cursor-pointer"
                  >
                    <g
                      style={{
                        transformOrigin: `${stage.x}px ${stage.y}px`,
                        transition: 'transform 250ms var(--ease-out)',
                      }}
                    >
                      {renderCurveNodeShape(stage, isActive, isReached)}
                    </g>
                    <text
                      x={stage.x}
                      y={212}
                      textAnchor="middle"
                      fill={isActive ? 'var(--forest)' : 'var(--ink-muted)'}
                      fontSize="11.5"
                      fontWeight={isActive ? '800' : '600'}
                      fontFamily="var(--font-body), sans-serif"
                    >
                      {stage.title}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
