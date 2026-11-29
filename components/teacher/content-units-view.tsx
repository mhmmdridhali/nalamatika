'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useState, useTransition } from 'react';
import {
  CheckCircle2,
  Download,
  FileUp,
  Globe,
  GripVertical,
  Lock,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { ContentImportPanel } from '@/components/teacher/content-import-panel';
import { useSortableList } from '@/components/teacher/use-sortable-list';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ContentStatusChip } from '@/components/ui/content-status-chip';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { Modal } from '@/components/ui/modal';
import { SideDrawer } from '@/components/ui/side-drawer';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast-provider';
import {
  bulkTransitionUnitsAction,
  createUnitAction,
  deleteUnitAction,
  reorderUnitsByIdsAction,
} from '@/lib/actions/content';
import { APP_COPY } from '@/lib/config/copy';
import type { ContentStatus } from '@/lib/content/status';
import type { TeacherUnitListItem } from '@/lib/server/content-service';
import type { RecentImportJobItem } from '@/lib/server/import-service';

export interface ContentUnitsViewProps {
  units: TeacherUnitListItem[];
  canEdit: boolean;
  recentJobs: RecentImportJobItem[];
  initialImportOpen?: boolean;
}

const GRADE_FILTERS: Array<{ value: 'all' | 10 | 11 | 12; label: string }> = [
  { value: 'all', label: 'Semua kelas' },
  { value: 10, label: 'Kelas X' },
  { value: 11, label: 'Kelas XI' },
  { value: 12, label: 'Kelas XII' },
];

const STATUS_FILTERS: Array<{ value: 'all' | ContentStatus; label: string }> = [
  { value: 'all', label: 'Semua status' },
  { value: 'draft', label: APP_COPY.contentCms.statusLabels.draft },
  { value: 'verified', label: APP_COPY.contentCms.statusLabels.verified },
  { value: 'published', label: APP_COPY.contentCms.statusLabels.published },
];

export function ContentUnitsView({
  units,
  canEdit,
  recentJobs,
  initialImportOpen = false,
}: ContentUnitsViewProps) {
  const router = useRouter();
  const { toast, scheduleUndoableAction } = useToast();

  const [gradeFilter, setGradeFilter] = useState<'all' | 10 | 11 | 12>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ContentStatus>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [hiddenUnitIds, setHiddenUnitIds] = useState<string[]>([]);

  // Optimistic order override selaras dengan snapshot server agar bebas flicker tanpa setState-in-effect
  const baseOrderSignature = useMemo(
    () => units.map((u) => `${u.id}:${u.sortOrder}`).join('|'),
    [units],
  );
  const [orderOverride, setOrderOverride] = useState<{
    baseSignature: string;
    ids: string[];
  } | null>(null);

  // Modal Tambah Bab & Drawer Impor Excel + AI Kit
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(initialImportOpen);
  const [unitToDelete, setUnitToDelete] = useState<TeacherUnitListItem | null>(null);

  // Create form fields
  const [newCode, setNewCode] = useState('');
  const [newGrade, setNewGrade] = useState<10 | 11 | 12>(10);
  const [newTitle, setNewTitle] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [newEstMinutes, setNewEstMinutes] = useState('30');
  const [newIsPublic, setNewIsPublic] = useState(true);
  const [createError, setCreateError] = useState<string | null>(null);

  const [isPending, startTransition] = useTransition();

  const orderedUnits = useMemo(() => {
    const visible = units.filter((u) => !hiddenUnitIds.includes(u.id));
    if (!orderOverride || orderOverride.baseSignature !== baseOrderSignature) {
      return visible;
    }
    const rank = new Map(orderOverride.ids.map((id, idx) => [id, idx]));
    return [...visible].sort((a, b) => {
      const ra = rank.get(a.id) ?? Number.MAX_SAFE_INTEGER;
      const rb = rank.get(b.id) ?? Number.MAX_SAFE_INTEGER;
      return ra - rb;
    });
  }, [units, hiddenUnitIds, orderOverride, baseOrderSignature]);

  const filteredUnits = useMemo(() => {
    return orderedUnits.filter((u) => {
      if (gradeFilter !== 'all' && u.grade !== gradeFilter) return false;
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      return true;
    });
  }, [orderedUnits, gradeFilter, statusFilter]);

  const handleCommitReorder = useCallback(
    async (_reorderedItems: TeacherUnitListItem[], orderedIds: string[]) => {
      const orderedSet = new Set(orderedIds);
      let cursor = 0;
      const nextFullIds = orderedUnits.map((u) => {
        if (orderedSet.has(u.id)) {
          const id = orderedIds[cursor]!;
          cursor += 1;
          return id;
        }
        return u.id;
      });

      setOrderOverride({ baseSignature: baseOrderSignature, ids: nextFullIds });
      const res = await reorderUnitsByIdsAction(orderedIds);
      if (!res.ok) {
        setOrderOverride(null);
        toast({
          title: 'Gagal menyimpan urutan bab',
          description: res.error ?? APP_COPY.errors.unexpected,
          tone: 'error',
        });
        return;
      }
      toast({ title: 'Urutan bab diperbarui', tone: 'success' });
      router.refresh();
    },
    [orderedUnits, baseOrderSignature, router, toast],
  );

  const { draggingId, overId, getHandleProps } = useSortableList({
    groupId: 'units-table',
    items: filteredUnits,
    getId: (u) => u.id,
    disabled: !canEdit || isPending,
    onCommitOrder: handleCommitReorder,
  });

  function closeImportDrawer() {
    setImportOpen(false);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('impor')) {
        url.searchParams.delete('impor');
        const qs = url.searchParams.toString();
        window.history.replaceState(null, '', qs ? `${url.pathname}?${qs}` : url.pathname);
      }
    }
  }

  function handleCreateUnit(event: React.FormEvent) {
    event.preventDefault();
    setCreateError(null);
    startTransition(async () => {
      const res = await createUnitAction({
        code: newCode,
        grade: newGrade,
        track: 'REG',
        title: newTitle,
        summary: newSummary,
        learningObjectives: [],
        estMinutes: Math.max(5, Number(newEstMinutes) || 30),
        isPublic: newIsPublic,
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
      toast({ title: `Bab ${res.code} dibuat sebagai Konsep`, tone: 'success' });
      router.push(`/guru/konten/unit/${res.id}`);
    });
  }

  function handleConfirmDelete() {
    if (!unitToDelete) return;
    const target = unitToDelete;
    setUnitToDelete(null);
    setHiddenUnitIds((prev) => [...prev, target.id]);
    setSelectedIds((prev) => prev.filter((id) => id !== target.id));

    scheduleUndoableAction({
      label: `Bab ${target.code} dihapus`,
      description: 'Bab dan seluruh aktivitasnya akan dihapus permanen dalam 5 detik.',
      onUndo: () => {
        setHiddenUnitIds((prev) => prev.filter((id) => id !== target.id));
      },
      onCommit: async () => {
        const res = await deleteUnitAction(target.id);
        if (!res.ok) {
          setHiddenUnitIds((prev) => prev.filter((id) => id !== target.id));
          toast({
            title: 'Gagal menghapus bab',
            description: res.error ?? APP_COPY.errors.unexpected,
            tone: 'error',
          });
          return;
        }
        router.refresh();
      },
    });
  }

  function handleBulkStatus(nextStatus: ContentStatus, clearSelection: () => void) {
    if (selectedIds.length === 0) return;
    startTransition(async () => {
      const res = await bulkTransitionUnitsAction(selectedIds, nextStatus);
      if (!res.ok) {
        toast({ title: 'Gagal memperbarui status', description: res.error, tone: 'error' });
        return;
      }
      const statusLabel = APP_COPY.contentCms.statusLabels[nextStatus];
      toast({
        title: `${res.updatedCount} bab diubah ke ${statusLabel}`,
        description:
          res.skippedCount > 0
            ? `${res.skippedCount} bab dilewati (periksa syarat alur status).`
            : undefined,
        tone: res.updatedCount > 0 ? 'success' : 'warning',
      });
      clearSelection();
      router.refresh();
    });
  }

  const columns: DataTableColumn<TeacherUnitListItem>[] = useMemo(
    () => [
      {
        key: 'title',
        header: 'Bab',
        sortable: true,
        sortValue: (row) => row.code,
        cell: (row) => (
          <div className="flex items-start gap-2.5">
            {canEdit && (
              <button
                {...getHandleProps(row.id, row.code)}
                className="touch-none mt-0.5 inline-flex h-8 w-8 shrink-0 cursor-grab items-center justify-center rounded-[8px] text-[var(--ink-muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--ink)] active:cursor-grabbing"
              >
                <GripVertical size={16} strokeWidth={1.8} aria-hidden="true" />
              </button>
            )}
            <div className="min-w-0 space-y-0.5">
              <Link
                href={`/guru/konten/unit/${row.id}`}
                onClick={(e) => e.stopPropagation()}
                className="block font-display text-sm font-bold text-[var(--ink)] hover:text-[var(--forest)] hover:underline sm:text-base"
              >
                <span className="tabular-nums text-[var(--forest)]">{row.code}</span> · {row.title}
              </Link>
              {row.prerequisiteCodes.length > 0 && (
                <p className="text-xs text-[var(--ink-muted)]">
                  Prasyarat: {row.prerequisiteCodes.join(', ')}
                </p>
              )}
            </div>
          </div>
        ),
      },
      {
        key: 'grade',
        header: 'Kelas',
        sortable: true,
        sortValue: (row) => row.grade,
        cell: (row) => (
          <span className="tabular-nums text-sm font-semibold text-[var(--ink)]">
            Kelas {row.grade === 10 ? 'X' : row.grade === 11 ? 'XI' : 'XII'}
          </span>
        ),
      },
      {
        key: 'activities',
        header: 'Aktivitas',
        sortable: true,
        sortValue: (row) => row.activityCount,
        cell: (row) => (
          <span className="tabular-nums text-xs font-medium text-[var(--ink-muted)]">
            {row.publishedActivityCount}/{row.activityCount} terbit
          </span>
        ),
      },
      {
        key: 'status',
        header: 'Status',
        sortable: true,
        sortValue: (row) => row.status,
        cell: (row) => <ContentStatusChip status={row.status} />,
      },
      {
        key: 'access',
        header: 'Akses',
        hideOnMobile: true,
        cell: (row) => (
          <span className="inline-flex items-center gap-1 text-xs text-[var(--ink-muted)]">
            {row.isPublic ? (
              <>
                <Globe size={13} strokeWidth={1.8} aria-hidden="true" />
                <span>Terbuka</span>
              </>
            ) : (
              <>
                <Lock size={13} strokeWidth={1.8} aria-hidden="true" />
                <span>Siswa saja</span>
              </>
            )}
          </span>
        ),
      },
      {
        key: 'actions',
        header: 'Aksi',
        align: 'right',
        cell: (row) => (
          <div
            className="flex flex-nowrap items-center justify-end gap-1.5 whitespace-nowrap"
            onClick={(e) => e.stopPropagation()}
          >
            <Link
              href={`/guru/konten/unit/${row.id}`}
              className="inline-flex min-h-[34px] items-center rounded-[9px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)] hover:text-[var(--forest)]"
            >
              {canEdit ? 'Kelola' : 'Lihat'}
            </Link>
            {canEdit && (
              <button
                type="button"
                onClick={() => setUnitToDelete(row)}
                disabled={isPending}
                title={`Hapus ${row.code}`}
                aria-label={`Hapus ${row.code}`}
                className="inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[9px] border border-[var(--bad)]/35 bg-[var(--bad-soft)] text-[var(--bad)] transition-opacity hover:opacity-85"
              >
                <Trash2 size={15} strokeWidth={1.85} aria-hidden="true" />
              </button>
            )}
          </div>
        ),
      },
    ],
    [canEdit, getHandleProps, isPending],
  );

  return (
    <div className="space-y-5">
      {!canEdit && (
        <StatusBanner tone="info" title="Mode baca saja">
          {APP_COPY.contentCms.readOnlyBanner}
        </StatusBanner>
      )}

      <DataTable
        data={filteredUnits}
        columns={columns}
        rowKey={(row) => row.id}
        caption="Tabel daftar bab kurikulum Nalamatika"
        searchable={true}
        searchPlaceholder="Cari kode atau judul bab..."
        getSearchText={(row) => `${row.code} ${row.title} ${row.summary}`}
        pageSize={10}
        selectable={canEdit}
        selectedKeys={selectedIds}
        onSelectionChange={setSelectedIds}
        onRowClick={(row) => router.push(`/guru/konten/unit/${row.id}`)}
        getRowProps={(row) => ({
          'data-sortable-group': 'units-table',
          'data-sortable-id': row.id,
          className:
            draggingId === row.id
              ? 'opacity-60'
              : overId === row.id && draggingId
                ? 'ring-2 ring-inset ring-[var(--forest)]'
                : '',
        })}
        bulkActions={(_rows, clearSelection) => (
          <>
            <button
              type="button"
              disabled={isPending}
              onClick={() => handleBulkStatus('verified', clearSelection)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] border border-[var(--forest)] bg-[var(--surface)] px-3 text-xs font-bold text-[var(--forest)] hover:bg-[var(--surface-soft)]"
            >
              <CheckCircle2 size={14} strokeWidth={1.8} aria-hidden="true" />
              <span>Tandai diperiksa</span>
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => handleBulkStatus('published', clearSelection)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] bg-[var(--forest)] px-3 text-xs font-bold text-[var(--on-forest)] hover:bg-[var(--forest-press)]"
            >
              <Globe size={14} strokeWidth={1.8} aria-hidden="true" />
              <span>Terbitkan</span>
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => handleBulkStatus('draft', clearSelection)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--surface-soft)]"
            >
              <RotateCcw size={14} strokeWidth={1.8} aria-hidden="true" />
              <span>Ke Konsep</span>
            </button>
          </>
        )}
        filterSlot={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter kelas bab"
              value={gradeFilter}
              onChange={(e) => {
                const v = e.target.value;
                setGradeFilter(v === 'all' ? 'all' : (Number(v) as 10 | 11 | 12));
              }}
              className="min-h-[40px] rounded-[11px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] sm:text-sm"
            >
              {GRADE_FILTERS.map((opt) => (
                <option key={String(opt.value)} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter status bab"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | ContentStatus)}
              className="min-h-[40px] rounded-[11px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] sm:text-sm"
            >
              {STATUS_FILTERS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        }
        toolbarActions={
          canEdit ? (
            <div className="flex flex-wrap items-center gap-2">
              <a
                href="/api/ekspor/konten?format=xlsx"
                title="Ekspor konten (.xlsx)"
                aria-label="Ekspor konten ke Excel (.xlsx)"
                className="inline-flex h-10 w-10 items-center justify-center rounded-[11px] border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)] hover:text-[var(--forest)]"
              >
                <Download size={16} strokeWidth={1.85} aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[11px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-xs font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)] sm:text-sm"
              >
                <FileUp size={15} strokeWidth={1.85} aria-hidden="true" />
                <span>Impor & AI Kit</span>
              </button>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[11px] border-b-2 border-b-[var(--forest-press)] bg-[var(--forest)] px-3.5 text-xs font-semibold text-[var(--on-forest)] transition-all hover:brightness-95 active:translate-y-[1px] sm:text-sm"
              >
                <Plus size={16} strokeWidth={2} aria-hidden="true" />
                <span>Bab baru</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[11px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-xs font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)] sm:text-sm"
            >
              <FileUp size={15} strokeWidth={1.85} aria-hidden="true" />
              <span>Lihat AI Kit</span>
            </button>
          )
        }
        emptyState={<StatusBanner tone="info">{APP_COPY.contentCms.emptyUnits}</StatusBanner>}
      />

      {/* Modal Tambah Bab Baru */}
      <Modal
        open={createOpen}
        onClose={() => !isPending && setCreateOpen(false)}
        title="Tambah Bab Baru"
        description="Bab baru dimulai sebagai Konsep untuk disusun aktivitas materi dan soalnya sebelum diterbitkan."
        size="md"
        busy={isPending}
      >
        <form onSubmit={handleCreateUnit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <TextField
              id="new-unit-code"
              label="Kode bab"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              placeholder="Contoh: X-11"
              required
            />

            <div className="space-y-1.5">
              <label
                htmlFor="new-unit-grade"
                className="block text-sm font-semibold text-[var(--ink)]"
              >
                Kelas
              </label>
              <select
                id="new-unit-grade"
                value={newGrade}
                onChange={(e) => setNewGrade(Number(e.target.value) as 10 | 11 | 12)}
                className="min-h-[48px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-base text-[var(--ink)]"
              >
                <option value={10}>Kelas X</option>
                <option value={11}>Kelas XI</option>
                <option value={12}>Kelas XII</option>
              </select>
            </div>

            <TextField
              id="new-unit-minutes"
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
            id="new-unit-title"
            label="Judul bab"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Contoh: Persamaan Eksponen"
            required
          />

          <div className="space-y-1.5">
            <label
              htmlFor="new-unit-summary"
              className="block text-sm font-semibold text-[var(--ink)]"
            >
              Ringkasan subtopik
            </label>
            <textarea
              id="new-unit-summary"
              rows={2}
              value={newSummary}
              onChange={(e) => setNewSummary(e.target.value)}
              placeholder="Ringkasan singkat materi yang dipelajari pada bab ini."
              className="w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
            />
          </div>

          <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2.5 text-sm font-medium text-[var(--ink)]">
            <input
              type="checkbox"
              checked={newIsPublic}
              onChange={(e) => setNewIsPublic(e.target.checked)}
              className="h-4 w-4 rounded accent-[var(--forest)]"
            />
            <span>Bab terbuka untuk publik (dapat dibaca tamu setelah Terbit)</span>
          </label>

          {createError && <StatusBanner tone="bad">{createError}</StatusBanner>}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCreateOpen(false)}
              disabled={isPending}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary" loading={isPending} loadingText="Menyimpan...">
              Simpan bab baru
            </Button>
          </div>
        </form>
      </Modal>

      {/* SideDrawer Impor Excel & AI Kit Wawancara */}
      <SideDrawer
        open={importOpen}
        onClose={closeImportDrawer}
        title="Impor Excel & AI Kit Wawancara"
        subtitle="Susun materi dan soal lewat Excel (.xlsx) berbahasa Indonesia atau konversi file soal mentah dengan AI."
        width="xl"
      >
        <ContentImportPanel
          canEdit={canEdit}
          units={units.map((u) => ({ id: u.id, code: u.code, title: u.title, grade: u.grade }))}
          recentJobs={recentJobs}
          onImported={() => router.refresh()}
        />
      </SideDrawer>

      <ConfirmDialog
        open={Boolean(unitToDelete)}
        title={APP_COPY.contentCms.deleteUnitTitle}
        description={
          unitToDelete
            ? `Bab ${unitToDelete.code} (${unitToDelete.title}) akan dihapus permanen.`
            : APP_COPY.contentCms.deleteUnitDescription
        }
        confirmLabel={APP_COPY.contentCms.actions.delete}
        destructive={true}
        loading={isPending}
        onConfirm={handleConfirmDelete}
        onCancel={() => setUnitToDelete(null)}
      />
    </div>
  );
}
