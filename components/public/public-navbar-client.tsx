'use client';

import { motion } from 'framer-motion';
import { BookOpen, Compass, Home, Layers } from 'lucide-react';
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

  const [scrollY, setScrollY] = useState(0);
  const [isDesktop, setIsDesktop] = useState(false);
  const [scrollSection, setScrollSection] = useState<PublicNavSectionId>('beranda');

  const activeSection: PublicNavSectionId | null = isHomePage
    ? scrollSection
    : isUnitPage
      ? 'katalog'
      : null;

  useEffect(() => {
    const syncViewport = () => {
      setScrollY(window.scrollY);
      setIsDesktop(window.innerWidth >= 768);
    };

    const rafId = window.requestAnimationFrame(syncViewport);

    const handleScroll = () => {
      setScrollY(window.scrollY);
      if (isHomePage && window.scrollY < 120) {
        setScrollSection('beranda');
      }
    };

    const handleResize = () => {
      setIsDesktop(window.innerWidth >= 768);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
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
      const sectionEl = document.getElementById(item.id);
      if (sectionEl) observer.observe(sectionEl);
    }

    return () => observer.disconnect();
  }, [isHomePage]);

  function handleSectionClick(id: PublicNavSectionId, event: React.MouseEvent<HTMLAnchorElement>) {
    if (!isHomePage) return;
    const targetEl = document.getElementById(id);
    if (targetEl) {
      event.preventDefault();
      setScrollSection(id);
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.history.replaceState(null, '', id === 'beranda' ? '/' : `/#${id}`);
    }
  }

  const isFloating = isDesktop && scrollY > 80;
  const mobileScrolled = !isDesktop && scrollY > 40;

  return (
    <>
      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 px-0 md:px-4">
        <motion.div
          initial={false}
          animate={
            isDesktop
              ? {
                  maxWidth: isFloating ? 1024 : 1152,
                  minHeight: isFloating ? 64 : 76,
                  y: isFloating ? 14 : 0,
                  borderRadius: isFloating ? 9999 : 0,
                }
              : {
                  maxWidth: 1152,
                  minHeight: 64,
                  y: 0,
                  borderRadius: 0,
                }
          }
          transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
          className={[
            'pointer-events-auto mx-auto flex w-full items-center justify-between gap-2 px-4 py-2 transition-[background-color,border-color,box-shadow,backdrop-filter] duration-300 sm:px-6',
            isDesktop
              ? isFloating
                ? 'border border-[var(--nav-float-border)] bg-[var(--nav-float-bg)] shadow-xl backdrop-blur-xl'
                : 'border border-transparent bg-transparent shadow-none backdrop-blur-none'
              : mobileScrolled
                ? 'border-b border-[var(--nav-float-border)] bg-[var(--nav-float-bg)] shadow-sm backdrop-blur-md'
                : 'border-b border-transparent bg-transparent shadow-none backdrop-blur-none',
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
                isFloating ? 'rounded-full px-5' : 'rounded-[12px]',
              ].join(' ')}
            >
              {workspaceLabel}
            </Link>
          </nav>
        </motion.div>
      </header>

      {/* Spacer aman untuk rute non-landing agar konten tidak tertutup fixed navbar */}
      {!isHomePage && <div className="h-[72px] md:h-[76px]" aria-hidden="true" />}

      {/* Floating Pill Mobile Dock (< 768px) */}
      <nav
        aria-label="Navigasi cepat"
        className="pointer-events-none fixed inset-x-3 bottom-3 z-40 pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="pointer-events-auto mx-auto flex max-w-[460px] items-center gap-1 rounded-full border border-[var(--nav-float-border)] bg-[var(--nav-float-bg)] p-1.5 shadow-[var(--shadow-dock)] backdrop-blur-xl">
          {PUBLIC_NAV_ITEMS.map((item) => {
            const active = activeSection === item.id;
            return (
              <Link
                key={item.id}
                href={item.href}
                aria-label={item.label}
                aria-current={active ? 'location' : undefined}
                onClick={(event) => handleSectionClick(item.id, event)}
                className={[
                  'flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-full text-xs font-bold transition-all duration-200 ease-[var(--ease-out)] active:scale-[0.96]',
                  active
                    ? 'flex-[2.1] bg-[var(--forest)] px-3.5 text-[var(--on-forest)] shadow-[var(--shadow-sm)]'
                    : 'flex-1 px-2 text-[var(--ink-muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--ink)]',
                ].join(' ')}
              >
                <MobileSectionIcon id={item.id} active={active} />
                {active && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
