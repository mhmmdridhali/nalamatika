'use client';

import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  LayoutGrid,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import { getWidgetUnitOptions, REGISTERED_WIDGETS, WidgetBlockView } from './registry';
import { WidgetThumbnail } from './widget-thumbnail';

export interface WidgetPickerPanelProps {
  widgetKey: string;
  params?: Record<string, string | number | boolean>;
  disabled?: boolean;
  defaultPickerOpen?: boolean;
  defaultPreviewOpen?: boolean;
  onSelectWidget: (nextKey: string) => void;
  onDelete?: () => void;
}

/**
 * Blok pemilih widget ringkas untuk editor TipTap CMS guru.
 * Daftar visual 8 widget dan pratinjau langsung dibuka melalui Modal pop-up agar
 * kanvas penyunting tetap bersih dan tidak padat secara vertikal.
 */
export function WidgetPickerPanel({
  widgetKey,
  params,
  disabled = false,
  defaultPickerOpen = false,
  defaultPreviewOpen = false,
  onSelectWidget,
  onDelete,
}: WidgetPickerPanelProps) {
  const widgetList = useMemo(() => Object.values(REGISTERED_WIDGETS), []);
  const unitOptions = useMemo(() => getWidgetUnitOptions(), []);
  const selectedMeta = REGISTERED_WIDGETS[widgetKey] ?? null;

  const [pickerOpen, setPickerOpen] = useState<boolean>(defaultPickerOpen);
  const [previewOpen, setPreviewOpen] = useState<boolean>(defaultPreviewOpen);
  const [unitFilter, setUnitFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const filteredWidgets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return widgetList.filter((item) => {
      if (unitFilter !== 'all' && item.unitCode !== unitFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.topic.toLowerCase().includes(q) ||
        item.unitCode.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.usageHint.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, unitFilter, widgetList]);

  return (
    <div
      contentEditable={false}
      onMouseDown={(e) => e.stopPropagation()}
      className="my-3 rounded-[14px] border border-[var(--line)] bg-[var(--forest-soft)] p-3 sm:p-3.5"
    >
      {/* Header ringkas + tombol aksi popup */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--forest)]">
          <SlidersHorizontal size={14} strokeWidth={1.75} aria-hidden="true" />
          <span>Widget interaktif terdaftar</span>
        </span>

        <div className="flex flex-wrap items-center gap-1">
          {selectedMeta && (
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="group inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-transparent px-0.5"
            >
              <span className="inline-flex h-8 items-center gap-1.5 rounded-[9px] border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--ink)] transition-colors duration-150 group-hover:bg-[var(--paper)] motion-reduce:transition-none">
                <Eye size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>Pratinjau</span>
              </span>
            </button>
          )}

          {!disabled && (
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="group inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-transparent px-0.5"
            >
              <span className="inline-flex h-8 items-center gap-1.5 rounded-[9px] border border-[var(--forest)] bg-[var(--forest)] px-2.5 text-xs font-semibold text-[var(--on-forest)] transition-colors duration-150 group-hover:bg-[var(--forest-press)] motion-reduce:transition-none">
                <LayoutGrid size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>{selectedMeta ? 'Ganti widget' : 'Pilih widget'}</span>
              </span>
            </button>
          )}

          {!disabled && onDelete && (
            <button
              type="button"
              onClick={onDelete}
              aria-label="Hapus blok widget"
              className="group inline-flex h-11 w-11 items-center justify-center rounded-[10px] bg-transparent"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] border border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)]">
                <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Kartu ringkas widget terpilih */}
      {selectedMeta ? (
        <div className="flex flex-col gap-2.5 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-2.5 sm:flex-row sm:items-center sm:p-3">
          <WidgetThumbnail widgetKey={selectedMeta.key} className="h-[56px] w-[98px] shrink-0" />
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full border border-[var(--forest)] bg-[var(--forest-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--forest)]">
                {selectedMeta.unitCode}
              </span>
              <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                {selectedMeta.topic}
              </span>
            </div>
            <p className="font-display text-sm font-bold text-[var(--ink)]">{selectedMeta.title}</p>
            <p className="line-clamp-2 text-xs leading-snug text-[var(--ink-muted)]">
              {selectedMeta.description}
            </p>
          </div>
        </div>
      ) : (
        <div className="rounded-[12px] border border-dashed border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-3 text-xs text-[var(--ink-muted)]">
          Belum ada widget dipilih. Klik <strong>Pilih widget</strong> untuk membuka galeri visual.
        </div>
      )}

      {/* Modal Pop-up Pemilih Widget Visual */}
      <Modal
        open={pickerOpen && !disabled}
        onClose={() => setPickerOpen(false)}
        title="Pilih widget interaktif"
        description="Pilih widget sesuai materi yang sedang disusun berdasarkan pratinjau visual dan kode bab."
        size="lg"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <a
              href="/guru/widget"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] px-2 text-xs font-semibold text-[var(--forest)] hover:underline"
            >
              <span>Buka pustaka widget</span>
              <ExternalLink size={14} strokeWidth={1.75} aria-hidden="true" />
            </a>

            <button
              type="button"
              onClick={() => setPickerOpen(false)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
            >
              Tutup
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          {/* Bar filter ringkas: pencarian + dropdown bab */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                size={16}
                strokeWidth={1.75}
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--ink-muted)]"
              />
              <input
                id="widget-picker-search"
                name="widgetPickerSearch"
                type="search"
                autoComplete="off"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama atau topik widget..."
                aria-label="Cari widget interaktif"
                className="min-h-[44px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--paper)] pr-3 pl-9 text-base text-[var(--ink)] placeholder:text-[var(--ink-muted)] sm:text-sm"
              />
            </div>

            <select
              id="widget-picker-unit-filter"
              name="widgetPickerUnitFilter"
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              aria-label="Filter bab widget"
              className="h-[44px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--paper)] px-3 py-2 text-base font-semibold text-[var(--ink)] sm:w-[190px] sm:text-sm"
            >
              <option value="all">Semua bab ({widgetList.length})</option>
              {unitOptions.map((opt) => (
                <option key={opt.unitCode} value={opt.unitCode}>
                  {opt.unitCode} ({opt.count} widget)
                </option>
              ))}
            </select>
          </div>

          {filteredWidgets.length === 0 ? (
            <div className="rounded-[12px] border border-dashed border-[var(--line-strong)] bg-[var(--paper)] px-4 py-6 text-center text-sm text-[var(--ink-muted)]">
              Tidak ada widget yang cocok dengan kata kunci tersebut.
            </div>
          ) : (
            <div
              className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
              role="group"
              aria-label="Galeri widget interaktif"
            >
              {filteredWidgets.map((item) => {
                const isSelected = item.key === widgetKey;
                return (
                  <button
                    key={item.key}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      onSelectWidget(item.key);
                      setPickerOpen(false);
                    }}
                    className={[
                      'flex min-h-[44px] flex-col gap-2 rounded-[12px] border p-3 text-left transition-colors duration-150 motion-reduce:transition-none',
                      isSelected
                        ? 'border-[var(--forest)] bg-[var(--forest-soft)]'
                        : 'border-[var(--line)] bg-[var(--paper)] hover:border-[var(--line-strong)] hover:bg-[var(--surface)]',
                    ].join(' ')}
                  >
                    <div className="flex items-start gap-2.5">
                      <WidgetThumbnail
                        widgetKey={item.key}
                        className="h-[52px] w-[92px] shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="rounded-full border border-[var(--line-strong)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-bold text-[var(--ink)]">
                            {item.unitCode} · {item.topic}
                          </span>
                          {isSelected && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[var(--forest)]">
                              <CheckCircle2 size={12} strokeWidth={2} aria-hidden="true" />
                              <span>Dipilih</span>
                            </span>
                          )}
                        </div>
                        <p className="font-display text-xs font-bold leading-snug text-[var(--ink)]">
                          {item.title}
                        </p>
                      </div>
                    </div>
                    <p className="text-[11px] leading-snug text-[var(--ink-muted)]">
                      {item.usageHint}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </Modal>

      {/* Modal Pop-up Pratinjau Langsung Widget */}
      {selectedMeta && (
        <Modal
          open={previewOpen}
          onClose={() => setPreviewOpen(false)}
          title={`Pratinjau · ${selectedMeta.title}`}
          description={`${selectedMeta.unitCode} · ${selectedMeta.topic} — coba interaksi persis seperti tampilan siswa.`}
          size="lg"
          footer={
            <div className="flex flex-wrap items-center justify-between gap-2">
              {!disabled ? (
                <button
                  type="button"
                  onClick={() => {
                    setPreviewOpen(false);
                    setPickerOpen(true);
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
                >
                  <LayoutGrid size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>Ganti widget</span>
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-[12px] bg-[var(--forest)] px-4 text-sm font-semibold text-[var(--on-forest)] hover:bg-[var(--forest-press)]"
              >
                Tutup pratinjau
              </button>
            </div>
          }
        >
          <WidgetBlockView widgetKey={selectedMeta.key} params={params} />
        </Modal>
      )}
    </div>
  );
}
