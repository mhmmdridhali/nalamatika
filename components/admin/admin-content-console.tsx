'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useState, useTransition } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Eye,
  Globe,
  Lock,
  Pencil,
  Plus,
  ShieldAlert,
  Trash2,
  User,
} from 'lucide-react';
import { Button, IconButton } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ContentStatusChip } from '@/components/ui/content-status-chip';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { Modal } from '@/components/ui/modal';
import { SelectField } from '@/components/ui/select-field';
import { SideDrawer } from '@/components/ui/side-drawer';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import { TextareaField } from '@/components/ui/textarea-field';
import { useToast } from '@/components/ui/toast-provider';
import {
  createUnitAction,
  deleteUnitAction,
  transitionUnitStatusAction,
} from '@/lib/actions/content';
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
  FND: 'border-[var(--lvl-1-border)] bg-[var(--lvl-1-bg)] text-[var(--lvl-1-fg)]',
  APP: 'border-[var(--lvl-2-border)] bg-[var(--lvl-2-bg)] text-[var(--lvl-2-fg)]',
  ADV: 'border-[var(--lvl-3-border)] bg-[var(--lvl-3-bg)] text-[var(--lvl-3-fg)]',
  MST: 'border-[var(--lvl-4-border)] bg-[var(--lvl-4-bg)] text-[var(--lvl-4-fg)]',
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

  // Dialog konfirmasi moderasi darurat & penghapusan bab
  const [unitToUnpublish, setUnitToUnpublish] = useState<AdminContentUnitItem | null>(null);
  const [unitToDelete, setUnitToDelete] = useState<AdminContentUnitItem | null>(null);
  const [isPending, startTransition] = useTransition();

  // Modal Tambah Bab Baru oleh Superadmin
  const [createOpen, setCreateOpen] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [newGrade, setNewGrade] = useState<10 | 11 | 12>(10);
  const [newTrack, setNewTrack] = useState<'REG' | 'LANJUT' | 'TKA' | 'UTBK'>('REG');
  const [newTitle, setNewTitle] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [newEstMinutes, setNewEstMinutes] = useState('30');
  const [newVisibility, setNewVisibility] = useState<'private' | 'public'>('public');
  const [newIsPublic, setNewIsPublic] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [creatingUnit, setCreatingUnit] = useState(false);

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

  function handleConfirmDelete() {
    if (!unitToDelete) return;
    const target = unitToDelete;

    startTransition(async () => {
      const res = await deleteUnitAction(target.id);
      setUnitToDelete(null);
      if (res.ok) {
        if (selectedUnitId === target.id) {
          setDrawerOpen(false);
          setSelectedUnitId(null);
          setSelectedUnitSnapshot(null);
        }
        toast({
          title: `Bab ${target.code} dihapus permanen`,
          description: 'Bab beserta seluruh aktivitas dan soalnya telah dihapus.',
          tone: 'success',
        });
        router.refresh();
      } else {
        toast({
          title: 'Gagal menghapus bab',
          description: res.error ?? APP_COPY.errors.unexpected,
          tone: 'error',
        });
      }
    });
  }

  async function handleCreateUnit(event: React.FormEvent) {
    event.preventDefault();
    setCreateError(null);
    setCreatingUnit(true);
    try {
      const res = await createUnitAction({
        code: newCode,
        grade: newGrade,
        track: newTrack,
        title: newTitle,
        summary: newSummary,
        learningObjectives: [],
        estMinutes: Math.max(5, Number(newEstMinutes) || 30),
        visibility: newVisibility,
        isPublic: newVisibility === 'public' ? newIsPublic : false,
        yearLabel: null,
        prerequisiteIds: [],
      });

      if (!res.ok) {
        setCreateError(res.error);
        return;
      }

      setCreateOpen(false);
      setNewCode('');
      setNewTitle('');
      setNewSummary('');
      setNewTrack('REG');
      setNewVisibility('public');
      setNewIsPublic(false);
      toast({
        title: `Bab ${res.code} dibuat`,
        description: 'Membuka editor bab untuk menyusun materi dan bank soal.',
        tone: 'success',
      });
      router.push(`/guru/konten/unit/${res.id}`);
    } finally {
      setCreatingUnit(false);
    }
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
            <ContentStatusChip status={row.status} />
            <p className="text-[11px] text-[var(--ink-muted)]">
              {row.visibility === 'private'
                ? APP_COPY.contentCms.visibility.privateLabel
                : row.isPublic
                  ? APP_COPY.contentCms.visibility.publicCatalogLabel
                  : APP_COPY.contentCms.visibility.publicLabel}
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
          <div
            className="inline-grid grid-cols-3 items-center gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <IconButton
              size="xs"
              variant="secondary"
              onClick={() => openUnitDrawer(row)}
              label={`Lihat detail ${row.code} ${row.title}`}
            >
              <Eye size={15} strokeWidth={1.85} aria-hidden="true" />
            </IconButton>

            <Link
              href={`/guru/konten/unit/${row.id}`}
              title={`Kelola ${row.code} di editor`}
              aria-label={`Kelola ${row.code} di editor`}
              className="inline-flex h-9 w-9 min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)] hover:text-[var(--forest)]"
            >
              <Pencil size={15} strokeWidth={1.85} aria-hidden="true" />
            </Link>

            <IconButton
              size="xs"
              variant="danger"
              disabled={isPending}
              onClick={() => setUnitToDelete(row)}
              label={`Hapus bab ${row.code}`}
            >
              <Trash2 size={15} strokeWidth={1.85} aria-hidden="true" />
            </IconButton>
          </div>
        ),
      },
    ],
    [openUnitDrawer, isPending],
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
          <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap">
            <select
              aria-label="Filter status bab"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="min-h-[40px] rounded-[11px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-base font-semibold text-[var(--ink)] sm:text-sm"
            >
              <option value="all">Semua status ({units.length})</option>
              <option value="published">Terbit ({statusCounts.published})</option>
              <option value="verified">Diperiksa ({statusCounts.verified})</option>
              <option value="draft">Konsep ({statusCounts.draft})</option>
            </select>

            <select
              aria-label="Filter kelas"
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value as GradeFilter)}
              className="min-h-[40px] rounded-[11px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-base font-semibold text-[var(--ink)] sm:text-sm"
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
              className="min-h-[40px] rounded-[11px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-base font-semibold text-[var(--ink)] sm:text-sm"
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
        toolbarActions={
          <IconButton
            size="sm"
            variant="primary"
            label="Tambah bab baru"
            onClick={() => {
              setCreateError(null);
              setCreateOpen(true);
            }}
          >
            <Plus size={17} strokeWidth={2} aria-hidden="true" />
          </IconButton>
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
                <ContentStatusChip status={selectedUnit.status} />
                <span className="inline-flex min-h-[28px] items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--ink-muted)]">
                  <Globe size={13} strokeWidth={1.85} aria-hidden="true" />
                  <span>
                    {selectedUnit.visibility === 'private'
                      ? APP_COPY.contentCms.visibility.privateLabel
                      : selectedUnit.isPublic
                        ? APP_COPY.contentCms.visibility.publicCatalogLabel
                        : APP_COPY.contentCms.visibility.publicLabel}
                  </span>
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

                <Link
                  href={`/guru/konten/unit/${selectedUnit.id}`}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] border border-[var(--forest)]/45 bg-[var(--forest-soft)] px-3 text-xs font-semibold text-[var(--forest)] transition-colors hover:opacity-90"
                >
                  <Pencil size={14} strokeWidth={1.85} aria-hidden="true" />
                  <span>Kelola di Editor</span>
                </Link>

                {selectedUnit.status !== 'draft' && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    disabled={isPending}
                    onClick={() => setUnitToUnpublish(selectedUnit)}
                    className="border-[var(--warn)]/45 bg-[var(--warn-soft)] text-[var(--ink)] hover:opacity-90"
                  >
                    <ShieldAlert size={14} strokeWidth={1.85} aria-hidden="true" />
                    <span>Tarik ke Konsep (Moderasi)</span>
                  </Button>
                )}

                <Button
                  type="button"
                  variant="danger"
                  size="xs"
                  disabled={isPending}
                  onClick={() => setUnitToDelete(selectedUnit)}
                >
                  <Trash2 size={14} strokeWidth={1.85} aria-hidden="true" />
                  <span>Hapus bab</span>
                </Button>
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

                      <ContentStatusChip status={act.status} />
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

      {/* Dialog konfirmasi penghapusan bab oleh Superadmin */}
      <ConfirmDialog
        open={Boolean(unitToDelete)}
        title="Hapus bab ini secara permanen?"
        description={
          unitToDelete
            ? `Bab ${unitToDelete.code} (${unitToDelete.title}) beserta ${unitToDelete.activityCount} aktivitas dan ${unitToDelete.questionCount} soal di dalamnya akan dihapus permanen.${
                unitToDelete.attemptCount > 0
                  ? ` Perhatian: Bab ini memiliki ${unitToDelete.attemptCount} riwayat pengerjaan siswa yang akan ikut terhapus permanen.`
                  : ''
              }`
            : ''
        }
        confirmLabel="Hapus permanen"
        destructive={true}
        loading={isPending}
        onConfirm={handleConfirmDelete}
        onCancel={() => setUnitToDelete(null)}
      />

      {/* Modal Tambah Bab Baru oleh Superadmin */}
      <Modal
        open={createOpen}
        onClose={() => !creatingUnit && setCreateOpen(false)}
        title="Tambah Bab Baru"
        description="Buat bab kurikulum baru lalu langsung buka editor untuk menyusun materi dan bank soalnya."
        size="md"
        busy={creatingUnit}
      >
        <form onSubmit={handleCreateUnit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <TextField
              id="admin-new-unit-code"
              label="Kode bab"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              placeholder="Contoh: X-11"
              required
            />

            <SelectField
              id="admin-new-unit-grade"
              name="grade"
              label="Kelas"
              value={newGrade}
              onChange={(e) => setNewGrade(Number(e.target.value) as 10 | 11 | 12)}
            >
              <option value={10}>Kelas X</option>
              <option value={11}>Kelas XI</option>
              <option value={12}>Kelas XII</option>
            </SelectField>

            <SelectField
              id="admin-new-unit-track"
              name="track"
              label="Jalur"
              value={newTrack}
              onChange={(e) => setNewTrack(e.target.value as 'REG' | 'LANJUT' | 'TKA' | 'UTBK')}
            >
              <option value="REG">Reguler</option>
              <option value="LANJUT">Lanjut</option>
              <option value="TKA">TKA</option>
              <option value="UTBK">UTBK</option>
            </SelectField>

            <TextField
              id="admin-new-unit-minutes"
              label="Estimasi (menit)"
              type="number"
              min={5}
              max={600}
              value={newEstMinutes}
              onChange={(e) => setNewEstMinutes(e.target.value)}
              required
            />
          </div>

          <TextField
            id="admin-new-unit-title"
            label="Judul bab"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Contoh: Persamaan Eksponen"
            required
          />

          <TextareaField
            id="admin-new-unit-summary"
            name="summary"
            label="Ringkasan subtopik"
            rows={2}
            value={newSummary}
            onChange={(e) => setNewSummary(e.target.value)}
            placeholder="Ringkasan singkat materi yang dipelajari pada bab ini."
          />

          <div className="space-y-2.5 rounded-[14px] border border-[var(--line)] bg-[var(--surface-soft)]/50 p-3.5">
            <p className="text-sm font-semibold text-[var(--ink)]">Visibilitas bab</p>
            <div
              role="radiogroup"
              aria-label="Visibilitas bab"
              className="grid grid-cols-1 gap-2 sm:grid-cols-2"
            >
              {(
                [
                  {
                    key: 'private',
                    label: APP_COPY.contentCms.visibility.privateLabel,
                    desc: APP_COPY.contentCms.visibility.privateDescription,
                    Icon: Lock,
                  },
                  {
                    key: 'public',
                    label: APP_COPY.contentCms.visibility.publicLabel,
                    desc: APP_COPY.contentCms.visibility.publicDescription,
                    Icon: Globe,
                  },
                ] as const
              ).map(({ key, label, desc, Icon }) => {
                const selected = newVisibility === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      setNewVisibility(key);
                      if (key === 'private') setNewIsPublic(false);
                    }}
                    className={[
                      'flex flex-col items-start gap-1 rounded-[12px] border p-3 text-left transition-colors',
                      selected
                        ? 'border-[var(--forest)] bg-[var(--forest-soft)]/60 text-[var(--ink)]'
                        : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]',
                    ].join(' ')}
                  >
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--ink)]">
                      <Icon size={14} strokeWidth={1.9} aria-hidden="true" />
                      <span>{label}</span>
                    </span>
                    <span className="text-xs leading-snug text-[var(--ink-muted)]">{desc}</span>
                  </button>
                );
              })}
            </div>

            {newVisibility === 'public' && (
              <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2.5 pt-1 text-sm font-medium text-[var(--ink)]">
                <input
                  type="checkbox"
                  checked={newIsPublic}
                  onChange={(e) => setNewIsPublic(e.target.checked)}
                  className="h-4 w-4 rounded accent-[var(--forest)]"
                />
                <span>{APP_COPY.contentCms.visibility.showInPublicCatalogLabel}</span>
              </label>
            )}
          </div>

          {createError && <StatusBanner tone="bad">{createError}</StatusBanner>}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCreateOpen(false)}
              disabled={creatingUnit}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={creatingUnit}
              loadingText="Menyimpan..."
            >
              Simpan bab baru
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
