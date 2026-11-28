import Link from 'next/link';
import { MasteryShapeIcon, type MasteryLevelCode } from '@/components/ui/mastery-icons';
import { getDefaultRouteForRole } from '@/lib/auth/redirect';
import { APP_COPY } from '@/lib/config/copy';
import { getCurrentUserContext } from '@/lib/server/auth';
import { getSupabasePublicConfig } from '@/lib/supabase/env';

const LEVEL_ORDER: MasteryLevelCode[] = ['FND', 'APP', 'ADV', 'MST'];

export default async function HomePage() {
  const user = getSupabasePublicConfig() ? await getCurrentUserContext().catch(() => null) : null;
  const workspaceHref = user && user.isActive ? getDefaultRouteForRole(user.role) : '/masuk';
  const workspaceLabel = user && user.isActive ? APP_COPY.nav.goToWorkspace : APP_COPY.nav.login;

  return (
    <div className="bg-graph-paper min-h-dvh">
      <header className="mx-auto flex w-full max-w-[1080px] items-center justify-between px-4 py-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <svg
            width="28"
            height="24"
            viewBox="0 0 28 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <path
              d="M3 19C7 19 9 6 16 6C20 6 22 9 24 9"
              stroke="var(--forest)"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle cx="24" cy="9" r="3.5" fill="var(--berry)" />
          </svg>
          <span className="font-display text-xl font-bold tracking-tight text-[var(--ink)]">
            {APP_COPY.brandName}
          </span>
        </div>

        <Link
          href={workspaceHref}
          className="inline-flex min-h-[44px] items-center justify-center rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--ink)] transition-colors duration-120 hover:bg-[var(--forest-soft)]"
        >
          {workspaceLabel}
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-[1080px] flex-col gap-10 px-4 pt-6 pb-16 sm:px-6 sm:pt-10">
        <section
          aria-labelledby="hero-title"
          className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-6 sm:p-10"
        >
          <div className="max-w-[64ch] space-y-5">
            <h1
              id="hero-title"
              className="font-display text-[32px] leading-[1.1] font-extrabold tracking-tight text-[var(--ink)] sm:text-[44px]"
            >
              {APP_COPY.tagline}
            </h1>

            <p className="text-[17px] leading-[1.6] text-[var(--ink-muted)] sm:text-[18px]">
              {APP_COPY.landing.subtitle}
            </p>
          </div>

          {/* Elemen khas Nalamatika: kurva belajar melewati empat titik level */}
          <div
            className="mt-8 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] px-4 py-6 sm:px-8"
            aria-label="Ilustrasi kurva belajar melewati empat level penguasaan: Foundation, Application, Advanced, dan Mastery"
          >
            <div className="relative mx-auto max-w-[640px]">
              <svg viewBox="0 0 600 88" fill="none" aria-hidden="true" className="h-auto w-full">
                <path
                  d="M 48 66 C 140 66, 165 44, 216 44 C 280 44, 310 26, 384 26 C 450 26, 485 16, 552 16"
                  stroke="var(--forest)"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <circle cx="48" cy="66" r="8" fill="var(--forest)" />
                <path d="M 216 34 L 226 44 L 216 54 L 206 44 Z" fill="var(--forest)" />
                <path d="M 384 15 L 395 34 H 373 Z" fill="var(--forest)" />
                <path
                  d="M 552 4 L 555.4 12.6 L 564 16 L 555.4 19.4 L 552 28 L 548.6 19.4 L 540 16 L 548.6 12.6 Z"
                  fill="var(--berry)"
                />
              </svg>
              <div className="mt-2 grid grid-cols-4 gap-2 text-center text-xs font-medium text-[var(--ink-muted)] sm:text-sm">
                <span>
                  <span className="sm:hidden">FND</span>
                  <span className="hidden sm:inline">Foundation</span>
                </span>
                <span>
                  <span className="sm:hidden">APP</span>
                  <span className="hidden sm:inline">Application</span>
                </span>
                <span>
                  <span className="sm:hidden">ADV</span>
                  <span className="hidden sm:inline">Advanced</span>
                </span>
                <span>
                  <span className="sm:hidden">MST</span>
                  <span className="hidden sm:inline">Mastery</span>
                </span>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <a
              href="#level-penguasaan"
              className="inline-flex min-h-[48px] shrink-0 items-center justify-center rounded-[12px] border-b-2 border-[var(--forest-press)] bg-[var(--forest)] px-6 py-3 text-center text-base font-semibold text-[var(--on-forest)] transition-transform duration-120 active:translate-y-[1px] sm:whitespace-nowrap"
            >
              Lihat empat level penguasaan
            </a>
            <div className="rounded-[12px] border border-[var(--line)] bg-[var(--forest-soft)] px-4 py-3 text-sm text-[var(--ink)]">
              <strong className="font-semibold">{APP_COPY.landing.statusTitle}:</strong>{' '}
              {APP_COPY.landing.statusDescription}
            </div>
          </div>
        </section>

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
    </div>
  );
}
