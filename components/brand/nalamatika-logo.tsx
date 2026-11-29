export interface NalamatikaLogoProps {
  size?: 'sm' | 'md' | 'lg';
  dualTone?: boolean;
  showWordmark?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: { icon: 28, text: 'text-lg' },
  md: { icon: 34, text: 'text-xl' },
  lg: { icon: 42, text: 'text-2xl' },
} as const;

/**
 * Identitas logo resmi Nalamatika: lencana π hijau dengan aksen kacamata emas Nala
 * dan wordmark dual-tone opsional "NalaMatika".
 */
export function NalamatikaLogo({
  size = 'md',
  dualTone = true,
  showWordmark = true,
  className = '',
}: NalamatikaLogoProps) {
  const { icon, text } = SIZE_MAP[size];

  return (
    <span
      className={['inline-flex items-center gap-2.5 select-none', className]
        .filter(Boolean)
        .join(' ')}
    >
      <svg
        width={icon}
        height={icon}
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
        className="shrink-0 transition-transform duration-200 ease-[var(--ease-out)] group-hover:scale-[1.04]"
      >
        {/* Lencana dasar hijau hutan resmi Nala (#2F6F57) */}
        <rect
          x="2"
          y="3"
          width="32"
          height="30"
          rx="10"
          fill="#2F6F57"
          stroke="#1B2620"
          strokeWidth="1.5"
        />
        {/* Kacamata emas ikonik Nala (#FFCA28) di atas huruf π */}
        <circle cx="14.2" cy="11.2" r="3.4" fill="#FFFFFF" stroke="#FFCA28" strokeWidth="1.8" />
        <circle cx="21.8" cy="11.2" r="3.4" fill="#FFFFFF" stroke="#FFCA28" strokeWidth="1.8" />
        <circle cx="14.6" cy="11.2" r="1.35" fill="#1B2620" />
        <circle cx="21.4" cy="11.2" r="1.35" fill="#1B2620" />
        <path d="M17.5 11.2H18.5" stroke="#FFCA28" strokeWidth="1.6" strokeLinecap="round" />

        {/* Simbol π bersih */}
        <path
          d="M9.5 17.5C11.5 16.5 14 16.5 25.5 16.5"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path d="M14.5 16.8L13.3 26.5" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" />
        <path
          d="M21.2 16.8V24.2C21.2 25.8 22.3 26.6 24.2 26.2"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      </svg>

      {showWordmark && (
        <span
          className={[
            'font-display font-extrabold tracking-tight whitespace-nowrap leading-none',
            text,
          ].join(' ')}
        >
          {dualTone ? (
            <>
              <span className="text-[var(--ink)]">Nala</span>
              <span className="text-[var(--forest)]">Matika</span>
            </>
          ) : (
            <span className="text-[var(--ink)]">Nalamatika</span>
          )}
        </span>
      )}
    </span>
  );
}
