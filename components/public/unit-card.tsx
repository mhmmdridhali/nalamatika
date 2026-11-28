import Link from 'next/link';
import { Clock, Globe } from 'lucide-react';
import { MasteryShapeIcon, type MasteryLevelCode } from '@/components/ui/mastery-icons';
import { APP_COPY } from '@/lib/config/copy';
import type { PublicUnitSummary } from '@/lib/server/public-content-service';

const LEVELS: MasteryLevelCode[] = ['FND', 'APP', 'ADV', 'MST'];

/**
 * Kartu unit publik sesuai Design.md bagian 5:
 * kode, judul, ringkasan dua baris, estimasi menit, lencana Terbuka, dan 4 ikon level mini.
 */
export function UnitCard({ unit }: { unit: PublicUnitSummary }) {
  return (
    <article className="group flex flex-col justify-between gap-4 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 transition-colors duration-120 hover:border-[var(--forest)]">
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="tabular-nums text-xs font-bold text-[var(--forest)]">
            {unit.code} · Kelas {unit.grade}
          </span>

          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--forest-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--forest)]">
            <Globe size={12} strokeWidth={1.75} aria-hidden="true" />
            <span>{APP_COPY.publicCatalog.openBadge}</span>
          </span>
        </div>

        <h3 className="font-display text-lg leading-[1.25] font-bold text-[var(--ink)]">
          <Link
            href={`/unit/${unit.code}`}
            className="inline-flex min-h-[44px] items-center hover:underline"
          >
            {unit.title}
          </Link>
        </h3>

        <p className="line-clamp-2 text-sm leading-[1.5] text-[var(--ink-muted)]">
          {unit.summary ||
            'Materi dan contoh terbimbing untuk membantu memahami konsep langkah demi langkah.'}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-3">
        <div className="flex items-center gap-3 text-xs text-[var(--ink-muted)]">
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Clock size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>{unit.estMinutes} menit</span>
          </span>

          <div className="flex items-center gap-1" aria-label="Empat level penguasaan tersedia">
            {LEVELS.map((lvl) => (
              <MasteryShapeIcon key={lvl} level={lvl} status="not_started" size={16} />
            ))}
          </div>
        </div>

        <Link
          href={`/unit/${unit.code}`}
          className="inline-flex min-h-[44px] items-center rounded-[10px] px-2 text-sm font-semibold text-[var(--forest)] hover:underline"
        >
          Baca materi
        </Link>
      </div>
    </article>
  );
}
