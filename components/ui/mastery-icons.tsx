import type { SVGProps } from 'react';
import {
  MASTERY_LEVEL_META,
  type MasteryDisplayStatus,
  type MasteryLevelCode,
} from '@/lib/mastery/rules';

export type { MasteryLevelCode };
export type MasteryStatus = MasteryDisplayStatus;

export const MASTERY_LEVEL_LABELS: Record<MasteryLevelCode, string> = {
  FND: MASTERY_LEVEL_META.FND.fullLabel,
  APP: MASTERY_LEVEL_META.APP.fullLabel,
  ADV: MASTERY_LEVEL_META.ADV.fullLabel,
  MST: MASTERY_LEVEL_META.MST.fullLabel,
};

const STATUS_NAMES: Record<MasteryStatus, string> = {
  not_started: 'Belum dimulai',
  in_progress: 'Sedang dikerjakan',
  achieved: 'Tercapai',
  locked: 'Terkunci',
};

/**
 * Definisi geometri kanonik 4 bentuk indikator (viewBox 0 0 24 24)
 * agar dapat dipakai ulang oleh komponen UI maupun generator PDF M6.
 */
export const MASTERY_SHAPE_PATHS = {
  FND: {
    kind: 'circle' as const,
    cx: 12,
    cy: 12,
    r: 9,
    halfPath: 'M12 3a9 9 0 0 0 0 18V3Z',
  },
  APP: {
    kind: 'path' as const,
    outlinePath: 'M12 2.5 21.5 12 12 21.5 2.5 12 12 2.5Z',
    halfPath: 'M12 2.5 2.5 12 12 21.5V2.5Z',
  },
  ADV: {
    kind: 'path' as const,
    outlinePath: 'M12 3 21.5 19.5H2.5L12 3Z',
    halfPath: 'M12 3 2.5 19.5H12V3Z',
  },
  MST: {
    kind: 'path' as const,
    outlinePath: 'M12 2 14.9 9.1 22 12 14.9 14.9 12 22 9.1 14.9 2 12 9.1 9.1 12 2Z',
    halfPath: 'M12 2 9.1 9.1 2 12 9.1 14.9 12 22V2Z',
  },
  checkPath: 'm8.7 12.2 2.2 2.2 4.4-4.6',
  lockShacklePath: 'M9.8 11.4V9.9a2.2 2.2 0 1 1 4.4 0v1.5',
} as const;

interface MasteryIconProps extends SVGProps<SVGSVGElement> {
  level: MasteryLevelCode;
  status?: MasteryStatus;
  size?: number;
  reason?: string | null;
}

/**
 * Empat bentuk indikator penguasaan khas Nalamatika (Design.md bagian 3):
 * FND = lingkaran, APP = belah ketupat, ADV = segitiga, MST = bintang empat sudut.
 * Warna tidak pernah menjadi satu-satunya penanda status.
 */
export function MasteryShapeIcon({
  level,
  status = 'achieved',
  size = 22,
  reason,
  className,
  ...props
}: MasteryIconProps) {
  const baseLabel = `${MASTERY_LEVEL_LABELS[level]}: ${STATUS_NAMES[status]}`;
  const ariaLabel = reason ? `${baseLabel} — ${reason}` : baseLabel;

  const isAchieved = status === 'achieved';
  const isInProgress = status === 'in_progress';
  const isLocked = status === 'locked';

  const strokeColor = isLocked ? 'var(--line-strong)' : 'var(--forest)';
  const strokeDasharray = isLocked ? '2.5 2.5' : undefined;
  const fillColor = isAchieved ? 'var(--forest)' : 'transparent';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      role="img"
      aria-label={ariaLabel}
      className={className}
      {...props}
    >
      {level === 'FND' && (
        <>
          <circle
            cx={MASTERY_SHAPE_PATHS.FND.cx}
            cy={MASTERY_SHAPE_PATHS.FND.cy}
            r={MASTERY_SHAPE_PATHS.FND.r}
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth="2"
            strokeDasharray={strokeDasharray}
          />
          {isInProgress && <path d={MASTERY_SHAPE_PATHS.FND.halfPath} fill="var(--forest)" />}
        </>
      )}

      {level === 'APP' && (
        <>
          <path
            d={MASTERY_SHAPE_PATHS.APP.outlinePath}
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth="2"
            strokeLinejoin="round"
            strokeDasharray={strokeDasharray}
          />
          {isInProgress && <path d={MASTERY_SHAPE_PATHS.APP.halfPath} fill="var(--forest)" />}
        </>
      )}

      {level === 'ADV' && (
        <>
          <path
            d={MASTERY_SHAPE_PATHS.ADV.outlinePath}
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth="2"
            strokeLinejoin="round"
            strokeDasharray={strokeDasharray}
          />
          {isInProgress && <path d={MASTERY_SHAPE_PATHS.ADV.halfPath} fill="var(--forest)" />}
        </>
      )}

      {level === 'MST' && (
        <>
          <path
            d={MASTERY_SHAPE_PATHS.MST.outlinePath}
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth="2"
            strokeLinejoin="round"
            strokeDasharray={strokeDasharray}
          />
          {isInProgress && <path d={MASTERY_SHAPE_PATHS.MST.halfPath} fill="var(--forest)" />}
        </>
      )}

      {isAchieved && (
        <path
          d={MASTERY_SHAPE_PATHS.checkPath}
          stroke="var(--on-forest)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {isLocked && (
        <g aria-hidden="true">
          <path
            d={MASTERY_SHAPE_PATHS.lockShacklePath}
            stroke="var(--ink-muted)"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <rect x="8.5" y="11.4" width="7" height="5.4" rx="1.2" fill="var(--ink-muted)" />
        </g>
      )}
    </svg>
  );
}
