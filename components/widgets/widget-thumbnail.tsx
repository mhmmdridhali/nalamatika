'use client';

/**
 * Miniatur SVG dekoratif untuk setiap widget terdaftar agar guru dapat langsung
 * mengenali bentuk visual widget di galeri pemilih blok TipTap.
 */
export function WidgetThumbnail({
  widgetKey,
  className = '',
}: {
  widgetKey: string;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={[
        'overflow-hidden rounded-[8px] border border-[var(--line)] bg-[var(--surface)]',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <svg viewBox="0 0 120 68" className="block h-full w-full select-none">
        {renderThumbnailGraphic(widgetKey)}
      </svg>
    </div>
  );
}

function renderThumbnailGraphic(widgetKey: string) {
  switch (widgetKey) {
    case 'exponent-growth-explorer':
      return (
        <>
          <line x1="12" y1="54" x2="108" y2="54" stroke="var(--line-strong)" strokeWidth="1.2" />
          <line x1="46" y1="10" x2="46" y2="58" stroke="var(--line-strong)" strokeWidth="1.2" />
          <path
            d="M 16 52 Q 52 50 74 34 T 104 12"
            fill="none"
            stroke="var(--forest)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle
            cx="84"
            cy="27"
            r="4"
            fill="var(--berry)"
            stroke="var(--surface)"
            strokeWidth="1.5"
          />
        </>
      );

    case 'exponent-log-bridge':
      return (
        <>
          <rect
            x="10"
            y="14"
            width="42"
            height="40"
            rx="6"
            fill="var(--paper)"
            stroke="var(--line-strong)"
            strokeWidth="1.2"
          />
          <rect
            x="68"
            y="14"
            width="42"
            height="40"
            rx="6"
            fill="var(--forest-soft)"
            stroke="var(--forest)"
            strokeWidth="1.4"
          />
          <text x="31" y="38" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--ink)">
            aᶜ
          </text>
          <text
            x="89"
            y="38"
            textAnchor="middle"
            fontSize="12"
            fontWeight="700"
            fill="var(--forest)"
          >
            ᵃlog b
          </text>
          <path d="M 55 34 L 65 34" stroke="var(--berry)" strokeWidth="2" strokeLinecap="round" />
          <polygon points="65,34 61,31 61,37" fill="var(--berry)" />
        </>
      );

    case 'logarithm-inverse-explorer':
      return (
        <>
          <line x1="14" y1="54" x2="106" y2="54" stroke="var(--line)" strokeWidth="1.2" />
          <line x1="28" y1="10" x2="28" y2="58" stroke="var(--line)" strokeWidth="1.2" />
          <line
            x1="20"
            y1="58"
            x2="96"
            y2="10"
            stroke="var(--ink-muted)"
            strokeWidth="1.2"
            strokeDasharray="3 3"
          />
          <path d="M 18 50 Q 44 46 64 14" fill="none" stroke="var(--forest)" strokeWidth="2.2" />
          <path d="M 32 58 Q 48 34 100 18" fill="none" stroke="var(--berry)" strokeWidth="2.2" />
        </>
      );

    case 'exponent-division-tree':
      return (
        <>
          <line x1="60" y1="14" x2="36" y2="34" stroke="var(--line-strong)" strokeWidth="1.4" />
          <line x1="60" y1="14" x2="84" y2="34" stroke="var(--line-strong)" strokeWidth="1.4" />
          <line x1="36" y1="34" x2="24" y2="54" stroke="var(--line-strong)" strokeWidth="1.4" />
          <line x1="36" y1="34" x2="48" y2="54" stroke="var(--line-strong)" strokeWidth="1.4" />
          <line x1="84" y1="34" x2="72" y2="54" stroke="var(--line-strong)" strokeWidth="1.4" />
          <line x1="84" y1="34" x2="96" y2="54" stroke="var(--line-strong)" strokeWidth="1.4" />
          <circle cx="60" cy="14" r="4.5" fill="var(--forest)" />
          <circle cx="36" cy="34" r="4.5" fill="var(--forest)" />
          <circle cx="84" cy="34" r="4.5" fill="var(--forest)" />
          <circle cx="24" cy="54" r="4" fill="var(--berry)" />
          <circle cx="48" cy="54" r="4" fill="var(--berry)" />
          <circle cx="72" cy="54" r="4" fill="var(--berry)" />
          <circle cx="96" cy="54" r="4" fill="var(--berry)" />
        </>
      );

    case 'sequence-series-explorer':
      return (
        <>
          <line x1="12" y1="56" x2="108" y2="56" stroke="var(--line-strong)" strokeWidth="1.3" />
          <rect x="18" y="44" width="12" height="12" rx="2" fill="var(--forest)" />
          <rect x="35" y="36" width="12" height="20" rx="2" fill="var(--forest)" />
          <rect x="52" y="28" width="12" height="28" rx="2" fill="var(--forest)" />
          <rect x="69" y="20" width="12" height="36" rx="2" fill="var(--forest)" />
          <rect x="86" y="12" width="12" height="44" rx="2" fill="var(--berry)" />
        </>
      );

    case 'inequality-numberline-explorer':
      return (
        <>
          <line x1="14" y1="40" x2="106" y2="40" stroke="var(--line-strong)" strokeWidth="1.6" />
          <line
            x1="40"
            y1="40"
            x2="102"
            y2="40"
            stroke="var(--forest)"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <polygon points="108,40 100,36 100,44" fill="var(--forest)" />
          <circle
            cx="40"
            cy="40"
            r="5"
            fill="var(--surface)"
            stroke="var(--forest)"
            strokeWidth="2.2"
          />
          <line
            x1="72"
            y1="20"
            x2="72"
            y2="34"
            stroke="var(--ok)"
            strokeWidth="1.5"
            strokeDasharray="2 2"
          />
          <polygon points="68,16 76,16 72,22" fill="var(--ok)" />
        </>
      );

    case 'linear-system-region-explorer':
      return (
        <>
          <line x1="12" y1="36" x2="108" y2="36" stroke="var(--line)" strokeWidth="1" />
          <line x1="52" y1="8" x2="52" y2="60" stroke="var(--line)" strokeWidth="1" />
          <polygon points="52,36 52,16 84,36" fill="var(--forest)" fillOpacity="0.28" />
          <line x1="22" y1="12" x2="98" y2="50" stroke="var(--forest)" strokeWidth="2" />
          <line
            x1="26"
            y1="54"
            x2="96"
            y2="14"
            stroke="var(--berry)"
            strokeWidth="2"
            strokeDasharray="4 2"
          />
          <circle
            cx="63"
            cy="33"
            r="3.5"
            fill="var(--gold)"
            stroke="var(--ink)"
            strokeWidth="1.2"
          />
        </>
      );

    case 'trigonometry-unit-circle':
      return (
        <>
          <line x1="18" y1="34" x2="102" y2="34" stroke="var(--line)" strokeWidth="1.1" />
          <line x1="60" y1="8" x2="60" y2="60" stroke="var(--line)" strokeWidth="1.1" />
          <circle
            cx="60"
            cy="34"
            r="22"
            fill="none"
            stroke="var(--line-strong)"
            strokeWidth="1.4"
          />
          <line x1="60" y1="34" x2="77" y2="34" stroke="var(--forest)" strokeWidth="2.4" />
          <line x1="77" y1="34" x2="77" y2="20" stroke="var(--berry)" strokeWidth="2.4" />
          <line x1="60" y1="34" x2="77" y2="20" stroke="var(--ink)" strokeWidth="1.8" />
          <circle
            cx="77"
            cy="20"
            r="3.5"
            fill="var(--berry)"
            stroke="var(--surface)"
            strokeWidth="1.2"
          />
        </>
      );

    case 'function-mapping-explorer':
      return (
        <>
          <rect
            x="16"
            y="10"
            width="24"
            height="48"
            rx="12"
            fill="var(--paper)"
            stroke="var(--line-strong)"
            strokeWidth="1.2"
          />
          <rect
            x="80"
            y="10"
            width="24"
            height="48"
            rx="12"
            fill="var(--paper)"
            stroke="var(--line-strong)"
            strokeWidth="1.2"
          />
          <line x1="31" y1="22" x2="86" y2="22" stroke="var(--forest)" strokeWidth="2" />
          <line x1="31" y1="34" x2="86" y2="46" stroke="var(--forest)" strokeWidth="2" />
          <line x1="31" y1="46" x2="86" y2="34" stroke="var(--berry)" strokeWidth="2" />
          <circle cx="28" cy="22" r="3" fill="var(--forest)" />
          <circle cx="28" cy="34" r="3" fill="var(--forest)" />
          <circle cx="28" cy="46" r="3" fill="var(--forest)" />
          <circle cx="92" cy="22" r="3" fill="var(--berry)" />
          <circle cx="92" cy="34" r="3" fill="var(--berry)" />
          <circle cx="92" cy="46" r="3" fill="var(--berry)" />
        </>
      );

    case 'quadratic-parabola-explorer':
      return (
        <>
          <line x1="14" y1="46" x2="106" y2="46" stroke="var(--line-strong)" strokeWidth="1.2" />
          <line x1="60" y1="10" x2="60" y2="58" stroke="var(--line)" strokeWidth="1.1" />
          <path
            d="M 24 14 Q 60 64 96 14"
            fill="none"
            stroke="var(--forest)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle
            cx="60"
            cy="39"
            r="3.6"
            fill="var(--berry)"
            stroke="var(--surface)"
            strokeWidth="1.2"
          />
          <circle cx="38" cy="46" r="3" fill="var(--gold)" stroke="var(--ink)" strokeWidth="1" />
          <circle cx="82" cy="46" r="3" fill="var(--gold)" stroke="var(--ink)" strokeWidth="1" />
        </>
      );

    case 'statistics-distribution-explorer':
      return (
        <>
          <line x1="14" y1="54" x2="106" y2="54" stroke="var(--line-strong)" strokeWidth="1.2" />
          <line x1="22" y1="42" x2="98" y2="42" stroke="var(--ink)" strokeWidth="1.5" />
          <rect
            x="40"
            y="34"
            width="38"
            height="16"
            rx="3"
            fill="var(--forest-soft)"
            stroke="var(--forest)"
            strokeWidth="1.8"
          />
          <line x1="58" y1="34" x2="58" y2="50" stroke="var(--forest)" strokeWidth="2.2" />
          <circle cx="42" cy="22" r="3" fill="var(--forest)" />
          <circle cx="54" cy="22" r="3" fill="var(--forest)" />
          <circle cx="54" cy="14" r="3" fill="var(--forest)" />
          <circle cx="66" cy="22" r="3" fill="var(--forest)" />
          <circle cx="96" cy="22" r="3" fill="var(--berry)" />
        </>
      );

    case 'probability-simulator-explorer':
      return (
        <>
          <rect
            x="16"
            y="14"
            width="34"
            height="34"
            rx="7"
            fill="var(--surface)"
            stroke="var(--line-strong)"
            strokeWidth="1.8"
          />
          <circle cx="26" cy="24" r="2.8" fill="var(--ink)" />
          <circle cx="33" cy="31" r="2.8" fill="var(--berry)" />
          <circle cx="40" cy="38" r="2.8" fill="var(--ink)" />
          <circle cx="78" cy="31" r="17" fill="var(--gold)" stroke="var(--ink)" strokeWidth="1.8" />
          <text
            x="78"
            y="36"
            textAnchor="middle"
            fontSize="14"
            fontWeight="800"
            fill="var(--on-gold)"
          >
            A
          </text>
          <rect x="20" y="54" width="16" height="6" rx="2" fill="var(--forest)" />
          <rect x="42" y="52" width="16" height="8" rx="2" fill="var(--forest)" />
          <rect x="64" y="54" width="16" height="6" rx="2" fill="var(--berry)" />
        </>
      );

    default:
      return <rect x="24" y="18" width="72" height="32" rx="6" fill="var(--forest-soft)" />;
  }
}
