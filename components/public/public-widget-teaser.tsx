import Link from 'next/link';
import { ArrowRight, SlidersHorizontal } from 'lucide-react';
import { getFeaturedPublicWidgets } from '@/components/widgets/public-widget-catalog';
import { REGISTERED_WIDGETS } from '@/components/widgets/registry';
import { WidgetThumbnail } from '@/components/widgets/widget-thumbnail';
import { APP_COPY } from '@/lib/config/copy';

/**
 * Teaser ringkas 3 widget unggulan untuk Landing Page publik (`/`):
 * menggunakan SVG miniatur statis agar bundle landing page tetap ringan tanpa KaTeX.
 */
export function PublicWidgetTeaser() {
  const featuredWidgets = getFeaturedPublicWidgets();
  const totalWidgets = Object.keys(REGISTERED_WIDGETS).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {featuredWidgets.map((item) => (
          <article
            key={item.key}
            className="group relative flex flex-col justify-between gap-3.5 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] transition-all duration-200 ease-[var(--ease-out)] hover:-translate-y-0.5 hover:border-[var(--forest)] hover:shadow-[var(--shadow-md)] motion-reduce:transition-none"
          >
            <div className="space-y-3">
              <WidgetThumbnail widgetKey={item.key} className="h-[108px] w-full" />

              <div className="flex items-center justify-between gap-2">
                <span className="shrink-0 rounded-full border border-[var(--forest)] bg-[var(--forest-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--forest)]">
                  {item.unitCode}
                </span>
                <span className="min-w-0 truncate rounded-full border border-[var(--line)] bg-[var(--paper)] px-2.5 py-0.5 text-right text-xs font-semibold text-[var(--ink-muted)]">
                  {item.topic}
                </span>
              </div>

              <div className="space-y-1">
                <h3 className="font-display text-lg leading-[1.25] font-bold text-[var(--ink)]">
                  <Link
                    href="/widget"
                    className="inline-flex min-h-[44px] items-center transition-colors after:absolute after:inset-0 after:content-[''] group-hover:text-[var(--forest)]"
                  >
                    {item.title}
                  </Link>
                </h3>
                <p className="line-clamp-2 text-sm leading-[1.55] text-[var(--ink-muted)]">
                  {item.description}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-[var(--line)] pt-3 text-sm font-semibold text-[var(--forest)]">
              <span className="text-xs font-semibold text-[var(--ink-muted)]">
                Langsung di browser
              </span>
              <span
                aria-hidden="true"
                className="inline-flex min-h-[44px] items-center gap-1 rounded-[10px] px-2 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:underline"
              >
                <span>Coba interaktif</span>
                <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
              </span>
            </div>
          </article>
        ))}
      </div>

      <div className="flex flex-col items-start justify-between gap-4 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[var(--forest-soft)] text-[var(--forest)]">
            <SlidersHorizontal size={20} strokeWidth={1.85} aria-hidden="true" />
          </span>
          <div>
            <p className="font-display text-base font-bold text-[var(--ink)]">
              {totalWidgets} simulasi &amp; grafik siap dicoba langsung
            </p>
            <p className="text-xs leading-relaxed text-[var(--ink-muted)] sm:text-sm">
              Mencakup eksponen, logaritma, barisan, SPLDV/PtLDV, kuadrat, trigonometri, statistika,
              hingga peluang.
            </p>
          </div>
        </div>

        <Link
          href="/widget"
          className="inline-flex min-h-[48px] w-full shrink-0 items-center justify-center gap-2 rounded-[12px] border border-transparent border-b-2 border-b-[var(--forest-press)] bg-[var(--forest)] px-5 py-3 text-sm font-semibold whitespace-nowrap text-[var(--on-forest)] transition-all duration-150 hover:brightness-95 active:translate-y-[1px] sm:w-auto sm:text-base"
        >
          <span>{APP_COPY.publicWidgets.teaserCta}</span>
          <ArrowRight size={17} strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
