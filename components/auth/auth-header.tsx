import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { NalamatikaLogo } from '@/components/brand/nalamatika-logo';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import type { ThemePreference } from '@/lib/theme/preference';

export interface AuthHeaderProps {
  initialTheme: ThemePreference;
}

/**
 * Header sederhana khusus halaman autentikasi dan dokumen sekunder (/masuk, /atur-ulang-sandi, /kebijakan-privasi):
 * kiri logo brand, tengah bersih, kanan toggle tema + tombol kembali ke beranda.
 */
export function AuthHeader({ initialTheme }: AuthHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--surface-glass)] backdrop-blur-md">
      <div className="mx-auto flex min-h-[60px] w-full max-w-[1152px] items-center justify-between gap-3 px-4 py-2 sm:px-6">
        <Link
          href="/"
          className="group inline-flex min-h-[44px] shrink-0 items-center rounded-[12px] px-1"
          aria-label="Beranda Nalamatika"
        >
          <span className="sm:hidden">
            <NalamatikaLogo size="sm" dualTone />
          </span>
          <span className="hidden sm:inline-flex">
            <NalamatikaLogo size="md" dualTone />
          </span>
        </Link>

        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle initialTheme={initialTheme} />

          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold whitespace-nowrap text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)]"
          >
            <ArrowLeft size={16} strokeWidth={1.85} aria-hidden="true" />
            <span className="hidden sm:inline">Kembali ke beranda</span>
            <span className="sm:hidden">Beranda</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
