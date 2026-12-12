import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, SlidersHorizontal } from 'lucide-react';
import { PublicFooter } from '@/components/public/public-footer';
import { PublicHeader } from '@/components/public/public-header';
import { BabDivider } from '@/components/ui/bab-divider';
import { REGISTERED_WIDGETS } from '@/components/widgets/registry';
import { WidgetLibraryBrowser } from '@/components/widgets/widget-library-browser';
import { APP_COPY } from '@/lib/config/copy';

export const metadata: Metadata = {
  title: 'Pustaka Widget Interaktif — NalaMatika',
  description: APP_COPY.publicWidgets.pageSubtitle,
};

export default function PublicWidgetPage() {
  const totalWidgets = Object.keys(REGISTERED_WIDGETS).length;

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--paper)] text-[var(--ink)]">
      <PublicHeader />

      <main
        id="konten-utama"
        className="mx-auto w-full max-w-[1152px] flex-1 space-y-6 px-4 pt-6 pb-16 sm:px-6 sm:pt-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/#katalog"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)]"
          >
            <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>{APP_COPY.publicWidgets.backToCatalog}</span>
          </Link>

          <span className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--forest-soft)] bg-[var(--forest-soft)] px-3.5 py-1 text-xs font-bold text-[var(--forest)]">
            <SlidersHorizontal size={14} strokeWidth={1.85} aria-hidden="true" />
            <span>{totalWidgets} widget interaktif · Siap dicoba langsung</span>
          </span>
        </div>

        <header className="space-y-3 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6">
          <BabDivider label={APP_COPY.publicWidgets.pageEyebrow} />
          <div className="space-y-1.5">
            <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[36px]">
              {APP_COPY.publicWidgets.pageTitle}
            </h1>
            <p className="max-w-[68ch] text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
              {APP_COPY.publicWidgets.pageSubtitle}
            </p>
          </div>
        </header>

        <WidgetLibraryBrowser variant="public" />
      </main>

      <PublicFooter />
    </div>
  );
}
