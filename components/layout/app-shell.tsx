import Link from 'next/link';
import {
  BookOpen,
  Compass,
  Home,
  LogOut,
  Server,
  Settings,
  ShieldCheck,
  TrendingUp,
  User,
  Users,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { signOutAction } from '@/lib/actions/auth';
import type { UserRole } from '@/lib/auth/redirect';
import { APP_COPY } from '@/lib/config/copy';

interface NavItem {
  key: string;
  label: string;
  href: string | null;
  icon:
    'compass' | 'trending' | 'user' | 'home' | 'users' | 'book' | 'settings' | 'shield' | 'server';
  soonTag?: string;
}

export interface AppShellProps {
  role: UserRole;
  fullName: string;
  currentPath: string;
  surfaceMode?: 'student' | 'teacher' | 'admin';
  background?: 'plain' | 'graph';
  children: ReactNode;
}

function getNavItems(role: UserRole, surfaceMode?: 'student' | 'teacher' | 'admin'): NavItem[] {
  if (role === 'student') {
    return [
      { key: 'learn', label: APP_COPY.nav.student.learn, href: '/belajar', icon: 'compass' },
      {
        key: 'progress',
        label: APP_COPY.nav.student.progress,
        href: null,
        icon: 'trending',
        soonTag: 'M5',
      },
      { key: 'profile', label: APP_COPY.nav.student.profile, href: '/profil', icon: 'user' },
    ];
  }

  if (role === 'superadmin' && surfaceMode !== 'teacher') {
    return [
      { key: 'teachers', label: APP_COPY.nav.admin.teachers, href: '/admin/guru', icon: 'shield' },
      {
        key: 'system',
        label: APP_COPY.nav.admin.system,
        href: null,
        icon: 'server',
        soonTag: 'M9',
      },
      { key: 'profile', label: APP_COPY.nav.student.profile, href: '/profil', icon: 'user' },
    ];
  }

  if (role === 'teacher' || (role === 'superadmin' && surfaceMode === 'teacher')) {
    return [
      { key: 'home', label: APP_COPY.nav.teacher.home, href: '/guru', icon: 'home' },
      {
        key: 'students',
        label: APP_COPY.nav.teacher.students,
        href: null,
        icon: 'users',
        soonTag: 'M6',
      },
      {
        key: 'content',
        label: APP_COPY.nav.teacher.content,
        href: null,
        icon: 'book',
        soonTag: 'M3',
      },
      {
        key: 'settings',
        label: APP_COPY.nav.teacher.settings,
        href: '/guru/pengaturan',
        icon: 'settings',
      },
    ];
  }

  return [{ key: 'profile', label: APP_COPY.nav.student.profile, href: '/profil', icon: 'user' }];
}

function NavIcon({ icon }: { icon: NavItem['icon'] }) {
  const props = { size: 20, strokeWidth: 1.75, 'aria-hidden': true as const };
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

function isActivePath(currentPath: string, href: string | null): boolean {
  if (!href) return false;
  if (href === '/guru') {
    return currentPath === '/guru';
  }
  return currentPath === href || currentPath.startsWith(`${href}/`);
}

/**
 * Kerangka tata letak terautentikasi (Design.md bagian 6).
 * Navigasi bawah pada HP (< 1024px) dan rel kiri pada tablet lanskap/laptop (>= 1024px).
 */
export function AppShell({
  role,
  fullName,
  currentPath,
  surfaceMode,
  background = 'plain',
  children,
}: AppShellProps) {
  const navItems = getNavItems(role, surfaceMode);
  const showAdminSwitcher = role === 'superadmin';
  const isInTeacherView = surfaceMode === 'teacher';

  return (
    <div
      className={
        background === 'graph' ? 'bg-graph-paper min-h-dvh' : 'min-h-dvh bg-[var(--paper)]'
      }
    >
      {/* Bilah atas */}
      <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--surface)]">
        <div className="mx-auto flex w-full max-w-[1080px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] px-1 text-[var(--ink)]"
            >
              <svg
                width="26"
                height="22"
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
              <span className="font-display text-lg font-bold tracking-tight">
                {APP_COPY.brandName}
              </span>
            </Link>

            <span className="hidden rounded-full border border-[var(--line)] bg-[var(--paper)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink-muted)] sm:inline-flex">
              {APP_COPY.roles[role]}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {showAdminSwitcher && (
              <Link
                href={isInTeacherView ? '/admin/guru' : '/guru'}
                className="inline-flex min-h-[44px] items-center rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
              >
                {isInTeacherView
                  ? APP_COPY.nav.admin.switchToAdmin
                  : APP_COPY.nav.admin.switchToTeacher}
              </Link>
            )}

            <span className="hidden max-w-[180px] truncate text-sm text-[var(--ink-muted)] md:inline">
              {fullName || 'Pengguna'}
            </span>

            <form action={signOutAction}>
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] px-3 text-sm font-semibold text-[var(--ink-muted)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
              >
                <LogOut size={18} strokeWidth={1.75} aria-hidden="true" />
                <span>{APP_COPY.nav.logout}</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1080px] gap-6 px-4 pt-6 pb-24 sm:px-6 lg:pb-12">
        {/* Rel navigasi kiri (>= 1024px) */}
        <aside aria-label="Navigasi utama" className="hidden w-[220px] shrink-0 lg:block">
          <nav className="sticky top-[76px] space-y-1.5 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-3">
            {navItems.map((item) => {
              const active = isActivePath(currentPath, item.href);
              if (!item.href) {
                return (
                  <div
                    key={item.key}
                    aria-disabled="true"
                    title={`Tersedia pada ${item.soonTag ?? 'tahap berikutnya'}`}
                    className="flex min-h-[44px] items-center justify-between rounded-[12px] px-3 py-2 text-sm font-medium text-[var(--ink-muted)] opacity-60"
                  >
                    <span className="flex items-center gap-2.5">
                      <NavIcon icon={item.icon} />
                      <span>{item.label}</span>
                    </span>
                    {item.soonTag && (
                      <span className="rounded-full border border-[var(--line)] px-2 py-0.5 text-xs">
                        {item.soonTag}
                      </span>
                    )}
                  </div>
                );
              }

              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={[
                    'flex min-h-[44px] items-center gap-2.5 rounded-[12px] px-3 py-2 text-sm font-semibold transition-colors duration-120',
                    active
                      ? 'bg-[var(--forest-soft)] text-[var(--forest)]'
                      : 'text-[var(--ink)] hover:bg-[var(--paper)]',
                  ].join(' ')}
                >
                  <NavIcon icon={item.icon} />
                  <span>{item.label}</span>
                </Link>
              );
            })}

            {role === 'superadmin' && (
              <Link
                href="/profil"
                aria-current={isActivePath(currentPath, '/profil') ? 'page' : undefined}
                className={[
                  'flex min-h-[44px] items-center gap-2.5 rounded-[12px] px-3 py-2 text-sm font-semibold transition-colors duration-120',
                  isActivePath(currentPath, '/profil')
                    ? 'bg-[var(--forest-soft)] text-[var(--forest)]'
                    : 'text-[var(--ink)] hover:bg-[var(--paper)]',
                ].join(' ')}
              >
                <User size={20} strokeWidth={1.75} aria-hidden="true" />
                <span>{APP_COPY.nav.student.profile}</span>
              </Link>
            )}
          </nav>
        </aside>

        <main className="min-w-0 flex-1">{children}</main>
      </div>

      {/* Navigasi bawah (< 1024px) */}
      <nav
        aria-label="Navigasi bawah"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--line)] bg-[var(--surface)] pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div className="mx-auto flex max-w-[640px] items-stretch justify-around px-2 py-1">
          {navItems.map((item) => {
            const active = isActivePath(currentPath, item.href);
            if (!item.href) {
              return (
                <span
                  key={item.key}
                  aria-disabled="true"
                  className="flex min-h-[48px] min-w-[64px] flex-col items-center justify-center gap-0.5 rounded-[12px] px-2 py-1 text-xs font-medium text-[var(--ink-muted)] opacity-55"
                >
                  <NavIcon icon={item.icon} />
                  <span>{item.label}</span>
                </span>
              );
            }

            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={[
                  'flex min-h-[48px] min-w-[64px] flex-col items-center justify-center gap-0.5 rounded-[12px] px-3 py-1 text-xs font-semibold',
                  active
                    ? 'bg-[var(--forest-soft)] text-[var(--forest)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]',
                ].join(' ')}
              >
                <NavIcon icon={item.icon} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
