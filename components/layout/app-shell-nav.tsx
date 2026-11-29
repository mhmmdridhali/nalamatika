'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BookOpen,
  Compass,
  Home,
  Server,
  Settings,
  ShieldCheck,
  TrendingUp,
  User,
  Users,
} from 'lucide-react';

export type ShellNavIcon =
  'compass' | 'trending' | 'user' | 'home' | 'users' | 'book' | 'settings' | 'shield' | 'server';

export interface ShellNavItem {
  key: string;
  label: string;
  href: string;
  icon: ShellNavIcon;
}

function NavIcon({ icon, active }: { icon: ShellNavIcon; active: boolean }) {
  const props = {
    size: 20,
    strokeWidth: active ? 2.15 : 1.75,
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
    case 'settings':
      return <Settings {...props} />;
    case 'shield':
      return <ShieldCheck {...props} />;
    case 'server':
      return <Server {...props} />;
  }
}

function isActivePath(currentPath: string, href: string): boolean {
  if (href === '/guru') {
    return currentPath === '/guru';
  }
  return currentPath === href || currentPath.startsWith(`${href}/`);
}

export function AppShellSidebarNav({
  items,
  fallbackPath,
}: {
  items: readonly ShellNavItem[];
  fallbackPath: string;
}) {
  const pathname = usePathname() || fallbackPath;

  return (
    <aside aria-label="Navigasi utama" className="hidden w-[236px] shrink-0 min-[900px]:block">
      <nav className="sticky top-[84px] space-y-1.5 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-3 shadow-[var(--shadow-sm)]">
        {items.map((item) => {
          const active = isActivePath(pathname, item.href);
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={[
                'group flex min-h-[44px] items-center gap-3 rounded-[12px] px-3.5 py-2.5 text-sm font-semibold transition-all duration-150 ease-[var(--ease-out)]',
                active
                  ? 'bg-[var(--forest-soft)] text-[var(--forest)] shadow-[inset_3px_0_0_var(--forest)]'
                  : 'text-[var(--ink-muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--ink)]',
              ].join(' ')}
            >
              <NavIcon icon={item.icon} active={active} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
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
      <div className="pointer-events-auto mx-auto flex max-w-[460px] items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface-glass)] p-1.5 backdrop-blur-md shadow-[var(--shadow-dock)]">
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
