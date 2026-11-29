import { cookies } from 'next/headers';
import Link from 'next/link';
import { LogOut } from 'lucide-react';
import type { ReactNode } from 'react';
import { NalamatikaLogo } from '@/components/brand/nalamatika-logo';
import {
  AppShellMobileDock,
  AppShellSidebarNav,
  type ShellNavItem,
} from '@/components/layout/app-shell-nav';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { signOutAction } from '@/lib/actions/auth';
import type { UserRole } from '@/lib/auth/redirect';
import { APP_COPY } from '@/lib/config/copy';
import { parseThemePreference, THEME_COOKIE_NAME } from '@/lib/theme/preference';

export interface AppShellProps {
  role: UserRole;
  fullName: string;
  currentPath: string;
  surfaceMode?: 'student' | 'teacher' | 'admin';
  background?: 'plain' | 'graph';
  children: ReactNode;
}

function getNavItems(role: UserRole): ShellNavItem[] {
  if (role === 'student') {
    return [
      { key: 'learn', label: APP_COPY.nav.student.learn, href: '/belajar', icon: 'compass' },
      {
        key: 'progress',
        label: APP_COPY.nav.student.progress,
        href: '/kemajuan',
        icon: 'trending',
      },
      { key: 'profile', label: APP_COPY.nav.student.profile, href: '/profil', icon: 'user' },
    ];
  }

  // Superadmin selalu melihat navigasi Admin yang bersih (tanpa switcher Tampilan Guru dan tanpa duplikat Profil)
  if (role === 'superadmin') {
    return [
      { key: 'teachers', label: APP_COPY.nav.admin.teachers, href: '/admin/guru', icon: 'shield' },
      { key: 'content', label: APP_COPY.nav.admin.content, href: '/guru/konten', icon: 'book' },
      { key: 'system', label: APP_COPY.nav.admin.system, href: '/admin/sistem', icon: 'server' },
      { key: 'profile', label: APP_COPY.nav.student.profile, href: '/profil', icon: 'user' },
    ];
  }

  if (role === 'teacher') {
    return [
      { key: 'home', label: APP_COPY.nav.teacher.home, href: '/guru', icon: 'home' },
      {
        key: 'students',
        label: APP_COPY.nav.teacher.students,
        href: '/guru/siswa',
        icon: 'users',
      },
      {
        key: 'content',
        label: APP_COPY.nav.teacher.content,
        href: '/guru/konten',
        icon: 'book',
      },
      {
        key: 'settings',
        label: APP_COPY.nav.teacher.settings,
        href: '/guru/pengaturan',
        icon: 'settings',
      },
      { key: 'profile', label: APP_COPY.nav.student.profile, href: '/profil', icon: 'user' },
    ];
  }

  return [{ key: 'profile', label: APP_COPY.nav.student.profile, href: '/profil', icon: 'user' }];
}

/**
 * Kerangka tata letak terautentikasi Nalamatika v2:
 * - Desktop (>= 900px): tata letak fluid lega dengan rel navigasi kiri sticky
 * - Mobile (< 900px): Floating Pill Mobile Dock melayang di bagian bawah
 */
export async function AppShell({
  role,
  fullName,
  currentPath,
  background = 'plain',
  children,
}: AppShellProps) {
  const cookieStore = await cookies();
  const initialTheme = parseThemePreference(cookieStore.get(THEME_COOKIE_NAME)?.value);
  const navItems = getNavItems(role);

  return (
    <div
      className={
        background === 'graph' ? 'bg-graph-paper min-h-dvh' : 'min-h-dvh bg-[var(--paper)]'
      }
    >
      {/* Bilah atas terpadu */}
      <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--surface-glass)] backdrop-blur-md">
        <div className="mx-auto flex min-h-[64px] w-full max-w-[1440px] items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              className="group inline-flex min-h-[44px] items-center rounded-[12px] px-1"
              aria-label="Ke beranda Nalamatika"
            >
              <NalamatikaLogo size="sm" dualTone />
            </Link>

            <span className="hidden rounded-full border border-[var(--line)] bg-[var(--surface-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink-muted)] sm:inline-flex">
              {APP_COPY.roles[role]}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/profil"
              className="hidden min-h-[44px] max-w-[200px] items-center truncate rounded-[12px] px-2.5 text-sm font-medium text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-soft)] hover:text-[var(--ink)] md:inline-flex"
              title="Buka profil akun"
            >
              {fullName || 'Pengguna'}
            </Link>

            <ThemeToggle initialTheme={initialTheme} />

            <form action={signOutAction}>
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] px-3 text-sm font-semibold text-[var(--ink-muted)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--surface-soft)] hover:text-[var(--ink)] active:scale-[0.98]"
              >
                <LogOut size={17} strokeWidth={1.85} aria-hidden="true" />
                <span className="hidden sm:inline">{APP_COPY.nav.logout}</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1440px] gap-6 px-4 pt-6 pb-28 sm:px-6 min-[900px]:pb-10 lg:gap-8 lg:px-8">
        <AppShellSidebarNav items={navItems} fallbackPath={currentPath} />

        <main id="konten-utama" className="min-w-0 flex-1">
          {children}
        </main>
      </div>

      <AppShellMobileDock items={navItems} fallbackPath={currentPath} />
    </div>
  );
}
