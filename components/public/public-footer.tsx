import Link from 'next/link';
import { NalamatikaLogo } from '@/components/brand/nalamatika-logo';
import { APP_COPY } from '@/lib/config/copy';

export interface PublicFooterProps {
  hasMobileDock?: boolean;
}

/**
 * Footer standar multi-kolom untuk seluruh halaman publik Nalamatika.
 */
export function PublicFooter({ hasMobileDock = true }: PublicFooterProps) {
  return (
    <footer
      className={`border-t border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] ${
        hasMobileDock ? 'pb-24 min-[900px]:pb-0' : ''
      }`}
    >
      <div className="mx-auto w-full max-w-[1152px] px-4 py-10 sm:px-6 lg:py-12">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="space-y-3 md:col-span-5">
            <Link
              href="/"
              className="group inline-flex min-h-[44px] items-center rounded-[12px] px-1"
              aria-label="Ke beranda Nalamatika"
            >
              <NalamatikaLogo size="md" dualTone />
            </Link>
            <p className="max-w-[38ch] text-sm leading-relaxed text-[var(--ink-muted)]">
              Media belajar matematika SMA Kelas X–XII untuk belajar mandiri dan bimbingan guru.
            </p>
          </div>

          <div className="space-y-2 md:col-span-3">
            <h2 className="font-display text-sm font-bold tracking-wide text-[var(--ink)] uppercase">
              Belajar
            </h2>
            <ul className="space-y-0 text-sm text-[var(--ink-muted)]">
              <li>
                <Link
                  href="/#katalog"
                  className="inline-flex min-h-[44px] items-center hover:text-[var(--forest)]"
                >
                  Katalog Bab
                </Link>
              </li>
              <li>
                <Link
                  href="/widget"
                  className="inline-flex min-h-[44px] items-center hover:text-[var(--forest)]"
                >
                  {APP_COPY.publicWidgets.footerLabel}
                </Link>
              </li>
              <li>
                <Link
                  href="/?kelas=10#katalog"
                  className="inline-flex min-h-[44px] items-center hover:text-[var(--forest)]"
                >
                  Kelas X
                </Link>
              </li>
              <li>
                <Link
                  href="/?kelas=11#katalog"
                  className="inline-flex min-h-[44px] items-center hover:text-[var(--forest)]"
                >
                  Kelas XI
                </Link>
              </li>
              <li>
                <Link
                  href="/?kelas=12#katalog"
                  className="inline-flex min-h-[44px] items-center hover:text-[var(--forest)]"
                >
                  Kelas XII
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2 md:col-span-4">
            <h2 className="font-display text-sm font-bold tracking-wide text-[var(--ink)] uppercase">
              Akun &amp; Info
            </h2>
            <ul className="space-y-0 text-sm text-[var(--ink-muted)]">
              <li>
                <Link
                  href="/masuk"
                  className="inline-flex min-h-[44px] items-center hover:text-[var(--forest)]"
                >
                  Masuk
                </Link>
              </li>
              <li>
                <Link
                  href="/masuk?mode=daftar"
                  className="inline-flex min-h-[44px] items-center hover:text-[var(--forest)]"
                >
                  Daftar Akun Siswa
                </Link>
              </li>
              <li>
                <Link
                  href="/kebijakan-privasi"
                  className="inline-flex min-h-[44px] items-center hover:text-[var(--forest)]"
                >
                  Kebijakan Privasi
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-6 text-xs text-[var(--ink-muted)]">
          <p>© 2026 Nalamatika</p>
          <p>Tanpa iklan · Privasi siswa terjaga</p>
        </div>
      </div>
    </footer>
  );
}
