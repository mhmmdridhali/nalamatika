'use client';

import { useState, useTransition } from 'react';
import { Moon, Sun } from 'lucide-react';
import { setThemePreferenceAction } from '@/lib/actions/auth';
import type { ThemePreference } from '@/lib/theme/preference';

export interface ThemeToggleProps {
  initialTheme: ThemePreference;
  className?: string;
}

/**
 * Tombol pengalih tema global 1-klik (Terang <-> Gelap) dengan ikon matahari dan bulan.
 */
export function ThemeToggle({ initialTheme, className = '' }: ThemeToggleProps) {
  const [theme, setTheme] = useState<ThemePreference>(initialTheme);
  const [isPending, startTransition] = useTransition();

  function handleToggle() {
    const nextTheme: ThemePreference = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    document.documentElement.setAttribute('data-theme', nextTheme);

    startTransition(async () => {
      await setThemePreferenceAction(nextTheme);
    });
  }

  const isDark = theme === 'dark';
  const label = isDark
    ? 'Mode Gelap aktif. Klik untuk pindah ke Mode Terang.'
    : 'Mode Terang aktif. Klik untuk pindah ke Mode Gelap.';

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={isPending}
      aria-label={label}
      aria-pressed={isDark}
      title={isDark ? 'Pindah ke Mode Terang' : 'Pindah ke Mode Gelap'}
      className={[
        'inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[12px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)] transition-all duration-150 hover:border-[var(--line-strong)] hover:bg-[var(--surface-soft)] hover:text-[var(--ink)] active:scale-[0.96]',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {isDark ? (
        <Moon size={19} strokeWidth={1.9} aria-hidden="true" />
      ) : (
        <Sun size={19} strokeWidth={1.9} aria-hidden="true" />
      )}
    </button>
  );
}
