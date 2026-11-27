import type { SVGProps } from 'react';

export type MasteryLevelCode = 'FND' | 'APP' | 'ADV' | 'MST';
export type MasteryStatus = 'not_started' | 'in_progress' | 'achieved' | 'locked';

const LEVEL_NAMES: Record<MasteryLevelCode, string> = {
  FND: 'Foundation · Dasar',
  APP: 'Application · Penerapan',
  ADV: 'Advanced · Lanjutan',
  MST: 'Mastery · Penguasaan',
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
  className,
  ...props
}: MasteryIconProps) {
  const ariaLabel = `${LEVEL_NAMES[level]}: ${STATUS_NAMES[status]}`;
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
            cx="12"
            cy="12"
            r="9"
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth="2"
            strokeDasharray={strokeDasharray}
          />
          {isInProgress && <path d="M12 3a9 9 0 0 0 0 18V3Z" fill="var(--forest)" />}
        </>
      )}

      {level === 'APP' && (
        <>
          <path
            d="M12 2.5 21.5 12 12 21.5 2.5 12 12 2.5Z"
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth="2"
            strokeLinejoin="round"
            strokeDasharray={strokeDasharray}
          />
          {isInProgress && <path d="M12 2.5 2.5 12 12 21.5V2.5Z" fill="var(--forest)" />}
        </>
      )}

      {level === 'ADV' && (
        <>
          <path
            d="M12 3 21.5 19.5H2.5L12 3Z"
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth="2"
            strokeLinejoin="round"
            strokeDasharray={strokeDasharray}
          />
          {isInProgress && <path d="M12 3 2.5 19.5H12V3Z" fill="var(--forest)" />}
        </>
      )}

      {level === 'MST' && (
        <>
          <path
            d="M12 2 14.9 9.1 22 12 14.9 14.9 12 22 9.1 14.9 2 12 9.1 9.1 12 2Z"
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth="2"
            strokeLinejoin="round"
            strokeDasharray={strokeDasharray}
          />
          {isInProgress && <path d="M12 2 9.1 9.1 2 12 9.1 14.9 12 22V2Z" fill="var(--forest)" />}
        </>
      )}

      {isAchieved && (
        <path
          d="m8.7 12.2 2.2 2.2 4.4-4.6"
          stroke="var(--on-forest)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}
