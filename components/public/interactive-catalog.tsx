'use client';

import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { NalaMascot } from '@/components/brand/nala-mascot';
import { SpeechBubble } from '@/components/brand/speech-bubble';
import { UnitCard } from '@/components/public/unit-card';
import type { PublicUnitSummary } from '@/lib/server/public-content-service';

type GradeFilter = 'all' | 10 | 11 | 12;

const GRADE_OPTIONS: ReadonlyArray<{ value: GradeFilter; label: string }> = [
  { value: 'all', label: 'Semua' },
  { value: 10, label: 'Kelas X' },
  { value: 11, label: 'Kelas XI' },
  { value: 12, label: 'Kelas XII' },
];

export interface InteractiveCatalogProps {
  units: readonly PublicUnitSummary[];
  initialGrade?: 10 | 11 | 12;
}

/**
 * Katalog Bab interaktif di Landing Page dengan filter kelas dan pencarian instan tanpa reload halaman.
 */
export function InteractiveCatalog({ units, initialGrade }: InteractiveCatalogProps) {
  const [selectedGrade, setSelectedGrade] = useState<GradeFilter>(initialGrade ?? 'all');
  const [query, setQuery] = useState('');

  const counts = useMemo(() => {
    const map: Record<GradeFilter, number> = {
      all: units.length,
      10: 0,
      11: 0,
      12: 0,
    };
    for (const u of units) {
      if (u.grade === 10 || u.grade === 11 || u.grade === 12) {
        map[u.grade] += 1;
      }
    }
    return map;
  }, [units]);

  const filteredUnits = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    return units.filter((u) => {
      if (selectedGrade !== 'all' && u.grade !== selectedGrade) {
        return false;
      }
      if (!trimmed) return true;
      return (
        u.title.toLowerCase().includes(trimmed) ||
        u.code.toLowerCase().includes(trimmed) ||
        u.summary.toLowerCase().includes(trimmed)
      );
    });
  }, [units, selectedGrade, query]);

  function handleSelectGrade(grade: GradeFilter) {
    setSelectedGrade(grade);
    if (typeof window !== 'undefined') {
      const nextUrl = grade === 'all' ? '/#katalog' : `/?kelas=${grade}#katalog`;
      window.history.replaceState(null, '', nextUrl);
    }
  }

  function handleResetFilters() {
    setSelectedGrade('all');
    setQuery('');
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', '/#katalog');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        {/* Filter segmen kelas */}
        <div role="group" aria-label="Filter kelas katalog bab" className="flex flex-wrap gap-2">
          {GRADE_OPTIONS.map((opt) => {
            const active = selectedGrade === opt.value;
            return (
              <button
                key={String(opt.value)}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelectGrade(opt.value)}
                className={[
                  'inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border px-4 text-sm font-semibold transition-all duration-150 ease-[var(--ease-out)] active:scale-[0.98]',
                  active
                    ? 'border-[var(--forest)] bg-[var(--forest)] text-[var(--on-forest)] shadow-[var(--shadow-sm)]'
                    : 'border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-soft)]',
                ].join(' ')}
              >
                <span>{opt.label}</span>
                <span
                  className={[
                    'tabular-nums rounded-full px-2 py-0.5 text-xs font-bold',
                    active
                      ? 'bg-black/15 text-[var(--on-forest)]'
                      : 'bg-[var(--surface-soft)] text-[var(--ink-muted)]',
                  ].join(' ')}
                >
                  {counts[opt.value]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Pencarian instan */}
        <div className="relative w-full md:max-w-xs">
          <Search
            size={17}
            strokeWidth={1.85}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--ink-muted)]"
          />
          <input
            id="catalog-search"
            name="catalogSearch"
            type="search"
            autoComplete="off"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Cari bab, misal: Eksponen atau X-01"
            aria-label="Cari judul atau kode bab"
            className="min-h-[44px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] py-2 pr-11 pl-10 text-base text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--forest)] sm:text-sm"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Hapus kata pencarian"
              className="absolute top-1/2 right-1 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-[8px] text-[var(--ink-muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--ink)]"
            >
              <X size={15} strokeWidth={2} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {filteredUnits.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-5 rounded-[24px] border border-dashed border-[var(--line-strong)] bg-[var(--paper)] px-6 py-10 text-center sm:flex-row sm:text-left">
          <NalaMascot mood="thinking" size={108} />
          <div className="max-w-md space-y-3">
            <SpeechBubble
              tail="left"
              title={units.length === 0 ? 'Bab terbuka sedang disiapkan' : 'Bab belum ditemukan'}
            >
              <p className="text-[var(--ink-muted)]">
                {units.length === 0
                  ? 'Guru sedang menyiapkan bab terbuka pertama. Nanti materi yang sudah terbit langsung muncul di sini.'
                  : 'Coba ubah kata kunci pencarian atau pilih filter Semua untuk melihat semua bab yang tersedia.'}
              </p>
            </SpeechBubble>
            {units.length > 0 && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex min-h-[44px] items-center rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
              >
                Tampilkan semua bab
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredUnits.map((unit) => (
            <UnitCard key={unit.id} unit={unit} />
          ))}
        </div>
      )}
    </div>
  );
}
