import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { EmptyAxisState } from '@/components/public/empty-axis-state';
import { PublicHeader } from '@/components/public/public-header';
import { UnitCard } from '@/components/public/unit-card';
import { MasteryShapeIcon, type MasteryLevelCode } from '@/components/ui/mastery-icons';
import { getDefaultRouteForRole } from '@/lib/auth/redirect';
import { APP_COPY } from '@/lib/config/copy';
import { getCurrentUserContext } from '@/lib/server/auth';
import { listPublicPublishedUnits } from '@/lib/server/public-content-service';
import { getSupabasePublicConfig } from '@/lib/supabase/env';

const LEVEL_ORDER: MasteryLevelCode[] = ['FND', 'APP', 'ADV', 'MST'];

export default async function HomePage() {
  const [user, publicUnits] = await Promise.all([
    getSupabasePublicConfig() ? getCurrentUserContext().catch(() => null) : Promise.resolve(null),
    listPublicPublishedUnits().catch(() => []),
  ]);

  const isSignedIn = Boolean(user && user.isActive);
  const secondaryHref = isSignedIn && user ? getDefaultRouteForRole(user.role) : '/masuk';
  const secondaryLabel = isSignedIn ? APP_COPY.nav.goToWorkspace : APP_COPY.nav.login;
  const featuredUnits = publicUnits.slice(0, 6);

  return (
    <div className="bg-graph-paper min-h-dvh text-[var(--ink)]">
      <PublicHeader />

      <main
        id="konten-utama"
        className="mx-auto flex w-full max-w-[1080px] flex-col gap-12 px-4 pt-6 pb-16 sm:px-6 sm:pt-10"
      >
        {/* Hero L1: split asimetris di layar lebar agar pas satu viewport */}
        <section
          aria-labelledby="hero-title"
          className="grid grid-cols-1 items-center gap-8 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-6 sm:p-10 lg:grid-cols-12"
        >
          <div className="space-y-5 lg:col-span-7">
            <h1
              id="hero-title"
              className="font-display text-[32px] leading-[1.1] font-extrabold tracking-tight text-[var(--ink)] sm:text-[44px]"
            >
              {APP_COPY.tagline}
            </h1>

            <p className="max-w-[52ch] text-[17px] leading-[1.6] text-[var(--ink-muted)] sm:text-[18px]">
              {APP_COPY.landing.subtitleShort}
            </p>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
              <Link
                href="/unit"
                className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-[12px] border border-transparent border-b-2 border-b-[var(--forest-press)] bg-[var(--forest)] px-6 py-3 text-base font-semibold whitespace-nowrap text-[var(--on-forest)] transition-[transform,filter] duration-120 hover:brightness-95 active:translate-y-[1px]"
              >
                <span>{APP_COPY.nav.startLearning}</span>
                <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />
              </Link>

              <Link
                href={secondaryHref}
                className="inline-flex min-h-[48px] shrink-0 items-center justify-center rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-5 py-3 text-base font-semibold whitespace-nowrap text-[var(--ink)] transition-colors duration-120 hover:bg-[var(--forest-soft)] active:translate-y-[1px]"
              >
                {secondaryLabel}
              </Link>
            </div>
          </div>

          {/* Elemen khas Nalamatika: kurva belajar melewati empat titik level */}
          <div
            className="rounded-[16px] border border-[var(--line)] bg-[var(--paper)] px-4 py-6 sm:px-6 lg:col-span-5"
            aria-label="Ilustrasi kurva belajar melewati empat level penguasaan: Foundation, Application, Advanced, dan Mastery"
          >
            <svg viewBox="0 0 420 140" fill="none" aria-hidden="true" className="h-auto w-full">
              <line x1="24" y1="118" x2="396" y2="118" stroke="var(--line)" strokeWidth="1.5" />
              <line x1="24" y1="18" x2="24" y2="118" stroke="var(--line)" strokeWidth="1.5" />
              <path
                d="M 48 100 C 110 100, 128 76, 162 76 C 210 76, 232 50, 278 50 C 324 50, 344 26, 376 26"
                stroke="var(--forest)"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <circle cx="48" cy="100" r="8" fill="var(--forest)" />
              <path d="M 162 66 L 172 76 L 162 86 L 152 76 Z" fill="var(--forest)" />
              <path d="M 278 39 L 289 58 H 267 Z" fill="var(--forest)" />
              <path
                d="M 376 14 L 379.4 22.6 L 388 26 L 379.4 29.4 L 376 38 L 372.6 29.4 L 364 26 L 372.6 22.6 Z"
                fill="var(--berry)"
              />
            </svg>
            <div className="mt-2 grid grid-cols-4 gap-1 text-center text-xs font-semibold text-[var(--ink-muted)]">
              <span>FND</span>
              <span>APP</span>
              <span>ADV</span>
              <span>MST</span>
            </div>
          </div>
        </section>

        {/* Katalog Unit Publik Ringkas */}
        <section aria-labelledby="catalog-preview-heading" className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1">
              <h2
                id="catalog-preview-heading"
                className="font-display text-[22px] leading-[1.2] font-bold text-[var(--ink)] sm:text-[26px]"
              >
                {APP_COPY.landing.catalogHeading}
              </h2>
              <p className="max-w-[58ch] text-base text-[var(--ink-muted)]">
                {APP_COPY.landing.catalogDescription}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {([10, 11, 12] as const).map((g) => (
                <Link
                  key={g}
                  href={`/unit?kelas=${g}`}
                  className="inline-flex min-h-[44px] items-center rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
                >
                  Kelas {g === 10 ? 'X' : g === 11 ? 'XI' : 'XII'}
                </Link>
              ))}
            </div>
          </div>

          {featuredUnits.length === 0 ? (
            <EmptyAxisState
              title={APP_COPY.publicCatalog.emptyTitle}
              description={APP_COPY.publicCatalog.emptyDescription}
              actionHref="/unit"
              actionLabel={APP_COPY.landing.catalogCta}
            />
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {featuredUnits.map((unit) => (
                  <UnitCard key={unit.id} unit={unit} />
                ))}
              </div>

              <div className="flex justify-start">
                <Link
                  href="/unit"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
                >
                  <span>{APP_COPY.landing.catalogCta}</span>
                  <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>
            </div>
          )}
        </section>

        {/* Empat level penguasaan */}
        <section id="level-penguasaan" aria-labelledby="levels-heading" className="space-y-4">
          <h2
            id="levels-heading"
            className="font-display text-[22px] leading-[1.2] font-bold text-[var(--ink)] sm:text-[26px]"
          >
            {APP_COPY.landing.levelsHeading}
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {APP_COPY.landing.levels.map((item, idx) => {
              const code = LEVEL_ORDER[idx] ?? 'FND';
              return (
                <article
                  key={item.code}
                  className="flex flex-col gap-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5"
                >
                  <div className="flex items-center gap-3">
                    <MasteryShapeIcon level={code} status="achieved" size={26} />
                    <div>
                      <h3 className="font-display text-lg leading-[1.25] font-semibold text-[var(--ink)]">
                        {item.label}
                      </h3>
                      <p className="text-sm text-[var(--ink-muted)]">{item.subLabel}</p>
                    </div>
                  </div>
                  <p className="text-sm leading-[1.45] text-[var(--ink-muted)]">
                    {item.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--line)] bg-[var(--surface)]">
        <div className="mx-auto flex w-full max-w-[1080px] flex-wrap items-center justify-between gap-4 px-4 py-6 text-sm text-[var(--ink-muted)] sm:px-6">
          <p>{APP_COPY.brandName} · Media belajar matematika SMA/MA Kelas X–XII</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link
              href="/unit"
              className="inline-flex min-h-[44px] items-center hover:text-[var(--ink)]"
            >
              Katalog unit
            </Link>
            <Link
              href="/kebijakan-privasi"
              className="inline-flex min-h-[44px] items-center hover:text-[var(--ink)]"
            >
              {APP_COPY.privacyPolicy.linkLabel}
            </Link>
            <Link
              href="/masuk"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center hover:text-[var(--ink)]"
            >
              Masuk
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
