'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useState, useTransition } from 'react';
import { BookOpen, CheckCircle2, ExternalLink, Eye, Globe, ShieldAlert, User } from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { SideDrawer } from '@/components/ui/side-drawer';
import { useToast } from '@/components/ui/toast-provider';
import { transitionUnitStatusAction } from '@/lib/actions/content';
import { APP_COPY } from '@/lib/config/copy';
import { type ActivityKind, type ContentStatus } from '@/lib/content/status';
import {
  MASTERY_LEVEL_META,
  MASTERY_LEVEL_ORDER,
  type MasteryLevelCode,
} from '@/lib/mastery/rules';
import type { AdminContentUnitItem } from '@/lib/server/admin-content-service';

export interface AdminContentConsoleProps {
  units: AdminContentUnitItem[];
}

type StatusFilter = 'all' | ContentStatus;
type GradeFilter = 'all' | '10' | '11' | '12';

const LEVEL_CARD_STYLE: Record<MasteryLevelCode, string> = {
  FND: 'border-[var(--lvl-1)]/35 bg-[var(--lvl-1-soft)] text-[var(--ink)]',
  APP: 'border-[var(--lvl-2)]/35 bg-[var(--lvl-2-soft)] text-[var(--ink)]',
  ADV: 'border-[var(--lvl-3)]/35 bg-[var(--lvl-3-soft)] text-[var(--ink)]',
  MST: 'border-[var(--lvl-4)]/35 bg-[var(--lvl-4-soft)] text-[var(--ink)]',
};

const ACTIVITY_KIND_SHORT: Record<ActivityKind, string> = {
  MAT: 'Materi',
  EX: 'Contoh',
  VID: 'Video',
  QUIZ: 'Latihan Kuis',
  REF: 'Refleksi',
};

function formatDateId(iso: string | null): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeZone: 'Asia/Makassar',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

function StatusBadge({ status }: { status: ContentStatus }) {
  const label = APP_COPY.contentCms.statusLabels[status];
  const styleClass =
    status === 'published'
      ? 'border-[var(--ok)]/40 bg-[var(--ok-soft)] text-[var(--ink)]'
      : status === 'verified'
        ? 'border-[var(--forest)]/35 bg-[var(--forest-soft)] text-[var(--forest)]'
        : 'border-[var(--line)] bg-[var(--surface-soft)] text-[var(--ink-muted)]';

  return (
    <span
      className={`inline-flex min-h-[28px] items-center rounded-full border px-2.5 text-xs font-semibold ${styleClass}`}
    >
      {label}
    </span>
  );
}

export function AdminContentConsole({ units }: AdminContentConsoleProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>('all');
  const [creatorFilter, setCreatorFilter] = useState<string>('all');

  // State SideDrawer Detail Bab (dipisah agar animasi slide-out mulus)
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [selectedUnitSnapshot, setSelectedUnitSnapshot] = useState<AdminContentUnitItem | null>(
    null,
  );

  // Dialog konfirmasi moderasi darurat (tarik bab ke Konsep)
  const [unitToUnpublish, setUnitToUnpublish] = useState<AdminContentUnitItem | null>(null);
  const [isPending, startTransition] = useTransition();

  const selectedUnit = useMemo(() => {
    if (!selectedUnitId) return selectedUnitSnapshot;
    return units.find((u) => u.id === selectedUnitId) ?? selectedUnitSnapshot;
  }, [selectedUnitId, selectedUnitSnapshot, units]);

  const creatorOptions = useMemo(() => {
    const map = new Map<string, string>();
    let hasSystemUnit = false;

    for (const u of units) {
      if (u.createdById && u.createdByName) {
        map.set(u.createdById, u.createdByName);
      } else {
        hasSystemUnit = true;
      }
    }

    const items = [...map.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'id', { sensitivity: 'base' }));

    return { items, hasSystemUnit };
  }, [units]);

  const statusCounts = useMemo(() => {
    let published = 0;
    let verified = 0;
    let draft = 0;
    for (const u of units) {
      if (u.status === 'published') published += 1;
      else if (u.status === 'verified') verified += 1;
      else draft += 1;
    }
    return { published, verified, draft };
  }, [units]);

  const filteredUnits = useMemo(() => {
    return units.filter((u) => {
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (gradeFilter !== 'all' && String(u.grade) !== gradeFilter) return false;
      if (creatorFilter === '__system__') {
        if (u.createdById !== null) return false;
      } else if (creatorFilter !== 'all') {
        if (u.createdById !== creatorFilter) return false;
      }
      return true;
    });
  }, [units, statusFilter, gradeFilter, creatorFilter]);

  const openUnitDrawer = useCallback((unit: AdminContentUnitItem) => {
    setSelectedUnitId(unit.id);
    setSelectedUnitSnapshot(unit);
    setDrawerOpen(true);
  }, []);

  function handleConfirmUnpublish() {
    if (!unitToUnpublish) return;
    const target = unitToUnpublish;

    startTransition(async () => {
      const res = await transitionUnitStatusAction(target.id, 'draft');
      setUnitToUnpublish(null);
      if (res.ok) {
        toast({
          title: `Bab ${target.code} ditarik ke Konsep`,
          description: 'Bab tidak lagi tampil kepada siswa maupun katalog publik.',
          tone: 'success',
        });
        router.refresh();
      } else {
        toast({
          title: 'Gagal menarik bab ke Konsep',
          description: res.error ?? APP_COPY.errors.unexpected,
          tone: 'error',
        });
      }
    });
  }

  const columns: DataTableColumn<AdminContentUnitItem>[] = useMemo(
    () => [
      {
        key: 'unit',
        header: 'Bab',
        sortable: true,
        sortValue: (row) => `${row.code} ${row.title}`,
        cell: (row) => (
          <div className="min-w-0 space-y-0.5">
            <p className="font-display truncate text-sm font-bold text-[var(--ink)] sm:text-base">
              <span className="tabular-nums text-[var(--forest)]">{row.code}</span>
              <span className="mx-1.5 text-[var(--ink-muted)]">·</span>
              <span>{row.title}</span>
            </p>
            <p className="text-xs text-[var(--ink-muted)]">
              Kelas {row.grade === 10 ? 'X' : row.grade === 11 ? 'XI' : 'XII'} · {row.estMinutes}{' '}
              menit
            </p>
          </div>
        ),
      },
      {
        key: 'creator',
        header: 'Pembuat & Pemeriksa',
        sortable: true,
        sortValue: (row) => row.createdByName ?? 'zzz',
        cell: (row) => (
          <div className="min-w-0 space-y-0.5">
            <p className="truncate text-sm font-semibold text-[var(--ink)]">
              {row.createdByName ?? 'Sistem / Migrasi'}
            </p>
            <p className="truncate text-xs text-[var(--ink-muted)]">
              {row.verifiedByName ? `Diperiksa: ${row.verifiedByName}` : 'Belum diperiksa'}
            </p>
          </div>
        ),
      },
      {
        key: 'composition',
        header: 'Komposisi',
        sortable: true,
        sortValue: (row) => row.questionCount,
        cellClassName: 'whitespace-nowrap',
        cell: (row) => (
          <div className="space-y-0.5">
            <p className="tabular-nums text-xs font-semibold text-[var(--ink)] sm:text-sm">
              {row.publishedActivityCount}/{row.activityCount} aktivitas
            </p>
            <p className="tabular-nums text-[11px] text-[var(--ink-muted)]">
              {row.questionCount} soal
            </p>
          </div>
        ),
      },
      {
        key: 'status',
        header: 'Status & Akses',
        sortable: true,
        sortValue: (row) => row.status,
        cellClassName: 'whitespace-nowrap',
        cell: (row) => (
          <div className="space-y-1">
            <StatusBadge status={row.status} />
            <p className="text-[11px] text-[var(--ink-muted)]">
              {row.isPublic ? 'Terbuka publik' : 'Siswa saja'}
            </p>
          </div>
        ),
      },
      {
        key: 'updatedAt',
        header: 'Diperbarui',
        sortable: true,
        sortValue: (row) => row.updatedAt,
        cellClassName: 'whitespace-nowrap',
        cell: (row) => (
          <span className="tabular-nums text-xs text-[var(--ink-muted)]">
            {formatDateId(row.updatedAt)}
          </span>
        ),
      },
      {
        key: 'actions',
        header: 'Aksi',
        align: 'right',
        cellClassName: 'whitespace-nowrap',
        cell: (row) => (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openUnitDrawer(row);
            }}
            title="Lihat detail bab"
            aria-label={`Lihat detail ${row.code} ${row.title}`}
            className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] transition-colors hover:bg-[var(--surface-soft)]"
          >
            <Eye size={15} strokeWidth={1.85} aria-hidden="true" />
          </button>
        ),
      },
    ],
    [openUnitDrawer],
  );

  return (
    <div className="space-y-5">
      <DataTable
        data={filteredUnits}
        columns={columns}
        rowKey={(row) => row.id}
        searchPlaceholder="Cari kode, judul bab, atau pembuat..."
        getSearchText={(row) =>
          `${row.code} ${row.title} ${row.createdByName ?? 'Sistem'} ${row.verifiedByName ?? ''}`
        }
        pageSize={10}
        onRowClick={(row) => openUnitDrawer(row)}
        caption="Pantauan kurikulum dan pembuat bab"
        filterSlot={
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Filter status bab"
              className="inline-flex min-h-[40px] flex-wrap items-center gap-0.5 rounded-[12px] border border-[var(--line)] bg-[var(--surface-soft)] p-1"
            >
              {(
                [
                  { key: 'all', label: `Semua (${units.length})` },
                  { key: 'published', label: `Terbit (${statusCounts.published})` },
                  { key: 'verified', label: `Diperiksa (${statusCounts.verified})` },
                  { key: 'draft', label: `Konsep (${statusCounts.draft})` },
                ] as const
              ).map((opt) => {
                const active = statusFilter === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setStatusFilter(opt.key)}
                    aria-pressed={active}
                    className={[
                      'h-8 rounded-[9px] px-2.5 text-xs font-semibold whitespace-nowrap transition-colors',
                      active
                        ? 'bg-[var(--forest)] text-[var(--on-forest)] shadow-[var(--shadow-sm)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)]',
                    ].join(' ')}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <select
              aria-label="Filter kelas"
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value as GradeFilter)}
              className="min-h-[40px] rounded-[11px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] sm:text-sm"
            >
              <option value="all">Semua kelas</option>
              <option value="10">Kelas X</option>
              <option value="11">Kelas XI</option>
              <option value="12">Kelas XII</option>
            </select>

            <select
              aria-label="Filter pembuat bab"
              value={creatorFilter}
              onChange={(e) => setCreatorFilter(e.target.value)}
              className="min-h-[40px] rounded-[11px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] sm:text-sm"
            >
              <option value="all">Semua pembuat</option>
              {creatorOptions.hasSystemUnit && <option value="__system__">Sistem / Migrasi</option>}
              {creatorOptions.items.map((creator) => (
                <option key={creator.id} value={creator.id}>
                  {creator.name}
                </option>
              ))}
            </select>
          </div>
        }
        emptyState={
          <div className="rounded-[20px] border border-dashed border-[var(--line-strong)] bg-[var(--surface)] px-6 py-10 text-center">
            <p className="font-display text-base font-bold text-[var(--ink)]">
              {APP_COPY.contentCms.emptyUnits}
            </p>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              Coba ubah filter status, kelas, pembuat, atau kata kunci pencarian.
            </p>
          </div>
        }
      />

      {/* SideDrawer Detail Bab */}
      <SideDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={selectedUnit ? `${selectedUnit.code} · ${selectedUnit.title}` : 'Detail bab'}
        subtitle={
          selectedUnit
            ? `Kelas ${selectedUnit.grade === 10 ? 'X' : selectedUnit.grade === 11 ? 'XI' : 'XII'} · Jalur ${selectedUnit.track} · ${selectedUnit.estMinutes} menit`
            : undefined
        }
        width="lg"
      >
        {selectedUnit && (
          <div className="space-y-4">
            {/* Bar Status & Aksi */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[16px] border border-[var(--line)] bg-[var(--surface-soft)] p-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={selectedUnit.status} />
                <span className="inline-flex min-h-[28px] items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--ink-muted)]">
                  <Globe size={13} strokeWidth={1.85} aria-hidden="true" />
                  <span>{selectedUnit.isPublic ? 'Terbuka publik' : 'Siswa saja'}</span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {selectedUnit.status === 'published' && selectedUnit.isPublic && (
                  <a
                    href={`/unit/${selectedUnit.code}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
                  >
                    <span>Buka pratinjau publik</span>
                    <ExternalLink size={13} strokeWidth={1.85} aria-hidden="true" />
                  </a>
                )}

                {selectedUnit.status !== 'draft' && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => setUnitToUnpublish(selectedUnit)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] border border-[var(--bad)]/45 bg-[var(--bad-soft)] px-3 text-xs font-semibold text-[var(--bad)] transition-colors hover:opacity-90 disabled:opacity-50"
                  >
                    <ShieldAlert size={14} strokeWidth={1.85} aria-hidden="true" />
                    <span>Tarik ke Konsep (Moderasi)</span>
                  </button>
                )}
              </div>
            </div>

            {/* Kartu Kepemilikan 2x2 */}
            <dl className="grid grid-cols-1 gap-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4 text-xs sm:grid-cols-2">
              <div className="space-y-0.5">
                <dt className="flex items-center gap-1.5 font-medium text-[var(--ink-muted)]">
                  <User size={13} strokeWidth={1.85} aria-hidden="true" />
                  <span>Pembuat bab</span>
                </dt>
                <dd className="text-sm font-bold text-[var(--ink)]">
                  {selectedUnit.createdByName ?? 'Sistem / Migrasi'}
                </dd>
              </div>
              <div className="space-y-0.5">
                <dt className="flex items-center gap-1.5 font-medium text-[var(--ink-muted)]">
                  <CheckCircle2 size={13} strokeWidth={1.85} aria-hidden="true" />
                  <span>Pemeriksa terakhir</span>
                </dt>
                <dd className="text-sm font-semibold text-[var(--ink)]">
                  {selectedUnit.verifiedByName
                    ? `${selectedUnit.verifiedByName} (${formatDateId(selectedUnit.verifiedAt)})`
                    : 'Belum diperiksa'}
                </dd>
              </div>
              <div className="space-y-0.5">
                <dt className="font-medium text-[var(--ink-muted)]">Tanggal terbit</dt>
                <dd className="tabular-nums font-semibold text-[var(--ink)]">
                  {formatDateId(selectedUnit.publishedAt)}
                </dd>
              </div>
              <div className="space-y-0.5">
                <dt className="font-medium text-[var(--ink-muted)]">Pembaruan terakhir</dt>
                <dd className="tabular-nums font-semibold text-[var(--ink)]">
                  {formatDateId(selectedUnit.updatedAt)}
                </dd>
              </div>
            </dl>

            {/* Ringkasan & Tujuan Pembelajaran */}
            {(selectedUnit.summary || selectedUnit.learningObjectives.length > 0) && (
              <div className="space-y-2.5 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4">
                {selectedUnit.summary && (
                  <p className="text-sm leading-[1.55] text-[var(--ink)]">{selectedUnit.summary}</p>
                )}
                {selectedUnit.learningObjectives.length > 0 && (
                  <div className="space-y-1.5 border-t border-[var(--line)] pt-2.5">
                    <p className="text-xs font-semibold text-[var(--ink-muted)]">
                      Tujuan pembelajaran
                    </p>
                    <ul className="list-disc space-y-1 pl-4 text-xs leading-[1.5] text-[var(--ink)]">
                      {selectedUnit.learningObjectives.map((obj, idx) => (
                        <li key={idx}>{obj}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Sebaran Soal per Level 1-4 */}
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
                Sebaran soal per level ({selectedUnit.questionCount} soal)
              </p>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {MASTERY_LEVEL_ORDER.map((level) => {
                  const meta = MASTERY_LEVEL_META[level];
                  return (
                    <div
                      key={level}
                      className={`rounded-[12px] border px-3 py-2.5 ${LEVEL_CARD_STYLE[level]}`}
                    >
                      <p className="text-[11px] font-bold">{meta.title}</p>
                      <p className="text-[11px] text-[var(--ink-muted)]">{meta.sub}</p>
                      <p className="font-display tabular-nums mt-1 text-lg font-bold">
                        {selectedUnit.questionCountByLevel[level]}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Daftar Aktivitas Bab */}
            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
                <BookOpen size={14} strokeWidth={1.85} aria-hidden="true" />
                <span>Daftar aktivitas ({selectedUnit.activities.length})</span>
              </p>

              {selectedUnit.activities.length === 0 ? (
                <div className="rounded-[12px] border border-dashed border-[var(--line-strong)] bg-[var(--surface-soft)] px-4 py-4 text-center text-xs text-[var(--ink-muted)]">
                  Belum ada aktivitas di bab ini.
                </div>
              ) : (
                <ul className="divide-y divide-[var(--line)] rounded-[14px] border border-[var(--line)] bg-[var(--surface)]">
                  {selectedUnit.activities.map((act, index) => (
                    <li
                      key={act.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="tabular-nums text-xs font-bold text-[var(--ink-muted)]">
                            {index + 1}.
                          </span>
                          <span className="rounded-full border border-[var(--line)] bg-[var(--surface-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-muted)]">
                            {ACTIVITY_KIND_SHORT[act.kind]}
                          </span>
                          {act.level && (
                            <span className="rounded-full border border-[var(--forest)]/30 bg-[var(--forest-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--forest)]">
                              {MASTERY_LEVEL_META[act.level].shortLabel}
                            </span>
                          )}
                          <span className="text-xs font-semibold text-[var(--ink)] sm:text-sm">
                            {act.title}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--ink-muted)]">
                          {act.estMinutes} menit
                          {act.kind === 'QUIZ' ? ` · ${act.questionCount} soal` : ''}
                          {act.verifiedByName ? ` · Diperiksa: ${act.verifiedByName}` : ''}
                        </p>
                      </div>

                      <StatusBadge status={act.status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </SideDrawer>

      {/* Dialog konfirmasi moderasi darurat */}
      <ConfirmDialog
        open={Boolean(unitToUnpublish)}
        title="Tarik bab ini kembali ke Konsep?"
        description={
          unitToUnpublish
            ? `Bab ${unitToUnpublish.code} (${unitToUnpublish.title}) akan dikembalikan ke status Konsep dan langsung disembunyikan dari siswa serta katalog publik hingga diperiksa ulang oleh guru.`
            : ''
        }
        confirmLabel="Tarik ke Konsep"
        destructive={true}
        loading={isPending}
        onConfirm={handleConfirmUnpublish}
        onCancel={() => setUnitToUnpublish(null)}
      />
    </div>
  );
}
