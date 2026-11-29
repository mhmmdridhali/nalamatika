export type NalaMood =
  | 'standing'
  | 'happy'
  | 'thinking'
  | 'wow'
  | 'teaching'
  | 'excited'
  | 'confused'
  | 'sad'
  | 'sleepy'
  | 'idea'
  | 'working'
  | 'love'
  | 'approve'
  | 'laughing'
  | 'bye';

export interface NalaMascotProps {
  mood?: NalaMood;
  size?: number;
  animated?: boolean;
  interactive?: boolean;
  pupilOffset?: { x: number; y: number };
  label?: string;
  className?: string;
}

const OUTLINE = '#1B2620';
const BODY_FILL = '#2F6F57';
const BODY_SHADE = '#255B47';
const GOLD_FRAME = '#FFCA28';
const BLUSH = '#F28B82';

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function renderEyes(mood: NalaMood, animated: boolean, pupilOffset?: { x: number; y: number }) {
  if (mood === 'sleepy') {
    return (
      <g>
        <circle cx="48" cy="40" r="10.5" fill={BODY_FILL} stroke={OUTLINE} strokeWidth="2.2" />
        <circle cx="72" cy="40" r="10.5" fill={BODY_FILL} stroke={OUTLINE} strokeWidth="2.2" />
        <path
          d="M41.5 41.5C44.5 44.5 51.5 44.5 54.5 41.5"
          stroke={OUTLINE}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M65.5 41.5C68.5 44.5 75.5 44.5 78.5 41.5"
          stroke={OUTLINE}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </g>
    );
  }

  if (mood === 'laughing') {
    return (
      <g>
        <circle cx="48" cy="40" r="10.5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
        <circle cx="72" cy="40" r="10.5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
        <path
          d="M43 41.5C45 36.5 51 36.5 53 41.5"
          stroke={OUTLINE}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M67 41.5C69 36.5 75 36.5 77 41.5"
          stroke={OUTLINE}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </g>
    );
  }

  if (mood === 'excited') {
    return (
      <g>
        <circle cx="48" cy="40" r="10.5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
        <circle cx="72" cy="40" r="10.5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
        <path
          d="M48 33.2L50 37.5L54.7 38.1L51.3 41.3L52.2 46L48 43.7L43.8 46L44.7 41.3L41.3 38.1L46 37.5Z"
          fill={GOLD_FRAME}
          stroke={OUTLINE}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M72 33.2L74 37.5L78.7 38.1L75.3 41.3L76.2 46L72 43.7L67.8 46L68.7 41.3L65.3 38.1L70 37.5Z"
          fill={GOLD_FRAME}
          stroke={OUTLINE}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </g>
    );
  }

  if (mood === 'love') {
    return (
      <g>
        <circle cx="48" cy="40" r="10.5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
        <circle cx="72" cy="40" r="10.5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
        <path
          d="M48 45.2C48 45.2 42.5 41.7 42.5 38.2C42.5 36.4 44 35.1 45.6 35.1C46.7 35.1 47.6 35.7 48 36.6C48.4 35.7 49.3 35.1 50.4 35.1C52 35.1 53.5 36.4 53.5 38.2C53.5 41.7 48 45.2 48 45.2Z"
          fill="#E55B5B"
          stroke={OUTLINE}
          strokeWidth="1.2"
        />
        <path
          d="M72 45.2C72 45.2 66.5 41.7 66.5 38.2C66.5 36.4 68 35.1 69.6 35.1C70.7 35.1 71.6 35.7 72 36.6C72.4 35.7 73.3 35.1 74.4 35.1C76 35.1 77.5 36.4 77.5 38.2C77.5 41.7 72 45.2 72 45.2Z"
          fill="#E55B5B"
          stroke={OUTLINE}
          strokeWidth="1.2"
        />
      </g>
    );
  }

  const blinkClass = animated ? 'animate-nala-blink' : '';
  const hasPointerTrack = Boolean(pupilOffset);
  const pupilShiftY = hasPointerTrack
    ? clamp(pupilOffset?.y ?? 0, -2.5, 2.5)
    : mood === 'thinking'
      ? -1.5
      : mood === 'sad'
        ? 1.5
        : 0;
  const pupilShiftX = hasPointerTrack
    ? clamp(pupilOffset?.x ?? 0, -3.2, 3.2)
    : mood === 'thinking' || mood === 'confused'
      ? 1.2
      : 0;

  const leftBaseX = hasPointerTrack ? 48 : 49;
  const rightBaseX = hasPointerTrack ? 72 : 71;

  return (
    <g>
      <circle cx="48" cy="40" r="10.5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
      <circle cx="72" cy="40" r="10.5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />

      <g className={blinkClass}>
        <circle cx={leftBaseX + pupilShiftX} cy={40.5 + pupilShiftY} r="4.9" fill={OUTLINE} />
        <circle cx={leftBaseX - 1.8 + pupilShiftX} cy={38.2 + pupilShiftY} r="1.7" fill="#FFFFFF" />

        {mood === 'bye' ? (
          <path
            d="M67 41.5C69 37 75 37 77 41.5"
            stroke={OUTLINE}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        ) : (
          <>
            <circle cx={rightBaseX + pupilShiftX} cy={40.5 + pupilShiftY} r="4.9" fill={OUTLINE} />
            <circle
              cx={rightBaseX - 1.8 + pupilShiftX}
              cy={38.2 + pupilShiftY}
              r="1.7"
              fill="#FFFFFF"
            />
          </>
        )}
      </g>

      {mood === 'sad' && (
        <g>
          <path d="M40 31.5L54 34" stroke={OUTLINE} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M80 31.5L66 34" stroke={OUTLINE} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M41 48C39.5 51.5 39.5 53.5 41 53.5C42.5 53.5 42.5 51.5 41 48Z" fill="#7CC4F8" />
          <path d="M79 48C77.5 51.5 77.5 53.5 79 53.5C80.5 53.5 80.5 51.5 79 48Z" fill="#7CC4F8" />
        </g>
      )}
    </g>
  );
}

function renderMouth(mood: NalaMood) {
  switch (mood) {
    case 'sad':
    case 'confused':
      return (
        <path
          d="M55.5 60C58 57.5 62 57.5 64.5 60"
          stroke={OUTLINE}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      );
    case 'thinking':
      return <path d="M56.5 59.5H63.5" stroke={OUTLINE} strokeWidth="2.2" strokeLinecap="round" />;
    case 'wow':
      return <ellipse cx="60" cy="59.5" rx="3.4" ry="4.4" fill={OUTLINE} />;
    case 'sleepy':
      return <ellipse cx="60" cy="59.5" rx="2.6" ry="3.2" fill={OUTLINE} />;
    case 'excited':
    case 'laughing':
      return (
        <g>
          <path d="M53.5 56.5H66.5C66 62.5 54 62.5 53.5 56.5Z" fill={OUTLINE} />
          <path
            d="M56.5 60C58.5 58.7 61.5 58.7 63.5 60"
            stroke="#F28B82"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      );
    default:
      return (
        <g>
          <path d="M55 57.2H65C64.4 61.8 55.6 61.8 55 57.2Z" fill={OUTLINE} />
          <path
            d="M57.5 59.8C59 58.8 61 58.8 62.5 59.8"
            stroke="#F28B82"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </g>
      );
  }
}

function renderHandsAndProps(mood: NalaMood, animated: boolean) {
  const waveClass = animated ? 'animate-nala-wave' : '';

  if (mood === 'thinking') {
    return (
      <g>
        {/* Tangan kanan menyentuh dagu */}
        <path
          d="M40 72C33 74 34 64 46 62"
          stroke={BODY_FILL}
          strokeWidth="5.2"
          strokeLinecap="round"
        />
        <path
          d="M40 72C33 74 34 64 46 62"
          stroke={OUTLINE}
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="48" cy="62" r="5.5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
        {/* Tangan kiri di pinggul */}
        <path
          d="M77 72C88 73 91 81 84 85"
          stroke={BODY_FILL}
          strokeWidth="5.2"
          strokeLinecap="round"
        />
        <path
          d="M77 72C88 73 91 81 84 85"
          stroke={OUTLINE}
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="84" cy="86" r="5.5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
        {/* Tanda tanya mengambang */}
        <text x="90" y="34" fill={OUTLINE} fontSize="20" fontWeight="800" fontFamily="sans-serif">
          ?
        </text>
      </g>
    );
  }

  if (mood === 'confused') {
    return (
      <g>
        {/* Tangan kanan menggaruk kacamata */}
        <path
          d="M39 71C24 62 24 44 37 36"
          stroke={BODY_FILL}
          strokeWidth="5.2"
          strokeLinecap="round"
        />
        <path
          d="M39 71C24 62 24 44 37 36"
          stroke={OUTLINE}
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="38" cy="34" r="5.6" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
        {/* Tangan kiri di pinggul */}
        <path
          d="M77 72C88 73 91 81 84 85"
          stroke={BODY_FILL}
          strokeWidth="5.2"
          strokeLinecap="round"
        />
        <circle cx="84" cy="86" r="5.5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
        <text x="91" y="35" fill={OUTLINE} fontSize="20" fontWeight="800" fontFamily="sans-serif">
          ?
        </text>
      </g>
    );
  }

  if (mood === 'idea') {
    return (
      <g>
        {/* Lengan kanan menunjuk ke atas */}
        <path
          d="M39 70C26 68 22 57 25 46"
          stroke={BODY_FILL}
          strokeWidth="5.2"
          strokeLinecap="round"
        />
        <path
          d="M39 70C26 68 22 57 25 46"
          stroke={OUTLINE}
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="25" cy="44" r="5.5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
        {/* Bohlam ide */}
        <g>
          <circle cx="25" cy="23" r="8" fill={GOLD_FRAME} stroke={OUTLINE} strokeWidth="2" />
          <rect
            x="22"
            y="30"
            width="6"
            height="3.5"
            rx="1.2"
            fill="#DCE3DC"
            stroke={OUTLINE}
            strokeWidth="1.5"
          />
          <path
            d="M25 10V13M14 23H11M39 23H36M17 15L14.8 12.8M33 15L35.2 12.8"
            stroke={GOLD_FRAME}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>
        {/* Lengan kiri */}
        <path
          d="M77 72C88 74 91 82 85 87"
          stroke={BODY_FILL}
          strokeWidth="5.2"
          strokeLinecap="round"
        />
        <circle cx="85" cy="88" r="5.5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
      </g>
    );
  }

  if (mood === 'teaching') {
    return (
      <g>
        {/* Papan jalan di tangan kiri layar */}
        <path
          d="M39 72C29 73 27 81 33 84"
          stroke={BODY_FILL}
          strokeWidth="5.2"
          strokeLinecap="round"
        />
        <rect
          x="17"
          y="72"
          width="16"
          height="20"
          rx="2.5"
          fill="#D9A773"
          stroke={OUTLINE}
          strokeWidth="1.8"
        />
        <rect x="20" y="75" width="10" height="14" rx="1" fill="#FFFFFF" />
        <rect
          x="22"
          y="70"
          width="6"
          height="3"
          rx="1"
          fill="#9AA59E"
          stroke={OUTLINE}
          strokeWidth="1.2"
        />
        <circle cx="33" cy="84" r="5.2" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
        {/* Tongkat penunjuk */}
        <path
          d="M77 72C88 71 92 64 95 57"
          stroke={BODY_FILL}
          strokeWidth="5.2"
          strokeLinecap="round"
        />
        <path d="M95 57L108 38" stroke="#A66D3F" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="95" cy="57" r="5.2" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
        <text x="20" y="34" fill={OUTLINE} fontSize="15" fontWeight="800" fontFamily="sans-serif">
          +
        </text>
        <text x="95" y="34" fill={OUTLINE} fontSize="15" fontWeight="800" fontFamily="sans-serif">
          ×
        </text>
      </g>
    );
  }

  if (mood === 'excited') {
    return (
      <g>
        {/* Kedua tangan terangkat gembira */}
        <path
          d="M39 67C25 59 19 46 21 34"
          stroke={BODY_FILL}
          strokeWidth="5.2"
          strokeLinecap="round"
        />
        <circle cx="21" cy="32" r="5.8" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
        <path
          d="M77 67C92 59 98 46 96 34"
          stroke={BODY_FILL}
          strokeWidth="5.2"
          strokeLinecap="round"
        />
        <circle cx="96" cy="32" r="5.8" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
      </g>
    );
  }

  if (mood === 'wow') {
    return (
      <g>
        <path
          d="M40 72C31 69 33 58 43 56"
          stroke={BODY_FILL}
          strokeWidth="5.2"
          strokeLinecap="round"
        />
        <circle cx="44" cy="56" r="5.5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
        <path
          d="M77 72C86 69 84 58 74 56"
          stroke={BODY_FILL}
          strokeWidth="5.2"
          strokeLinecap="round"
        />
        <circle cx="73" cy="56" r="5.5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
      </g>
    );
  }

  if (mood === 'love') {
    return (
      <g>
        <path
          d="M40 71C33 76 41 81 51 77"
          stroke={BODY_FILL}
          strokeWidth="5.2"
          strokeLinecap="round"
        />
        <path
          d="M77 71C84 76 76 81 66 77"
          stroke={BODY_FILL}
          strokeWidth="5.2"
          strokeLinecap="round"
        />
        <path
          d="M59 83C59 83 49 76.8 49 70.6C49 67.3 51.6 65 54.6 65C56.7 65 58.2 66.2 59 67.8C59.8 66.2 61.3 65 63.4 65C66.4 65 69 67.3 69 70.6C69 76.8 59 83 59 83Z"
          fill="#E56B6F"
          stroke={OUTLINE}
          strokeWidth="1.8"
        />
      </g>
    );
  }

  if (mood === 'approve') {
    return (
      <g>
        {/* Jempol mantap */}
        <path
          d="M39 71C28 70 28 62 36 59"
          stroke={BODY_FILL}
          strokeWidth="5.2"
          strokeLinecap="round"
        />
        <circle cx="37" cy="60" r="5.5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
        <path d="M36 55V49" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
        <path d="M36 55V49" stroke={OUTLINE} strokeWidth="1.8" strokeLinecap="round" />
        <path
          d="M77 72C87 74 90 82 84 87"
          stroke={BODY_FILL}
          strokeWidth="5.2"
          strokeLinecap="round"
        />
        <circle cx="84" cy="88" r="5.5" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
      </g>
    );
  }

  if (mood === 'working') {
    return (
      <g>
        <path
          d="M41 72C34 78 39 84 47 84"
          stroke={BODY_FILL}
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d="M77 72C83 78 78 84 70 84"
          stroke={BODY_FILL}
          strokeWidth="5"
          strokeLinecap="round"
        />
        {/* Laptop rapi di depan */}
        <rect
          x="33"
          y="76"
          width="38"
          height="22"
          rx="3"
          fill="#B8C2BC"
          stroke={OUTLINE}
          strokeWidth="2"
        />
        <path d="M29 98H79" stroke={OUTLINE} strokeWidth="3" strokeLinecap="round" />
        <circle cx="48" cy="85" r="4.8" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="1.8" />
        <circle cx="67" cy="85" r="4.8" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="1.8" />
      </g>
    );
  }

  if (mood === 'sleepy') {
    return (
      <g>
        <path
          d="M39 72C33 78 33 88 37 93"
          stroke={BODY_FILL}
          strokeWidth="5"
          strokeLinecap="round"
        />
        <circle cx="37" cy="94" r="5.2" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
        <path
          d="M77 72C83 78 83 88 79 93"
          stroke={BODY_FILL}
          strokeWidth="5"
          strokeLinecap="round"
        />
        <circle cx="79" cy="94" r="5.2" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
        <text x="84" y="34" fill={OUTLINE} fontSize="11" fontWeight="800" fontFamily="sans-serif">
          z
        </text>
        <text x="91" y="27" fill={OUTLINE} fontSize="14" fontWeight="800" fontFamily="sans-serif">
          Z
        </text>
        <text x="99" y="19" fill={OUTLINE} fontSize="17" fontWeight="800" fontFamily="sans-serif">
          Z
        </text>
      </g>
    );
  }

  if (mood === 'sad') {
    return (
      <g>
        <path
          d="M40 72C34 78 42 82 51 78"
          stroke={BODY_FILL}
          strokeWidth="5"
          strokeLinecap="round"
        />
        <circle cx="52" cy="78" r="5.2" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
        <path
          d="M77 72C83 79 74 84 65 80"
          stroke={BODY_FILL}
          strokeWidth="5"
          strokeLinecap="round"
        />
        <circle cx="64" cy="80" r="5.2" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
      </g>
    );
  }

  if (mood === 'laughing') {
    return (
      <g>
        <path
          d="M40 72C35 79 44 82 52 79"
          stroke={BODY_FILL}
          strokeWidth="5"
          strokeLinecap="round"
        />
        <circle cx="53" cy="79" r="5.2" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
        <path
          d="M77 72C82 79 73 82 65 79"
          stroke={BODY_FILL}
          strokeWidth="5"
          strokeLinecap="round"
        />
        <circle cx="64" cy="79" r="5.2" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
      </g>
    );
  }

  // Default: standing / happy / bye (tangan kanan melambai ramah)
  return (
    <g>
      <g className={waveClass}>
        <path
          d="M39 71C24 68 18 58 21 48"
          stroke={BODY_FILL}
          strokeWidth="5.2"
          strokeLinecap="round"
        />
        <path
          d="M39 71C24 68 18 58 21 48"
          stroke={OUTLINE}
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="21" cy="46" r="6" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
        <path
          d="M17.5 42V38M21 40.5V37M24.5 42V38.5"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M17.5 42V38M21 40.5V37M24.5 42V38.5"
          stroke={OUTLINE}
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </g>
      <path
        d="M77 72C88 73 91 81 85 87"
        stroke={BODY_FILL}
        strokeWidth="5.2"
        strokeLinecap="round"
      />
      <path
        d="M77 72C88 73 91 81 85 87"
        stroke={OUTLINE}
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="85" cy="88" r="5.8" fill="#FFFFFF" stroke={OUTLINE} strokeWidth="2" />
    </g>
  );
}

/**
 * Maskot resmi Nalamatika — Nala (π) berdasarkan Character Sheet resmi.
 * Palet: #2F6F57 (hijau hutan), #E3EEE7 (aksen), #FFFFFF (sarung tangan/sepatu), #FFCA28 (kacamata).
 */
export function NalaMascot({
  mood = 'standing',
  size = 120,
  animated = true,
  interactive = true,
  pupilOffset,
  label,
  className = '',
}: NalaMascotProps) {
  const containerAnimation = animated
    ? mood === 'excited'
      ? 'animate-nala-hop'
      : 'animate-nala-float'
    : '';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={[
        'shrink-0 select-none overflow-visible',
        interactive
          ? 'transition-transform duration-200 ease-[var(--ease-out)] hover:-translate-y-1 hover:scale-[1.03]'
          : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* Bayangan lembut di lantai */}
      <ellipse cx="60" cy="112" rx="34" ry="5" fill="#1B2620" fillOpacity="0.14" />

      <g className={containerAnimation}>
        {/* Kaki & sepatu bot putih */}
        <g>
          <path d="M46 95V104" stroke={BODY_FILL} strokeWidth="5" strokeLinecap="round" />
          <path d="M46 95V104" stroke={OUTLINE} strokeWidth="2" strokeLinecap="round" />
          <path
            d="M36 105C36 102.5 38.5 101 43 101H50C52 101 53.5 102.5 53.5 104.5V109C53.5 110.2 52.5 111 51.2 111H38.5C37 111 36 109.8 36 108.2V105Z"
            fill="#FFFFFF"
            stroke={OUTLINE}
            strokeWidth="2.2"
          />

          <path d="M72 95V104" stroke={BODY_FILL} strokeWidth="5" strokeLinecap="round" />
          <path d="M72 95V104" stroke={OUTLINE} strokeWidth="2" strokeLinecap="round" />
          <path
            d="M66.5 104.5C66.5 102.5 68 101 70 101H77C81.5 101 84 102.5 84 105V108.2C84 109.8 83 111 81.5 111H68.8C67.5 111 66.5 110.2 66.5 109V104.5Z"
            fill="#FFFFFF"
            stroke={OUTLINE}
            strokeWidth="2.2"
          />
        </g>

        {/* Tubuh ikonik π (#2F6F57) */}
        <path
          d="M27 56C25 46 33 43 44 43H82C86.5 43 89.5 46 89.5 50C89.5 54 86.5 56.5 82 56.5H77.5V79C77.5 86.2 81.2 88.5 86.5 87.2C89.5 86.5 91.5 89 90.2 92C88.2 96.5 82.8 98.5 76.5 98.2C69.5 97.8 64.5 92.2 64.5 82.5V56.5H53.5L51.2 86.5C50.7 93.2 46.8 98 41.2 98C36 98 33.8 93.8 34.5 88.8L38.8 56.5H33C29.5 56.5 27.6 58 27 56Z"
          fill={BODY_FILL}
          stroke={OUTLINE}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        {/* Aksen bayangan halus bagian dalam kaki π */}
        <path
          d="M67 57.5V82C67 86.5 68.5 90 71.5 92.2"
          stroke={BODY_SHADE}
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* Pipi merona coral lembut */}
        <ellipse cx="44.5" cy="54.2" rx="3.8" ry="2.2" fill={BLUSH} fillOpacity="0.85" />
        <ellipse cx="75.5" cy="54.2" rx="3.8" ry="2.2" fill={BLUSH} fillOpacity="0.85" />

        {/* Mulut ekspresif */}
        {renderMouth(mood)}

        {/* Kacamata bundar kuning emas (#FFCA28) + mata */}
        <g>
          <path d="M58.5 40H61.5" stroke={OUTLINE} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M58.5 40H61.5" stroke={GOLD_FRAME} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="48" cy="40" r="13.2" fill={GOLD_FRAME} stroke={OUTLINE} strokeWidth="2.2" />
          <circle cx="72" cy="40" r="13.2" fill={GOLD_FRAME} stroke={OUTLINE} strokeWidth="2.2" />
          {renderEyes(mood, animated, pupilOffset)}
        </g>

        {/* Tangan bersarung tangan putih & properti mood */}
        {renderHandsAndProps(mood, animated)}
      </g>
    </svg>
  );
}
