'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Compass,
  Home,
  LogOut,
  Server,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  User,
  Users,
} from 'lucide-react';
import { NalamatikaLogo } from '@/components/brand/nalamatika-logo';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { signOutAction } from '@/lib/actions/auth';
import { APP_COPY } from '@/lib/config/copy';
import type { ThemePreference } from '@/lib/theme/preference';

export type ShellNavIcon =
  | 'compass'
  | 'trending'
  | 'user'
  | 'home'
  | 'users'
  | 'book'
  | 'sliders'
  | 'settings'
  | 'shield'
  | 'server';

export interface ShellNavItem {
  key: string;
  label: string;
  href: string;
  icon: ShellNavIcon;
}

const IDLE_CLOSE_MS = 3500;
const LEAVE_CLOSE_MS = 420;

function NavIcon({ icon, active }: { icon: ShellNavIcon; active: boolean }) {
  const props = {
    size: 20,
    strokeWidth: active ? 2.15 : 1.8,
    'aria-hidden': true as const,
    className: 'shrink-0 transition-transform duration-200',
  };
  switch (icon) {
    case 'compass':
      return <Compass {...props} />;
    case 'trending':
      return <TrendingUp {...props} />;
    case 'user':
      return <User {...props} />;
    case 'home':
      return <Home {...props} />;
    case 'users':
      return <Users {...props} />;
    case 'book':
      return <BookOpen {...props} />;
    case 'sliders':
      return <SlidersHorizontal {...props} />;
    case 'settings':
      return <Settings {...props} />;
    case 'shield':
      return <ShieldCheck {...props} />;
    case 'server':
      return <Server {...props} />;
  }
}

function isActivePath(currentPath: string, href: string): boolean {
  if (href === '/guru' || href === '/admin') {
    return currentPath === href;
  }
  return currentPath === href || currentPath.startsWith(`${href}/`);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'N';
  if (parts.length === 1) return parts[0]!.slice(0, 1).toUpperCase();
  return `${parts[0]!.slice(0, 1)}${parts[1]!.slice(0, 1)}`.toUpperCase();
}

export interface AppShellCollapsibleSidebarProps {
  items: readonly ShellNavItem[];
  fallbackPath: string;
  fullName: string;
  roleLabel: string;
  initialTheme: ThemePreference;
  accountHref?: string;
  accountSubtitle?: string;
}

/**
 * Sidebar kiri desktop (>= 900px) yang collapsible:
 * - Tertutup rapi di `72px` (ikon rata tengah).
 * - Melebar halus saat hover/fokus ke `244px` dengan teks memudar masuk tanpa geser konten utama.
 * - Menutup otomatis bila tidak ada interaksi selama ~3,5 detik atau setelah kursor keluar.
 * - Memuat tombol Toggle Tema, ringkasan akun, & Logout di bagian bawah.
 */
export function AppShellCollapsibleSidebar({
  items,
  fallbackPath,
  fullName,
  roleLabel,
  initialTheme,
  accountHref = '/profil',
  accountSubtitle = 'Lihat profil',
}: AppShellCollapsibleSidebarProps) {
  const pathname = usePathname() || fallbackPath;
  const [expanded, setExpanded] = useState(false);

  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const leaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
    if (leaveTimerRef.current) {
      clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
  }, []);

  const armIdleClose = useCallback(() => {
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
    }
    idleTimerRef.current = setTimeout(() => {
      setExpanded(false);
    }, IDLE_CLOSE_MS);
  }, []);

  const handleOpen = useCallback(() => {
    if (leaveTimerRef.current) {
      clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    setExpanded(true);
    armIdleClose();
  }, [armIdleClose]);

  const handleActivity = useCallback(() => {
    if (expanded) {
      armIdleClose();
    }
  }, [expanded, armIdleClose]);

  const handleMouseLeave = useCallback(() => {
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
    leaveTimerRef.current = setTimeout(() => {
      setExpanded(false);
    }, LEAVE_CLOSE_MS);
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const initials = getInitials(fullName || 'Pengguna');

  return (
    <aside
      aria-label="Navigasi utama"
      onMouseEnter={handleOpen}
      onMouseMove={handleActivity}
      onPointerDown={handleActivity}
      onKeyDown={handleActivity}
      onFocusCapture={handleOpen}
      onMouseLeave={handleMouseLeave}
      className={[
        'fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-[var(--line)] bg-[var(--surface)]/95 backdrop-blur-md transition-[width,box-shadow] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] min-[900px]:flex',
        expanded ? 'w-[244px] shadow-[var(--shadow-md)]' : 'w-[72px]',
      ].join(' ')}
    >
      {/* Header Brand Sidebar */}
      <div className="border-b border-[var(--line)] px-3 py-3.5">
        <Link
          href="/"
          title={!expanded ? 'Ke beranda Nalamatika' : undefined}
          className="group flex min-h-[44px] items-center rounded-[12px] transition-colors hover:bg-[var(--surface-soft)]"
          aria-label="Ke beranda Nalamatika"
        >
          <span className="flex h-11 w-12 shrink-0 items-center justify-center">
            <NalamatikaLogo size="sm" showWordmark={false} />
          </span>
          <span
            className={[
              'min-w-0 overflow-hidden pr-2 whitespace-nowrap transition-opacity duration-200',
              expanded ? 'opacity-100' : 'pointer-events-none opacity-0',
            ].join(' ')}
          >
            <span className="font-display block text-lg leading-none font-extrabold tracking-tight">
              <span className="text-[var(--ink)]">Nala</span>
              <span className="text-[var(--forest)]">Matika</span>
            </span>
            <span className="mt-1 block truncate text-[11px] font-semibold text-[var(--ink-muted)]">
              {roleLabel}
            </span>
          </span>
        </Link>
      </div>

      {/* Menu Navigasi */}
      <nav className="flex-1 space-y-1.5 overflow-x-hidden overflow-y-auto px-3 py-3">
        {items.map((item) => {
          const active = isActivePath(pathname, item.href);
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              title={!expanded ? item.label : undefined}
              onClick={() => armIdleClose()}
              className={[
                'group flex min-h-[44px] items-center rounded-[12px] text-sm font-semibold transition-colors duration-150',
                active
                  ? 'bg-[var(--forest-soft)] text-[var(--forest)] shadow-[inset_3px_0_0_var(--forest)]'
                  : 'text-[var(--ink-muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--ink)]',
              ].join(' ')}
            >
              <span className="flex h-11 w-12 shrink-0 items-center justify-center">
                <NavIcon icon={item.icon} active={active} />
              </span>
              <span
                className={[
                  'truncate pr-3 whitespace-nowrap transition-opacity duration-200',
                  expanded ? 'opacity-100' : 'pointer-events-none opacity-0',
                ].join(' ')}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Utilitas Bawah Sidebar: Toggle Tema, Info Akun, & Tombol Logout */}
      <div className="mt-auto space-y-1.5 border-t border-[var(--line)] px-3 py-3">
        <div className="flex min-h-[44px] items-center rounded-[12px]">
          <span className="flex h-11 w-12 shrink-0 items-center justify-center">
            <ThemeToggle initialTheme={initialTheme} />
          </span>
          <span
            className={[
              'truncate pr-3 text-xs font-semibold whitespace-nowrap text-[var(--ink-muted)] transition-opacity duration-200',
              expanded ? 'opacity-100' : 'pointer-events-none opacity-0',
            ].join(' ')}
          >
            Tema layar
          </span>
        </div>

        <Link
          href={accountHref}
          title={!expanded ? `${fullName || 'Pengguna'} · ${accountSubtitle}` : undefined}
          className="flex min-h-[44px] items-center rounded-[12px] transition-colors hover:bg-[var(--surface-soft)]"
        >
          <span className="flex h-11 w-12 shrink-0 items-center justify-center">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--forest)]/35 bg-[var(--forest-soft)] font-display text-xs font-bold text-[var(--forest)]">
              {initials}
            </span>
          </span>
          <span
            className={[
              'min-w-0 overflow-hidden pr-3 whitespace-nowrap transition-opacity duration-200',
              expanded ? 'opacity-100' : 'pointer-events-none opacity-0',
            ].join(' ')}
          >
            <span className="block truncate text-sm font-semibold text-[var(--ink)]">
              {fullName || 'Pengguna'}
            </span>
            <span className="block truncate text-[11px] font-medium text-[var(--ink-muted)]">
              {accountSubtitle}
            </span>
          </span>
        </Link>

        <form action={signOutAction}>
          <button
            type="submit"
            title={!expanded ? APP_COPY.nav.logout : undefined}
            aria-label={APP_COPY.nav.logout}
            className="flex min-h-[44px] w-full items-center rounded-[12px] text-sm font-semibold text-[var(--ink-muted)] transition-colors duration-150 hover:bg-[var(--bad-soft)] hover:text-[var(--bad)] active:scale-[0.98]"
          >
            <span className="flex h-11 w-12 shrink-0 items-center justify-center">
              <LogOut size={19} strokeWidth={1.9} aria-hidden="true" />
            </span>
            <span
              className={[
                'truncate pr-3 whitespace-nowrap transition-opacity duration-200',
                expanded ? 'opacity-100' : 'pointer-events-none opacity-0',
              ].join(' ')}
            >
              {APP_COPY.nav.logout}
            </span>
          </button>
        </form>
      </div>
    </aside>
  );
}

export interface AppShellMobileHeaderProps {
  roleLabel: string;
  initialTheme: ThemePreference;
}

/**
 * Header ringkas khusus mobile (< 900px) yang otomatis tersembunyi ke atas saat pengguna scroll ke bawah
 * dan muncul kembali mulus saat scroll ke atas, sehingga layar belajar jauh lebih lega.
 */
export function AppShellMobileHeader({ roleLabel, initialTheme }: AppShellMobileHeaderProps) {
  const [hidden, setHidden] = useState(false);
  const lastScrollYRef = useRef(0);

  useEffect(() => {
    lastScrollYRef.current = window.scrollY;

    const handleScroll = () => {
      const currentY = window.scrollY;
      const delta = currentY - lastScrollYRef.current;

      if (currentY <= 40) {
        setHidden(false);
      } else if (currentY > 56 && delta > 8) {
        setHidden(true);
      } else if (delta < -8) {
        setHidden(false);
      }

      lastScrollYRef.current = currentY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <header
      className={[
        'sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--surface-glass)] backdrop-blur-md transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform min-[900px]:hidden',
        hidden ? '-translate-y-full' : 'translate-y-0',
      ].join(' ')}
    >
      <div className="mx-auto flex min-h-[60px] w-full items-center justify-between gap-3 px-4 py-2 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href="/"
            className="group inline-flex min-h-[44px] items-center rounded-[12px] px-1"
            aria-label="Ke beranda Nalamatika"
          >
            <NalamatikaLogo size="sm" dualTone />
          </Link>

          <span className="hidden rounded-full border border-[var(--line)] bg-[var(--surface-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink-muted)] sm:inline-flex">
            {roleLabel}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle initialTheme={initialTheme} />

          <form action={signOutAction}>
            <button
              type="submit"
              aria-label={APP_COPY.nav.logout}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] px-3 text-sm font-semibold text-[var(--ink-muted)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--bad-soft)] hover:text-[var(--bad)] active:scale-[0.98]"
            >
              <LogOut size={17} strokeWidth={1.85} aria-hidden="true" />
              <span className="hidden sm:inline">{APP_COPY.nav.logout}</span>
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}

/**
 * Floating Pill Mobile Dock (< 900px):
 * Tab aktif melebar (flex-[2.1]) menampilkan label, sementara tab lain tampil bersih sebagai ikon.
 */
export function AppShellMobileDock({
  items,
  fallbackPath,
}: {
  items: readonly ShellNavItem[];
  fallbackPath: string;
}) {
  const pathname = usePathname() || fallbackPath;

  return (
    <nav
      aria-label="Navigasi cepat"
      className="pointer-events-none fixed inset-x-0 bottom-3 z-30 px-3 pb-[env(safe-area-inset-bottom)] min-[900px]:hidden"
    >
      <div className="pointer-events-auto mx-auto flex max-w-[460px] items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface-glass)] p-1.5 shadow-[var(--shadow-dock)] backdrop-blur-md">
        {items.map((item) => {
          const active = isActivePath(pathname, item.href);
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-label={item.label}
              aria-current={active ? 'page' : undefined}
              className={[
                'flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-full text-xs font-bold transition-all duration-200 ease-[var(--ease-out)] active:scale-[0.96]',
                active
                  ? 'flex-[2.1] bg-[var(--forest)] px-3.5 text-[var(--on-forest)] shadow-[var(--shadow-sm)]'
                  : 'flex-1 px-2 text-[var(--ink-muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--ink)]',
              ].join(' ')}
            >
              <NavIcon icon={item.icon} active={active} />
              {active && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
