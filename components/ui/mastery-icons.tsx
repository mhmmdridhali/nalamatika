import type { SVGProps } from 'react';
import {
  MASTERY_LEVEL_META,
  type MasteryDisplayStatus,
  type MasteryLevelCode,
} from '@/lib/mastery/rules';
import { MASTERY_SHAPE_PATHS } from '@/lib/mastery/shapes';

export type { MasteryLevelCode };
export type MasteryStatus = MasteryDisplayStatus;
export { MASTERY_SHAPE_PATHS };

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
