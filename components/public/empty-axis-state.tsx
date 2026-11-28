import Link from 'next/link';

export interface EmptyAxisStateProps {
  title: string;
  description: string;
  actionHref?: string;
  actionLabel?: string;
}

/**
 * Keadaan kosong khas Nalamatika (Design.md bagian 13):
 * ilustrasi sumbu koordinat sederhana dengan satu titik dan ajakan bertindak.
 */
export function EmptyAxisState({
  title,
  description,
  actionHref,
  actionLabel,
}: EmptyAxisStateProps) {
  return (
    <div className="flex flex-col items-center rounded-[16px] border border-[var(--line)] bg-[var(--surface)] px-6 py-10 text-center">
      <svg
        width="120"
        height="72"
        viewBox="0 0 120 72"
        fill="none"
        aria-hidden="true"
        className="mb-4"
      >
        <line
          x1="16"
          y1="56"
          x2="108"
          y2="56"
          stroke="var(--line-strong)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1="24"
          y1="12"
          x2="24"
          y2="64"
          stroke="var(--line-strong)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M24 52 C44 50, 56 32, 74 28"
          stroke="var(--line)"
          strokeWidth="2"
          strokeDasharray="4 4"
          strokeLinecap="round"
        />
        <circle cx="74" cy="28" r="6" fill="var(--forest)" />
      </svg>

      <h2 className="font-display text-xl font-bold text-[var(--ink)]">{title}</h2>
      <p className="mt-2 max-w-[44ch] text-sm leading-[1.5] text-[var(--ink-muted)]">
        {description}
      </p>

      {actionHref && actionLabel && (
        <Link
          href={actionHref}
          className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-5 py-2 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
        >
          {actionLabel}
        </Link>
      )}
    </div>
  );
}
