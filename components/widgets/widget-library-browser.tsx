'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  Lightbulb,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { filterRegisteredWidgets } from '@/components/widgets/public-widget-catalog';
import {
  getWidgetUnitOptions,
  REGISTERED_WIDGETS,
  WidgetBlockView,
  type RegisteredWidgetMeta,
} from '@/components/widgets/registry';
import { WidgetThumbnail } from '@/components/widgets/widget-thumbnail';
import { APP_COPY } from '@/lib/config/copy';

const PAGE_SIZE = 6;

export interface WidgetLibraryBrowserProps {
  variant: 'teacher' | 'public';
}

/**
 * Komponen bersama Pustaka Widget Interaktif untuk area Guru maupun halaman Publik (/widget):
 * menampilkan katalog visual seluruh widget terdaftar, filter bab & pencarian instan,
 * paginasi, dan modal sandbox uji coba langsung.
 */
export function WidgetLibraryBrowser({ variant }: WidgetLibraryBrowserProps) {
  const isPublic = variant === 'public';

  const widgetList = useMemo(() => Object.values(REGISTERED_WIDGETS), []);
  const unitOptions = useMemo(() => getWidgetUnitOptions(), []);

  const [unitFilter, setUnitFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [activeWidget, setActiveWidget] = useState<RegisteredWidgetMeta | null>(null);

  const filteredWidgets = useMemo(
    () => filterRegisteredWidgets(widgetList, { unitFilter, searchQuery }),
    [searchQuery, unitFilter, widgetList],
  );

  const totalPages = Math.max(1, Math.ceil(filteredWidgets.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const endIdx = Math.min(startIdx + PAGE_SIZE, filteredWidgets.length);
  const paginatedWidgets = filteredWidgets.slice(startIdx, endIdx);

  const hasActiveFilter = searchQuery.trim().length > 0 || unitFilter !== 'all';

  function resetFilters() {
    setSearchQuery('');
    setUnitFilter('all');
    setCurrentPage(1);
  }

  const filterControlMinHeight = isPublic ? 'min-h-[44px]' : 'min-h-[40px]';

  return (
    <div className="space-y-5">
      {/* Bar filter ringkas: pencarian + dropdown bab */}
      <section
        aria-label="Filter pustaka widget"
        className="flex flex-col gap-2.5 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-3.5 sm:flex-row sm:items-center sm:justify-between lg:flex-nowrap sm:p-4"
      >
        <div className="relative flex-1">
          <Search
            size={16}
            strokeWidth={1.75}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--ink-muted)]"
          />
          <input
            id="widget-library-search"
            name="widgetSearch"
            type="search"
            autoComplete="off"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Cari judul, topik, atau fitur widget..."
            aria-label="Cari widget di pustaka"
            className={`${filterControlMinHeight} w-full rounded-[11px] border border-[var(--line-strong)] bg-[var(--paper)] ${
              isPublic ? 'pr-12' : 'pr-11'
            } pl-9 text-base text-[var(--ink)] placeholder:text-[var(--ink-muted)] sm:text-sm`}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setCurrentPage(1);
              }}
              aria-label="Hapus pencarian widget"
              className={`absolute top-1/2 right-0.5 inline-flex -translate-y-1/2 items-center justify-center rounded-[8px] text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-soft)] hover:text-[var(--ink)] ${
                isPublic ? 'h-11 w-11' : 'right-1 h-9 w-9'
              }`}
            >
              <X size={15} strokeWidth={1.85} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 lg:shrink-0">
          <div className="relative flex w-full items-center sm:w-[200px]">
            <select
              id="widget-library-unit-filter"
              name="widgetUnitFilter"
              value={unitFilter}
              onChange={(e) => {
                setUnitFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter berdasarkan bab"
              className={`${filterControlMinHeight} w-full appearance-none rounded-[11px] border border-[var(--line-strong)] bg-[var(--paper)] py-2 pr-9 pl-3 text-base font-semibold text-[var(--ink)] sm:text-sm`}
            >
              <option value="all">Semua bab ({widgetList.length})</option>
              {unitOptions.map((opt) => (
                <option key={opt.unitCode} value={opt.unitCode}>
                  {opt.unitCode} ({opt.count} widget)
                </option>
              ))}
            </select>
            <ChevronDown
              size={16}
              strokeWidth={1.85}
              aria-hidden="true"
              className="pointer-events-none absolute right-3 text-[var(--ink-muted)]"
            />
          </div>

          {hasActiveFilter && (
            <Button
              type="button"
              variant="tertiary"
              size={isPublic ? 'md' : 'xs'}
              onClick={resetFilters}
            >
              <RotateCcw size={13} strokeWidth={1.85} aria-hidden="true" />
              <span>Reset filter</span>
            </Button>
          )}

          <span className="tabular-nums shrink-0 text-xs font-semibold text-[var(--ink-muted)]">
            {filteredWidgets.length} dari {widgetList.length} widget
          </span>
        </div>
      </section>

      {/* Grid Kartu Pustaka Widget */}
      {filteredWidgets.length === 0 ? (
        <div className="rounded-[16px] border border-dashed border-[var(--line-strong)] bg-[var(--surface)] px-5 py-10 text-center">
          <p className="font-display text-base font-bold text-[var(--ink)]">
            Widget tidak ditemukan
          </p>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Ubah kata kunci pencarian atau pilih &ldquo;Semua bab&rdquo; pada dropdown filter.
          </p>
          {hasActiveFilter && (
            <div className="mt-4 flex justify-center">
              <Button
                type="button"
                variant="secondary"
                size={isPublic ? 'md' : 'sm'}
                onClick={resetFilters}
              >
                <RotateCcw size={14} strokeWidth={1.85} aria-hidden="true" />
                <span>Reset filter</span>
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {paginatedWidgets.map((item) => (
              <article
                key={item.key}
                className="flex flex-col justify-between gap-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4 transition-colors duration-150 hover:border-[var(--line-strong)] motion-reduce:transition-none"
              >
                <div className="space-y-2.5">
                  <WidgetThumbnail widgetKey={item.key} className="h-[96px] w-full" />

                  <div className="flex items-center justify-between gap-2">
                    <span className="shrink-0 rounded-full border border-[var(--forest)] bg-[var(--forest-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--forest)]">
                      {item.unitCode}
                    </span>
                    <span className="min-w-0 truncate rounded-full border border-[var(--line)] bg-[var(--paper)] px-2.5 py-0.5 text-right text-xs font-semibold text-[var(--ink-muted)]">
                      {item.topic}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <h2 className="font-display text-base font-bold leading-snug text-[var(--ink)]">
                      {item.title}
                    </h2>
                    <p className="line-clamp-2 text-xs leading-relaxed text-[var(--ink-muted)]">
                      {item.description}
                    </p>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  size={isPublic ? 'md' : 'sm'}
                  fullWidth
                  onClick={() => setActiveWidget(item)}
                >
                  <Eye size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>Coba &amp; lihat detail</span>
                </Button>
              </article>
            ))}
          </div>

          {totalPages > 1 && (
            <nav
              aria-label="Navigasi halaman pustaka widget"
              className="flex flex-col items-center justify-between gap-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] px-4 py-3 sm:flex-row"
            >
              <p className="tabular-nums text-xs font-semibold text-[var(--ink-muted)]">
                Menampilkan {startIdx + 1}–{endIdx} dari {filteredWidgets.length} widget
              </p>

              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                  disabled={safePage <= 1}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-[12px] border border-[var(--line-strong)] bg-[var(--paper)] px-3 text-xs font-semibold text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--forest-soft)] disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:transition-none"
                >
                  <ChevronLeft size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>Sebelumnya</span>
                </button>

                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => {
                  const isActive = pageNum === safePage;
                  return (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => setCurrentPage(pageNum)}
                      aria-label={`Halaman ${pageNum}`}
                      aria-current={isActive ? 'page' : undefined}
                      className={[
                        'tabular-nums inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[12px] border px-3 text-xs font-bold transition-colors duration-150 motion-reduce:transition-none',
                        isActive
                          ? 'border-[var(--forest)] bg-[var(--forest)] text-[var(--on-forest)]'
                          : 'border-[var(--line-strong)] bg-[var(--paper)] text-[var(--ink)] hover:bg-[var(--forest-soft)]',
                      ].join(' ')}
                    >
                      {pageNum}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                  disabled={safePage >= totalPages}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-[12px] border border-[var(--line-strong)] bg-[var(--paper)] px-3 text-xs font-semibold text-[var(--ink)] transition-colors duration-150 hover:bg-[var(--forest-soft)] disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:transition-none"
                >
                  <span>Berikutnya</span>
                  <ChevronRight size={15} strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            </nav>
          )}
        </div>
      )}

      {/* Modal Detail & Sandbox Uji Coba Widget */}
      <Modal
        open={Boolean(activeWidget)}
        onClose={() => setActiveWidget(null)}
        title={activeWidget ? activeWidget.title : 'Detail widget'}
        description={
          activeWidget
            ? isPublic
              ? `${activeWidget.unitCode} · ${activeWidget.topic} — ${APP_COPY.publicWidgets.modalDescriptionSuffix}`
              : `${activeWidget.unitCode} · ${activeWidget.topic} — coba interaksi widget secara langsung sebelum disisipkan ke materi.`
            : undefined
        }
        size="xl"
        footer={
          isPublic ? undefined : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link
                href="/guru/konten"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
              >
                <span>Buka manajemen konten</span>
                <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
              </Link>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setActiveWidget(null)}
              >
                Tutup
              </Button>
            </div>
          )
        }
      >
        {activeWidget && (
          <div className="space-y-5">
            <WidgetBlockView widgetKey={activeWidget.key} />

            <div className="grid grid-cols-1 gap-4 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-4 sm:grid-cols-2">
              <div className="space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-bold text-[var(--forest)]">
                  <SlidersHorizontal size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>Fungsi &amp; fitur utama</span>
                </p>
                <p className="text-xs leading-relaxed text-[var(--ink)]">
                  {activeWidget.usageHint}
                </p>
                <ul className="space-y-1.5 text-xs text-[var(--ink-muted)]">
                  {activeWidget.features.map((feat, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <CheckCircle2
                        size={14}
                        strokeWidth={1.75}
                        aria-hidden="true"
                        className="mt-0.5 shrink-0 text-[var(--forest)]"
                      />
                      <span className="text-[var(--ink)]">{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {isPublic ? (
                <div className="space-y-2">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-[var(--ink)]">
                    <Lightbulb
                      size={14}
                      strokeWidth={1.75}
                      aria-hidden="true"
                      className="text-[var(--forest)]"
                    />
                    <span>{APP_COPY.publicWidgets.tipsHeading}</span>
                  </p>
                  <ol className="space-y-1.5 text-xs text-[var(--ink-muted)]">
                    {APP_COPY.publicWidgets.tipsItems.map((tip, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="tabular-nums mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--forest-soft)] text-[10px] font-bold text-[var(--forest)]">
                          {idx + 1}
                        </span>
                        <span className="leading-relaxed text-[var(--ink)]">{tip}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[var(--ink)]">
                    Cara menyematkan ke materi pelajaran
                  </p>
                  <ol className="space-y-1.5 text-xs text-[var(--ink-muted)]">
                    <li className="flex items-start gap-2">
                      <span className="tabular-nums mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--forest-soft)] text-[10px] font-bold text-[var(--forest)]">
                        1
                      </span>
                      <span className="text-[var(--ink)]">
                        Buka menu <strong>Konten</strong> lalu sunting aktivitas materi pada bab{' '}
                        <strong>{activeWidget.unitCode}</strong>.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="tabular-nums mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--forest-soft)] text-[10px] font-bold text-[var(--forest)]">
                        2
                      </span>
                      <span className="text-[var(--ink)]">
                        Klik tombol <strong>Widget</strong> pada toolbar editor TipTap, lalu tekan{' '}
                        <strong>Ganti widget</strong>.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="tabular-nums mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--forest-soft)] text-[10px] font-bold text-[var(--forest)]">
                        3
                      </span>
                      <span className="text-[var(--ink)]">
                        Pilih kartu <strong>{activeWidget.title}</strong> dari popup galeri visual
                        dan simpan aktivitas.
                      </span>
                    </li>
                  </ol>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
