'use client';

import { BookOpen, Compass, Home, Layers, SlidersHorizontal } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { NalamatikaLogo } from '@/components/brand/nalamatika-logo';
import {
  PUBLIC_NAV_ITEMS,
  PublicNavLinks,
  type PublicNavSectionId,
} from '@/components/public/public-nav-links';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import type { ThemePreference } from '@/lib/theme/preference';

export interface PublicNavbarClientProps {
  initialTheme: ThemePreference;
  workspaceHref: string;
  workspaceLabel: string;
}

function MobileSectionIcon({ id, active }: { id: PublicNavSectionId; active: boolean }) {
  const props = {
    size: 19,
    strokeWidth: active ? 2.2 : 1.75,
    'aria-hidden': true as const,
    className: 'shrink-0',
  };
  switch (id) {
    case 'beranda':
      return <Home {...props} />;
    case 'cara-belajar':
      return <Compass {...props} />;
    case 'level-penguasaan':
      return <Layers {...props} />;
    case 'katalog':
      return <BookOpen {...props} />;
    case 'widget':
      return <SlidersHorizontal {...props} />;
  }
}

/**
 * Navbar publik responsif:
 * - Desktop (>= 768px): morphing bar transparan penuh -> floating glass pill saat scrollY > 80.
 * - Mobile (< 768px): bar atas ringkas + Floating Pill Mobile Dock di bagian bawah layar.
 */
export function PublicNavbarClient({
  initialTheme,
  workspaceHref,
  workspaceLabel,
}: PublicNavbarClientProps) {
  const pathname = usePathname();
  const isHomePage = pathname === '/';
  const isUnitPage = pathname.startsWith('/unit');
  const isWidgetPage = pathname === '/widget' || pathname.startsWith('/widget/');

  const [isDesktopScrolled, setIsDesktopScrolled] = useState(false);
  const [isMobileScrolled, setIsMobileScrolled] = useState(false);
  const [scrollSection, setScrollSection] = useState<PublicNavSectionId>('beranda');

  const activeSection: PublicNavSectionId | null = isHomePage
    ? scrollSection
    : isWidgetPage
      ? 'widget'
      : isUnitPage
        ? 'katalog'
        : null;

  useEffect(() => {
    const syncScrollFlags = () => {
      const y = window.scrollY;
      setIsDesktopScrolled((prev) => {
        const next = y > 80;
        return prev === next ? prev : next;
      });
      setIsMobileScrolled((prev) => {
        const next = y > 40;
        return prev === next ? prev : next;
      });
      if (isHomePage && y < 120) {
        setScrollSection('beranda');
      }
    };

    const rafId = window.requestAnimationFrame(syncScrollFlags);

    window.addEventListener('scroll', syncScrollFlags, { passive: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', syncScrollFlags);
    };
  }, [isHomePage]);

  useEffect(() => {
    if (!isHomePage) return;

    const visibleRatios = new Map<PublicNavSectionId, number>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = entry.target.id as PublicNavSectionId;
          visibleRatios.set(id, entry.isIntersecting ? entry.intersectionRatio : 0);
        }

        if (window.scrollY < 120) {
          setScrollSection('beranda');
          return;
        }

        let bestId: PublicNavSectionId | null = null;
        let bestRatio = 0;
        for (const item of PUBLIC_NAV_ITEMS) {
          if (item.isRoute) continue;
          const ratio = visibleRatios.get(item.id) ?? 0;
          if (ratio > bestRatio) {
            bestRatio = ratio;
            bestId = item.id;
          }
        }

        if (bestId && bestRatio > 0) {
          setScrollSection(bestId);
        }
      },
      {
        rootMargin: '-25% 0px -50% 0px',
        threshold: [0, 0.15, 0.35, 0.6],
      },
    );

    for (const item of PUBLIC_NAV_ITEMS) {
      if (item.isRoute) continue;
      const sectionEl = document.getElementById(item.id);
      if (sectionEl) observer.observe(sectionEl);
    }

    return () => observer.disconnect();
  }, [isHomePage]);

  function handleSectionClick(id: PublicNavSectionId, event: React.MouseEvent<HTMLAnchorElement>) {
    const navItem = PUBLIC_NAV_ITEMS.find((item) => item.id === id);
    if (!isHomePage || navItem?.isRoute) return;
    const targetEl = document.getElementById(id);
    if (targetEl) {
      event.preventDefault();
      setScrollSection(id);
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.history.replaceState(null, '', id === 'beranda' ? '/' : `/#${id}`);
    }
  }

  return (
    <>
      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 px-0 min-[900px]:px-4">
        <div
          className={[
            'pointer-events-auto mx-auto flex w-full max-w-[1152px] min-h-[64px] items-center justify-between gap-2 px-4 py-2 transition-[max-width,min-height,transform,border-radius,background-color,border-color,box-shadow,backdrop-filter] duration-300 ease-[var(--ease-out)] sm:px-6 min-[900px]:min-h-[76px]',
            isDesktopScrolled
              ? 'min-[900px]:max-w-[1024px] min-[900px]:min-h-[64px] min-[900px]:translate-y-[14px] min-[900px]:rounded-full min-[900px]:border min-[900px]:border-[var(--nav-float-border)] min-[900px]:bg-[var(--nav-float-bg)] min-[900px]:shadow-[var(--shadow-md)] min-[900px]:backdrop-blur-xl'
              : 'min-[900px]:border min-[900px]:border-transparent min-[900px]:bg-transparent min-[900px]:shadow-none min-[900px]:backdrop-blur-none',
            isMobileScrolled
              ? 'max-[899px]:border-b max-[899px]:border-[var(--nav-float-border)] max-[899px]:bg-[var(--nav-float-bg)] max-[899px]:shadow-[var(--shadow-sm)] max-[899px]:backdrop-blur-md'
              : 'max-[899px]:border-b max-[899px]:border-transparent max-[899px]:bg-transparent max-[899px]:shadow-none max-[899px]:backdrop-blur-none',
          ].join(' ')}
        >
          <Link
            href="/"
            className="group inline-flex min-h-[44px] shrink-0 items-center rounded-[12px] px-1"
            aria-label="Beranda Nalamatika"
          >
            <NalamatikaLogo size="md" dualTone />
          </Link>

          <nav aria-label="Navigasi publik" className="flex shrink-0 items-center gap-2 sm:gap-3">
            <PublicNavLinks activeSection={activeSection} onItemClick={handleSectionClick} />

            <ThemeToggle initialTheme={initialTheme} />

            <Link
              href={workspaceHref}
              className={[
                'inline-flex min-h-[44px] shrink-0 items-center justify-center border border-transparent border-b-2 border-b-[var(--forest-press)] bg-[var(--forest)] px-4 py-2 text-sm font-semibold whitespace-nowrap text-[var(--on-forest)] transition-all duration-150 hover:brightness-95 active:translate-y-[1px]',
                isDesktopScrolled
                  ? 'rounded-[12px] min-[900px]:rounded-full min-[900px]:px-5'
                  : 'rounded-[12px]',
              ].join(' ')}
            >
              {workspaceLabel}
            </Link>
          </nav>
        </div>
      </header>

      {/* Spacer aman untuk rute non-landing agar konten tidak tertutup fixed navbar */}
      {!isHomePage && <div className="h-[64px] min-[900px]:h-[76px]" aria-hidden="true" />}

      {/* Floating Pill Mobile Dock (< 900px) */}
      <nav
        aria-label="Navigasi cepat"
        className="pointer-events-none fixed inset-x-3 bottom-3 z-40 pb-[env(safe-area-inset-bottom)] min-[900px]:hidden"
      >
        <div className="pointer-events-auto mx-auto flex max-w-[460px] items-center gap-1 rounded-full border border-[var(--nav-float-border)] bg-[var(--nav-float-bg)] p-1.5 shadow-[var(--shadow-dock)] backdrop-blur-xl">
          {PUBLIC_NAV_ITEMS.map((item) => {
            const active = activeSection === item.id;
            return (
              <Link
                key={item.id}
                href={item.href}
                aria-label={item.label}
                aria-current={active ? (item.isRoute ? 'page' : 'location') : undefined}
                onClick={(event) => handleSectionClick(item.id, event)}
                className={[
                  'flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-full text-xs font-bold transition-all duration-200 ease-[var(--ease-out)] active:scale-[0.96]',
                  active
                    ? 'flex-1 bg-[var(--forest)] px-3 text-[var(--on-forest)] shadow-[var(--shadow-sm)] sm:flex-[1.85]'
                    : 'flex-none px-1 text-[var(--ink-muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--ink)] sm:flex-1 sm:px-2',
                ].join(' ')}
              >
                <MobileSectionIcon id={item.id} active={active} />
                {active && <span className="truncate">{item.mobileLabel}</span>}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
