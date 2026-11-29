import Link from 'next/link';
import { EmptyAxisState } from '@/components/public/empty-axis-state';
import { PublicHeader } from '@/components/public/public-header';
import { UnitCard } from '@/components/public/unit-card';
import { APP_COPY } from '@/lib/config/copy';
import { listPublicPublishedUnits } from '@/lib/server/public-content-service';

function parseGradeParam(raw?: string): 10 | 11 | 12 | undefined {
  if (raw === '10' || raw?.toUpperCase() === 'X') return 10;
  if (raw === '11' || raw?.toUpperCase() === 'XI') return 11;
  if (raw === '12' || raw?.toUpperCase() === 'XII') return 12;
  return undefined;
}

const GRADE_TABS: Array<{ value: 10 | 11 | 12 | undefined; label: string; href: string }> = [
  { value: undefined, label: APP_COPY.publicCatalog.filterAll, href: '/unit' },
  { value: 10, label: 'Kelas X', href: '/unit?kelas=10' },
  { value: 11, label: 'Kelas XI', href: '/unit?kelas=11' },
  { value: 12, label: 'Kelas XII', href: '/unit?kelas=12' },
];

export default async function PublicCatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ kelas?: string }>;
}) {
  const { kelas } = await searchParams;
  const selectedGrade = parseGradeParam(kelas);
  const units = await listPublicPublishedUnits(selectedGrade);

  return (
    <div className="min-h-dvh bg-[var(--paper)] text-[var(--ink)]">
      <PublicHeader />

      <main
        id="konten-utama"
        className="mx-auto w-full max-w-[1080px] space-y-6 px-4 pt-6 pb-16 sm:px-6 sm:pt-8"
      >
        <header className="space-y-2">
          <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[34px]">
            {APP_COPY.publicCatalog.title}
          </h1>
          <p className="max-w-[60ch] text-base text-[var(--ink-muted)]">
            {APP_COPY.publicCatalog.subtitle}
          </p>
        </header>

        {/* Kontrol segmen kelas */}
        <nav aria-label="Filter kelas katalog" className="flex flex-wrap gap-2">
          {GRADE_TABS.map((tab) => {
            const active = tab.value === selectedGrade;
            return (
              <Link
                key={tab.label}
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                className={[
                  'inline-flex min-h-[44px] items-center justify-center rounded-[12px] border px-4 text-sm font-semibold transition-colors duration-120',
                  active
                    ? 'border-[var(--forest)] bg-[var(--forest-soft)] text-[var(--forest)]'
                    : 'border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--forest-soft)]/50',
                ].join(' ')}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>

        {units.length === 0 ? (
          <EmptyAxisState
            title={APP_COPY.publicCatalog.emptyTitle}
            description={APP_COPY.publicCatalog.emptyDescription}
            actionHref="/"
            actionLabel={APP_COPY.publicCatalog.emptyAction}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {units.map((unit) => (
              <UnitCard key={unit.id} unit={unit} />
            ))}
          </div>
        )}

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-5 text-sm text-[var(--ink-muted)]">
          <span>{APP_COPY.brandName} · Katalog terbuka Rilis 1</span>
          <Link
            href="/kebijakan-privasi"
            className="inline-flex min-h-[44px] items-center hover:text-[var(--ink)]"
          >
            {APP_COPY.privacyPolicy.linkLabel}
          </Link>
        </footer>
      </main>
    </div>
  );
}
