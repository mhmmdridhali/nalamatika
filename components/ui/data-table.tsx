'use client';

import { useMemo, useState, type ReactNode } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
} from 'lucide-react';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  align?: 'left' | 'center' | 'right';
  hideOnMobile?: boolean;
  headerClassName?: string;
  cellClassName?: string;
}

export interface DataTableProps<T> {
  data: readonly T[];
  columns: readonly DataTableColumn<T>[];
  rowKey: (row: T) => string;
  searchable?: boolean;
  searchPlaceholder?: string;
  getSearchText?: (row: T) => string;
  searchQuery?: string;
  onSearchQueryChange?: (query: string) => void;
  filterSlot?: ReactNode;
  toolbarActions?: ReactNode;
  pageSize?: number;
  selectable?: boolean;
  selectedKeys?: readonly string[];
  onSelectionChange?: (keys: string[]) => void;
  bulkActions?: (selectedRows: T[], clearSelection: () => void) => ReactNode;
  onRowClick?: (row: T) => void;
  getRowProps?: (row: T) => {
    className?: string;
    'data-sortable-group'?: string;
    'data-sortable-id'?: string;
  };
  emptyState?: ReactNode;
  caption?: string;
}

type SortDirection = 'asc' | 'desc';

/**
 * Tabel CRUD standar Nalamatika v2 (pencarian, filter, sortir, paginasi, seleksi massal, dan fallback mobile).
 */
export function DataTable<T>({
  data,
  columns,
  rowKey,
  searchable = true,
  searchPlaceholder = 'Cari data...',
  getSearchText,
  searchQuery: controlledSearchQuery,
  onSearchQueryChange,
  filterSlot,
  toolbarActions,
  pageSize = 10,
  selectable = false,
  selectedKeys: controlledSelectedKeys,
  onSelectionChange,
  bulkActions,
  onRowClick,
  getRowProps,
  emptyState,
  caption,
}: DataTableProps<T>) {
  const [internalQuery, setInternalQuery] = useState('');
  const [sortState, setSortState] = useState<{ key: string; dir: SortDirection } | null>(null);
  const [page, setPage] = useState(1);
  const [internalSelected, setInternalSelected] = useState<string[]>([]);

  const query = controlledSearchQuery ?? internalQuery;
  const setQuery = (next: string) => {
    setPage(1);
    if (onSearchQueryChange) {
      onSearchQueryChange(next);
    } else {
      setInternalQuery(next);
    }
  };

  const selectedKeys = controlledSelectedKeys ?? internalSelected;
  const setSelectedKeys = (next: string[]) => {
    if (onSelectionChange) {
      onSelectionChange(next);
    } else {
      setInternalSelected(next);
    }
  };

  const filteredData = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed || !getSearchText) return [...data];
    return data.filter((row) => getSearchText(row).toLowerCase().includes(trimmed));
  }, [data, query, getSearchText]);

  const sortedData = useMemo(() => {
    if (!sortState) return filteredData;
    const col = columns.find((c) => c.key === sortState.key);
    if (!col?.sortValue) return filteredData;

    const getVal = col.sortValue;
    return [...filteredData].sort((a, b) => {
      const va = getVal(a);
      const vb = getVal(b);
      let cmp = 0;
      if (typeof va === 'number' && typeof vb === 'number') {
        cmp = va - vb;
      } else {
        cmp = String(va).localeCompare(String(vb), 'id', { sensitivity: 'base' });
      }
      return sortState.dir === 'asc' ? cmp : -cmp;
    });
  }, [filteredData, sortState, columns]);

  const totalPages = Math.max(1, Math.ceil(sortedData.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sortedData.slice(start, start + pageSize);
  }, [sortedData, safePage, pageSize]);

  const selectedSet = useMemo(() => new Set(selectedKeys), [selectedKeys]);
  const selectedRows = useMemo(
    () => data.filter((row) => selectedSet.has(rowKey(row))),
    [data, selectedSet, rowKey],
  );

  const pageKeys = pageItems.map((row) => rowKey(row));
  const allPageSelected = pageKeys.length > 0 && pageKeys.every((k) => selectedSet.has(k));

  function toggleAllOnPage() {
    if (allPageSelected) {
      const pageKeySet = new Set(pageKeys);
      setSelectedKeys(selectedKeys.filter((k) => !pageKeySet.has(k)));
    } else {
      const merged = new Set([...selectedKeys, ...pageKeys]);
      setSelectedKeys([...merged]);
    }
  }

  function toggleRow(key: string) {
    if (selectedSet.has(key)) {
      setSelectedKeys(selectedKeys.filter((k) => k !== key));
    } else {
      setSelectedKeys([...selectedKeys, key]);
    }
  }

  function toggleSort(col: DataTableColumn<T>) {
    if (!col.sortable || !col.sortValue) return;
    setPage(1);
    setSortState((prev) => {
      if (!prev || prev.key !== col.key) return { key: col.key, dir: 'asc' };
      if (prev.dir === 'asc') return { key: col.key, dir: 'desc' };
      return null;
    });
  }

  return (
    <div className="space-y-4">
      {/* Toolbar pencarian, filter & aksi */}
      {(searchable || filterSlot || toolbarActions) && (
        <div className="flex flex-col gap-2.5 md:flex-row md:flex-wrap md:items-center md:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            {searchable && (
              <div className="relative w-full sm:w-[240px] md:w-[220px] lg:w-[260px]">
                <Search
                  size={16}
                  strokeWidth={1.85}
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--ink-muted)]"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  className="min-h-[40px] w-full rounded-[11px] border border-[var(--line-strong)] bg-[var(--surface)] py-1.5 pr-9 pl-9 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--forest)]"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Hapus pencarian"
                    className="absolute top-1/2 right-1.5 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[8px] text-[var(--ink-muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--ink)]"
                  >
                    <X size={14} strokeWidth={2} aria-hidden="true" />
                  </button>
                )}
              </div>
            )}

            {filterSlot}
          </div>

          {toolbarActions && (
            <div className="flex flex-wrap items-center gap-2">{toolbarActions}</div>
          )}
        </div>
      )}

      {/* Bilah seleksi massal */}
      {selectable && selectedRows.length > 0 && bulkActions && (
        <div
          role="region"
          aria-label="Aksi massal data terpilih"
          className="animate-nala-pop-in flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--forest)] bg-[var(--forest-soft)] px-4 py-2.5"
        >
          <span className="tabular-nums text-sm font-bold text-[var(--forest)]">
            {selectedRows.length} data dipilih
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {bulkActions(selectedRows, () => setSelectedKeys([]))}
            <button
              type="button"
              onClick={() => setSelectedKeys([])}
              className="inline-flex min-h-[36px] items-center rounded-[10px] px-2.5 text-xs font-semibold text-[var(--ink-muted)] hover:bg-[var(--surface)] hover:text-[var(--ink)]"
            >
              Batal pilih
            </button>
          </div>
        </div>
      )}

      {pageItems.length === 0 ? (
        (emptyState ?? (
          <div className="rounded-[20px] border border-dashed border-[var(--line-strong)] bg-[var(--surface)] px-6 py-10 text-center">
            <p className="font-display text-base font-bold text-[var(--ink)]">
              Tidak ada data ditemukan
            </p>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              Coba ubah kata kunci pencarian atau filter yang dipilih.
            </p>
          </div>
        ))
      ) : (
        <>
          {/* Tampilan Tabel Desktop/Tablet (>= 768px) */}
          <div className="hidden overflow-hidden rounded-[20px] border border-[var(--line)] bg-[var(--surface)] shadow-[var(--shadow-sm)] md:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                {caption && <caption className="sr-only">{caption}</caption>}
                <thead className="border-b border-[var(--line)] bg-[var(--surface-soft)]">
                  <tr>
                    {selectable && (
                      <th scope="col" className="w-11 px-3.5 py-3">
                        <input
                          type="checkbox"
                          checked={allPageSelected}
                          onChange={toggleAllOnPage}
                          aria-label="Pilih semua data di halaman ini"
                          className="h-4 w-4 rounded accent-[var(--forest)]"
                        />
                      </th>
                    )}
                    {columns.map((col) => {
                      const isSorted = sortState?.key === col.key;
                      const alignClass =
                        col.align === 'right'
                          ? 'text-right'
                          : col.align === 'center'
                            ? 'text-center'
                            : 'text-left';

                      return (
                        <th
                          key={col.key}
                          scope="col"
                          className={[
                            'whitespace-nowrap px-3.5 py-3 text-xs font-bold uppercase tracking-[0.04em] text-[var(--ink-muted)]',
                            alignClass,
                            col.headerClassName ?? '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                        >
                          {col.sortable && col.sortValue ? (
                            <button
                              type="button"
                              onClick={() => toggleSort(col)}
                              className="inline-flex items-center gap-1.5 rounded-[8px] px-1 py-0.5 text-inherit hover:text-[var(--ink)]"
                            >
                              <span>{col.header}</span>
                              {isSorted && sortState?.dir === 'asc' ? (
                                <ArrowUp size={14} aria-hidden="true" />
                              ) : isSorted && sortState?.dir === 'desc' ? (
                                <ArrowDown size={14} aria-hidden="true" />
                              ) : (
                                <ArrowUpDown size={14} className="opacity-50" aria-hidden="true" />
                              )}
                            </button>
                          ) : (
                            col.header
                          )}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {pageItems.map((row) => {
                    const key = rowKey(row);
                    const checked = selectedSet.has(key);
                    const extraProps = getRowProps ? getRowProps(row) : undefined;
                    return (
                      <tr
                        key={key}
                        data-sortable-group={extraProps?.['data-sortable-group']}
                        data-sortable-id={extraProps?.['data-sortable-id']}
                        onClick={onRowClick ? () => onRowClick(row) : undefined}
                        className={[
                          'transition-colors duration-100',
                          checked
                            ? 'bg-[var(--forest-soft)]/50'
                            : 'hover:bg-[var(--surface-soft)]/70',
                          onRowClick ? 'cursor-pointer' : '',
                          extraProps?.className ?? '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        {selectable && (
                          <td
                            className="w-11 px-3.5 py-3"
                            onClick={(event) => event.stopPropagation()}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleRow(key)}
                              aria-label="Pilih baris ini"
                              className="h-4 w-4 rounded accent-[var(--forest)]"
                            />
                          </td>
                        )}
                        {columns.map((col) => {
                          const alignClass =
                            col.align === 'right'
                              ? 'text-right'
                              : col.align === 'center'
                                ? 'text-center'
                                : 'text-left';

                          return (
                            <td
                              key={col.key}
                              className={[
                                'px-3.5 py-3 align-middle text-[var(--ink)]',
                                alignClass,
                                col.cellClassName ?? '',
                              ]
                                .filter(Boolean)
                                .join(' ')}
                            >
                              {col.cell(row)}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Tampilan Baris Mobile (< 768px) */}
          <div className="space-y-3 md:hidden">
            {pageItems.map((row) => {
              const key = rowKey(row);
              const checked = selectedSet.has(key);
              const visibleCols = columns.filter((col) => !col.hideOnMobile);
              return (
                <div
                  key={key}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={[
                    'rounded-[16px] border p-4 shadow-[var(--shadow-sm)] transition-colors',
                    checked
                      ? 'border-[var(--forest)] bg-[var(--forest-soft)]/40'
                      : 'border-[var(--line)] bg-[var(--surface)]',
                    onRowClick ? 'cursor-pointer' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {selectable && (
                    <div
                      className="mb-2 flex items-center justify-between border-b border-[var(--line)] pb-2"
                      onClick={(event) => event.stopPropagation()}
                    >
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--ink-muted)]">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleRow(key)}
                          className="h-4 w-4 rounded accent-[var(--forest)]"
                        />
                        <span>Pilih</span>
                      </label>
                    </div>
                  )}
                  <dl className="space-y-2.5">
                    {visibleCols.map((col) => (
                      <div key={col.key} className="flex items-start justify-between gap-3">
                        <dt className="text-xs font-semibold text-[var(--ink-muted)]">
                          {col.header}
                        </dt>
                        <dd className="min-w-0 text-right text-sm font-medium text-[var(--ink)]">
                          {col.cell(row)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              );
            })}
          </div>

          {/* Kontrol Paginasi */}
          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs font-medium text-[var(--ink-muted)]">
              <p className="tabular-nums">
                Menampilkan {(safePage - 1) * pageSize + 1}–
                {Math.min(safePage * pageSize, sortedData.length)} dari {sortedData.length} data
              </p>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  aria-label="Halaman sebelumnya"
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[10px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-soft)] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                </button>
                <span className="tabular-nums px-2 text-xs font-bold text-[var(--ink)]">
                  Hal {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  aria-label="Halaman berikutnya"
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[10px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-soft)] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
