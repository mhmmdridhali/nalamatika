import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import {
  AppShellCollapsibleSidebar,
  AppShellMobileDock,
  AppShellMobileHeader,
  type ShellNavItem,
} from '@/components/layout/app-shell-nav';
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

  // Superadmin selalu melihat navigasi Admin yang bersih (5 menu tanpa switcher Tampilan Guru dan tanpa duplikat Profil)
  if (role === 'superadmin') {
    return [
      { key: 'home', label: APP_COPY.nav.admin.home, href: '/admin', icon: 'home' },
      { key: 'teachers', label: APP_COPY.nav.admin.teachers, href: '/admin/guru', icon: 'shield' },
      { key: 'students', label: APP_COPY.nav.admin.students, href: '/admin/siswa', icon: 'users' },
      { key: 'content', label: APP_COPY.nav.admin.content, href: '/admin/konten', icon: 'book' },
      { key: 'system', label: APP_COPY.nav.admin.system, href: '/admin/sistem', icon: 'server' },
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
        key: 'widgets',
        label: APP_COPY.nav.teacher.widgets,
        href: '/guru/widget',
        icon: 'sliders',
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

/**
 * Kerangka tata letak terautentikasi Nalamatika v2:
 * - Desktop (>= 900px): Tanpa top navbar, sidebar kiri collapsible (hover + auto-close + logout)
 * - Mobile (< 900px): Header ringkas auto-hide saat scroll ke bawah + Floating Pill Mobile Dock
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
  const roleLabel = APP_COPY.roles[role];
  const accountHref =
    role === 'teacher' ? '/guru/pengaturan' : role === 'superadmin' ? '/admin/sistem' : '/profil';
  const accountSubtitle =
    role === 'teacher'
      ? 'Pengaturan akun'
      : role === 'superadmin'
        ? 'Pengaturan sistem & akun'
        : 'Lihat profil';

  return (
    <div
      className={
        background === 'graph' ? 'bg-graph-paper min-h-dvh' : 'min-h-dvh bg-[var(--paper)]'
      }
    >
      <AppShellMobileHeader roleLabel={roleLabel} initialTheme={initialTheme} />

      <AppShellCollapsibleSidebar
        items={navItems}
        fallbackPath={currentPath}
        fullName={fullName}
        roleLabel={roleLabel}
        initialTheme={initialTheme}
        accountHref={accountHref}
        accountSubtitle={accountSubtitle}
      />

      <div className="min-[900px]:pl-[72px]">
        <main
          id="konten-utama"
          className="mx-auto w-full max-w-[1360px] px-4 pt-5 pb-[calc(7rem+env(safe-area-inset-bottom))] sm:px-6 min-[900px]:py-8 lg:px-8"
        >
          {children}
        </main>
      </div>

      <AppShellMobileDock items={navItems} fallbackPath={currentPath} />
    </div>
  );
}
