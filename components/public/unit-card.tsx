import Link from 'next/link';
import { ArrowRight, Clock, Globe } from 'lucide-react';
import { MasteryShapeIcon, type MasteryLevelCode } from '@/components/ui/mastery-icons';
import { APP_COPY } from '@/lib/config/copy';
import type { PublicUnitSummary } from '@/lib/server/public-content-service';

const LEVELS: MasteryLevelCode[] = ['FND', 'APP', 'ADV', 'MST'];

function formatGradeRoman(grade: 10 | 11 | 12): string {
  if (grade === 10) return 'Kelas X';
  if (grade === 11) return 'Kelas XI';
  return 'Kelas XII';
}

/**
 * Kartu bab publik: menampilkan kode, kelas, ringkasan, estimasi waktu,
 * 4 ikon level penguasaan, dan tautan baca materi.
 */
export function UnitCard({ unit }: { unit: PublicUnitSummary }) {
  return (
    <article className="group relative flex flex-col justify-between gap-4 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] transition-all duration-200 ease-[var(--ease-out)] hover:-translate-y-0.5 hover:border-[var(--forest)] hover:shadow-[var(--shadow-md)]">
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="tabular-nums text-xs font-bold text-[var(--forest)]">
            {unit.code} · {formatGradeRoman(unit.grade)}
          </span>

          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--forest-soft)] bg-[var(--forest-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--forest)]">
            <Globe size={12} strokeWidth={1.85} aria-hidden="true" />
            <span>{APP_COPY.publicCatalog.openBadge}</span>
          </span>
        </div>

        <h3 className="font-display text-lg leading-[1.25] font-bold text-[var(--ink)]">
          <Link
            href={`/unit/${unit.code}`}
            className="inline-flex min-h-[44px] items-center transition-colors after:absolute after:inset-0 after:content-[''] group-hover:text-[var(--forest)]"
          >
            {unit.title}
          </Link>
        </h3>

        <p className="line-clamp-2 text-sm leading-[1.55] text-[var(--ink-muted)]">
          {unit.summary || 'Ringkasan konsep dan contoh soal bertahap siap dibaca.'}
        </p>

        {unit.createdByName && (
          <p className="text-xs text-[var(--ink-muted)]">
            {APP_COPY.contentCms.visibility.createdByPrefix}{' '}
            <span className="font-semibold text-[var(--ink)]">{unit.createdByName}</span>
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-3">
        <div className="flex items-center gap-3 text-xs text-[var(--ink-muted)]">
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Clock size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>{unit.estMinutes} menit</span>
          </span>

          <div className="flex items-center gap-1" aria-label="Empat level belajar tersedia">
            {LEVELS.map((lvl) => (
              <MasteryShapeIcon key={lvl} level={lvl} status="not_started" size={16} />
            ))}
          </div>
        </div>

        <span
          aria-hidden="true"
          className="inline-flex min-h-[44px] items-center gap-1 rounded-[10px] px-2 text-sm font-semibold text-[var(--forest)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:underline"
        >
          <span>Baca materi</span>
          <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
        </span>
      </div>
    </article>
  );
}
