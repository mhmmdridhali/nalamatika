'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileUp,
  Globe,
  GripVertical,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { ContentImportPanel } from '@/components/teacher/content-import-panel';
import { useSortableList } from '@/components/teacher/use-sortable-list';
import { Button, IconButton } from '@/components/ui/button';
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
  duplicateUnitAction,
  reorderUnitsByIdsAction,
} from '@/lib/actions/content';
import { APP_COPY } from '@/lib/config/copy';
import { formatBulkTransitionDescription, type ContentStatus } from '@/lib/content/status';
import type { TeacherUnitListItem, UnitVisibility } from '@/lib/server/content-service';
import type { RecentImportJobItem } from '@/lib/server/import-service';

export interface ContentUnitsViewProps {
  units: TeacherUnitListItem[];
  canEdit: boolean;
  actorId?: string;
  recentJobs: RecentImportJobItem[];
  initialImportOpen?: boolean;
}

type OwnershipFilter = 'all' | 'mine' | 'publicOthers';

const OWNERSHIP_FILTERS: Array<{ value: OwnershipFilter; label: string }> = [
  { value: 'all', label: APP_COPY.contentCms.visibility.ownershipFilters.all },
  { value: 'mine', label: APP_COPY.contentCms.visibility.ownershipFilters.mine },
  { value: 'publicOthers', label: APP_COPY.contentCms.visibility.ownershipFilters.publicOthers },
];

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

const subscribeNoop = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

function formatShortDateId(iso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Makassar',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

function formatFullDateTimeId(iso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Makassar',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 16);
  }
}

function formatRelativeUpdateId(iso: string, isClient: boolean): string {
  if (!isClient) return formatShortDateId(iso);
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return formatShortDateId(iso);
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Baru saja';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} menit lalu`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} jam lalu`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays} hari lalu`;
  return formatShortDateId(iso);
}

export function ContentUnitsView({
  units,
  canEdit,
  actorId,
  recentJobs,
  initialImportOpen = false,
}: ContentUnitsViewProps) {
  const router = useRouter();
  const { toast, scheduleUndoableAction } = useToast();
  const isClient = useSyncExternalStore(subscribeNoop, getClientSnapshot, getServerSnapshot);

  const [gradeFilter, setGradeFilter] = useState<'all' | 10 | 11 | 12>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ContentStatus>('all');
  const [ownershipFilter, setOwnershipFilter] = useState<OwnershipFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [tableSortState, setTableSortState] = useState<{ key: string; dir: 'asc' | 'desc' } | null>(
    null,
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [hiddenUnitIds, setHiddenUnitIds] = useState<string[]>([]);

  // Optimistic order override setelah Simpan urutan agar bebas flicker
  const baseOrderSignature = useMemo(
    () => units.map((u) => `${u.id}:${u.sortOrder}`).join('|'),
    [units],
  );
  const [orderOverride, setOrderOverride] = useState<{
    baseSignature: string;
    ids: string[];
  } | null>(null);

  // Mode Urutkan tersembunyi secara default (MAN-01)
  const [isReordering, setIsReordering] = useState(false);
  const [draftOrderIds, setDraftOrderIds] = useState<string[] | null>(null);
  const [confirmCancelReorder, setConfirmCancelReorder] = useState(false);

  // Modal Tambah Bab, Modal Periksa & Terbitkan Massal, & Drawer Impor Excel + AI Kit
  const [createOpen, setCreateOpen] = useState(false);
  const [bulkPublishModalOpen, setBulkPublishModalOpen] = useState(false);
  const [bulkVerifyChecked, setBulkVerifyChecked] = useState(false);
  const [bulkCascadeReadyActivities, setBulkCascadeReadyActivities] = useState(true);
  const [importOpen, setImportOpen] = useState(initialImportOpen);
  const [unitToDelete, setUnitToDelete] = useState<TeacherUnitListItem | null>(null);

  // Create form fields
  const [newCode, setNewCode] = useState('');
  const [newGrade, setNewGrade] = useState<10 | 11 | 12>(10);
  const [newTitle, setNewTitle] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [newEstMinutes, setNewEstMinutes] = useState('30');
  const [newVisibility, setNewVisibility] = useState<UnitVisibility>('private');
  const [newIsPublic, setNewIsPublic] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [pendingActionKey, setPendingActionKey] = useState<string | null>(null);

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

  const editableUnits = useMemo(() => orderedUnits.filter((u) => u.canEdit), [orderedUnits]);

  const draftOrderedUnits = useMemo(() => {
    if (!isReordering || !draftOrderIds) return orderedUnits;
    const rank = new Map(draftOrderIds.map((id, idx) => [id, idx]));
    return [...editableUnits].sort((a, b) => {
      const ra = rank.get(a.id) ?? Number.MAX_SAFE_INTEGER;
      const rb = rank.get(b.id) ?? Number.MAX_SAFE_INTEGER;
      return ra - rb;
    });
  }, [isReordering, draftOrderIds, orderedUnits, editableUnits]);

  const hasOrderChanges = useMemo(() => {
    if (!isReordering || !draftOrderIds) return false;
    const originalIds = editableUnits.map((u) => u.id);
    if (draftOrderIds.length !== originalIds.length) return true;
    return draftOrderIds.some((id, idx) => id !== originalIds[idx]);
  }, [isReordering, draftOrderIds, editableUnits]);

  const filteredUnits = useMemo(() => {
    if (isReordering) return draftOrderedUnits;
    return orderedUnits.filter((u) => {
      if (gradeFilter !== 'all' && u.grade !== gradeFilter) return false;
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (ownershipFilter === 'mine') {
        if (actorId ? u.createdById !== actorId : !u.canEdit) return false;
      } else if (ownershipFilter === 'publicOthers') {
        if (u.visibility !== 'public' || (actorId && u.createdById === actorId)) return false;
      }
      return true;
    });
  }, [
    isReordering,
    draftOrderedUnits,
    orderedUnits,
    gradeFilter,
    statusFilter,
    ownershipFilter,
    actorId,
  ]);

  const handleDraftReorder = useCallback(
    (_reorderedItems: TeacherUnitListItem[], orderedIds: string[]) => {
      setDraftOrderIds(orderedIds);
    },
    [],
  );

  const { draggingId, overId, moveItem, getHandleProps } = useSortableList({
    groupId: 'units-table',
    items: filteredUnits,
    getId: (u) => u.id,
    disabled: !canEdit || !isReordering || pendingActionKey !== null,
    onCommitOrder: handleDraftReorder,
  });

  function enterReorderMode() {
    setGradeFilter('all');
    setStatusFilter('all');
    setOwnershipFilter('all');
    setSearchQuery('');
    setTableSortState(null);
    setSelectedIds([]);
    setDraftOrderIds(editableUnits.map((u) => u.id));
    setIsReordering(true);
  }

  function exitReorderMode() {
    setIsReordering(false);
    setDraftOrderIds(null);
    setConfirmCancelReorder(false);
  }

  function handleRequestCancelReorder() {
    if (hasOrderChanges) {
      setConfirmCancelReorder(true);
      return;
    }
    exitReorderMode();
  }

  async function handleSaveOrder() {
    if (!draftOrderIds || !hasOrderChanges) {
      exitReorderMode();
      return;
    }
    const targetIds = draftOrderIds;
    setPendingActionKey('save-order');
    try {
      setOrderOverride({ baseSignature: baseOrderSignature, ids: targetIds });
      const res = await reorderUnitsByIdsAction(targetIds);
      if (!res.ok) {
        setOrderOverride(null);
        toast({
          title: 'Gagal menyimpan urutan bab',
          description: res.error ?? APP_COPY.errors.unexpected,
          tone: 'error',
        });
        return;
      }
      toast({ title: 'Urutan bab disimpan', tone: 'success' });
      exitReorderMode();
      router.refresh();
    } finally {
      setPendingActionKey(null);
    }
  }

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

  async function handleCreateUnit(event: React.FormEvent) {
    event.preventDefault();
    setCreateError(null);
    setPendingActionKey('create-unit');
    try {
      const res = await createUnitAction({
        code: newCode,
        grade: newGrade,
        track: 'REG',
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
      setNewVisibility('private');
      setNewIsPublic(false);
      toast({ title: `Bab ${res.code} dibuat sebagai Konsep Privat`, tone: 'success' });
      router.push(`/guru/konten/unit/${res.id}`);
    } finally {
      setPendingActionKey(null);
    }
  }

  const handleDuplicateUnit = useCallback(
    async (row: TeacherUnitListItem) => {
      setPendingActionKey(`dup-unit:${row.id}`);
      try {
        const res = await duplicateUnitAction(row.id);
        if (!res.ok) {
          toast({
            title: 'Gagal menduplikasi bab',
            description: res.error ?? APP_COPY.errors.unexpected,
            tone: 'error',
          });
          return;
        }
        toast({
          title: `Bab "${row.code}" diduplikasi ke ${res.code}`,
          description: 'Salinan disimpan sebagai Konsep Privat milik Anda.',
          tone: 'success',
        });
        router.push(`/guru/konten/unit/${res.id}`);
      } finally {
        setPendingActionKey(null);
      }
    },
    [router, toast],
  );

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

  async function handleBulkStatus(
    nextStatus: ContentStatus,
    clearSelection: () => void,
    options?: { confirmVerification?: boolean; cascadeReadyActivities?: boolean },
  ) {
    if (selectedIds.length === 0) return;
    setPendingActionKey(`bulk:${nextStatus}`);
    try {
      const res = await bulkTransitionUnitsAction(selectedIds, nextStatus, options);
      if (!res.ok) {
        toast({ title: 'Gagal memperbarui status', description: res.error, tone: 'error' });
        return;
      }
      setBulkPublishModalOpen(false);
      const statusLabel = APP_COPY.contentCms.statusLabels[nextStatus];
      toast({
        title: `${res.updatedCount} bab diubah ke ${statusLabel}`,
        description: formatBulkTransitionDescription(res.skippedCount, res.errors, 'bab'),
        tone: res.updatedCount > 0 ? 'success' : 'warning',
      });
      clearSelection();
      router.refresh();
    } finally {
      setPendingActionKey(null);
    }
  }

  function handleBulkPublishClick(clearSelection: () => void) {
    const selectedUnits = filteredUnits.filter((u) => selectedIds.includes(u.id));
    const hasDraftUnit = selectedUnits.some((u) => u.canEdit && u.status === 'draft');
    if (hasDraftUnit) {
      setBulkVerifyChecked(false);
      setBulkCascadeReadyActivities(true);
      setBulkPublishModalOpen(true);
      return;
    }
    void handleBulkStatus('published', clearSelection);
  }

  const rowOrderIndexMap = useMemo(
    () => new Map(filteredUnits.map((u, idx) => [u.id, idx])),
    [filteredUnits],
  );

  const columns: DataTableColumn<TeacherUnitListItem>[] = useMemo(
    () => [
      {
        key: 'title',
        header: 'Bab',
        sortable: true,
        sortValue: (row) => row.code,
        cell: (row) => {
          const rowIdx = rowOrderIndexMap.get(row.id) ?? 0;
          return (
            <div className="flex items-center gap-2.5">
              {canEdit && isReordering && (
                <div
                  className="flex shrink-0 items-center gap-1"
                  onClick={(event) => event.stopPropagation()}
                >
                  <button
                    {...getHandleProps(row.id, row.code)}
                    className="touch-none inline-flex h-11 w-11 shrink-0 cursor-grab items-center justify-center rounded-[10px] border border-[var(--line)] bg-[var(--surface-soft)] text-[var(--ink-muted)] hover:bg-[var(--forest-soft)] hover:text-[var(--forest)] active:cursor-grabbing"
                  >
                    <GripVertical size={18} strokeWidth={1.85} aria-hidden="true" />
                  </button>
                  <div className="flex flex-col gap-1">
                    <IconButton
                      size="xs"
                      variant="secondary"
                      label={`Naikkan urutan ${row.code}`}
                      disabled={rowIdx <= 0 || pendingActionKey !== null}
                      onClick={() => moveItem(row.id, 'up')}
                      className="h-7 min-h-[28px] w-7 min-w-[28px] rounded-[7px]"
                    >
                      <ArrowUp size={13} strokeWidth={2} aria-hidden="true" />
                    </IconButton>
                    <IconButton
                      size="xs"
                      variant="secondary"
                      label={`Turunkan urutan ${row.code}`}
                      disabled={rowIdx >= filteredUnits.length - 1 || pendingActionKey !== null}
                      onClick={() => moveItem(row.id, 'down')}
                      className="h-7 min-h-[28px] w-7 min-w-[28px] rounded-[7px]"
                    >
                      <ArrowDown size={13} strokeWidth={2} aria-hidden="true" />
                    </IconButton>
                  </div>
                </div>
              )}

              <div className="min-w-0 space-y-0.5">
                {isReordering ? (
                  <p className="font-display text-sm font-bold text-[var(--ink)] sm:text-base">
                    <span className="tabular-nums text-[var(--forest)]">{row.code}</span> ·{' '}
                    {row.title}
                  </p>
                ) : (
                  <Link
                    href={`/guru/konten/unit/${row.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="block font-display text-sm font-bold text-[var(--ink)] hover:text-[var(--forest)] hover:underline sm:text-base"
                  >
                    <span className="tabular-nums text-[var(--forest)]">{row.code}</span> ·{' '}
                    {row.title}
                  </Link>
                )}
                <p className="text-xs text-[var(--ink-muted)]">
                  {APP_COPY.contentCms.visibility.createdByPrefix}{' '}
                  <span className="font-medium text-[var(--ink)]">
                    {row.createdByName || APP_COPY.contentCms.visibility.systemCreatorFallback}
                  </span>
                  {row.prerequisiteCodes.length > 0
                    ? ` · Prasyarat: ${row.prerequisiteCodes.join(', ')}`
                    : ''}
                </p>
              </div>
            </div>
          );
        },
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
        key: 'latestUpdatedAt',
        header: 'Diperbarui',
        sortable: true,
        defaultSortDir: 'desc',
        sortValue: (row) => Date.parse(row.latestUpdatedAt) || 0,
        cell: (row) => (
          <time
            dateTime={row.latestUpdatedAt}
            title={`Diperbarui ${formatFullDateTimeId(row.latestUpdatedAt)} WITA`}
            className="tabular-nums whitespace-nowrap text-xs font-medium text-[var(--ink-muted)]"
          >
            {formatRelativeUpdateId(row.latestUpdatedAt, isClient)}
          </time>
        ),
      },
      {
        key: 'access',
        header: 'Akses',
        hideOnMobile: true,
        cell: (row) => (
          <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs text-[var(--ink-muted)]">
            {row.visibility === 'private' ? (
              <>
                <Lock size={13} strokeWidth={1.8} aria-hidden="true" />
                <span>{APP_COPY.contentCms.visibility.privateLabel}</span>
              </>
            ) : row.isPublic ? (
              <>
                <Globe size={13} strokeWidth={1.8} aria-hidden="true" />
                <span>{APP_COPY.contentCms.visibility.publicCatalogLabel}</span>
              </>
            ) : (
              <>
                <Globe size={13} strokeWidth={1.8} aria-hidden="true" />
                <span>{APP_COPY.contentCms.visibility.publicLabel}</span>
              </>
            )}
          </span>
        ),
      },
      {
        key: 'actions',
        header: 'Aksi',
        align: 'right',
        hideOnMobile: isReordering,
        cell: (row) =>
          isReordering ? (
            <span className="tabular-nums text-xs font-semibold text-[var(--ink-muted)]">
              Posisi #{(rowOrderIndexMap.get(row.id) ?? 0) + 1}
            </span>
          ) : (
            <div
              className="inline-grid grid-cols-2 items-center justify-end gap-1.5 whitespace-nowrap"
              onClick={(e) => e.stopPropagation()}
            >
              <Link
                href={`/guru/konten/unit/${row.id}`}
                title={row.canEdit ? `Kelola ${row.code}` : `Lihat ${row.code}`}
                aria-label={row.canEdit ? `Kelola ${row.code}` : `Lihat ${row.code}`}
                className="inline-flex h-9 w-9 min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)] hover:text-[var(--forest)]"
              >
                {row.canEdit ? (
                  <Pencil size={15} strokeWidth={1.85} aria-hidden="true" />
                ) : (
                  <Eye size={15} strokeWidth={1.85} aria-hidden="true" />
                )}
              </Link>
              {row.canEdit ? (
                <IconButton
                  size="xs"
                  variant="danger"
                  label={`Hapus ${row.code}`}
                  disabled={pendingActionKey !== null}
                  onClick={() => setUnitToDelete(row)}
                >
                  <Trash2 size={15} strokeWidth={1.85} aria-hidden="true" />
                </IconButton>
              ) : canEdit ? (
                <IconButton
                  size="xs"
                  variant="secondary"
                  label={`Duplikasi ${row.code} ke bab saya`}
                  loading={pendingActionKey === `dup-unit:${row.id}`}
                  disabled={pendingActionKey !== null && pendingActionKey !== `dup-unit:${row.id}`}
                  onClick={() => void handleDuplicateUnit(row)}
                >
                  <Copy size={15} strokeWidth={1.85} aria-hidden="true" />
                </IconButton>
              ) : (
                <span className="h-9 w-9" aria-hidden="true" />
              )}
            </div>
          ),
      },
    ],
    [
      canEdit,
      isReordering,
      getHandleProps,
      moveItem,
      rowOrderIndexMap,
      filteredUnits.length,
      pendingActionKey,
      isClient,
      handleDuplicateUnit,
    ],
  );

  return (
    <div className="space-y-5">
      {!canEdit && (
        <StatusBanner tone="info" title="Mode baca saja">
          {APP_COPY.contentCms.readOnlyBanner}
        </StatusBanner>
      )}

      {isReordering && (
        <div
          role="region"
          aria-label="Kontrol pengurutan bab"
          className="animate-nala-pop-in flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[var(--forest)] bg-[var(--forest-soft)] px-4 py-3"
        >
          <div className="space-y-0.5">
            <p className="font-display text-sm font-bold text-[var(--forest)]">
              Mode Urutkan Aktif
            </p>
            <p className="text-xs text-[var(--ink)]">
              Seret pegangan di kiri atau tekan tombol panah ↑ / ↓, lalu simpan urutan baru.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="xs"
              disabled={pendingActionKey === 'save-order'}
              onClick={handleRequestCancelReorder}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="primary"
              size="xs"
              loading={pendingActionKey === 'save-order'}
              loadingText="Menyimpan..."
              disabled={!hasOrderChanges}
              onClick={handleSaveOrder}
            >
              Simpan urutan
            </Button>
          </div>
        </div>
      )}

      <DataTable
        data={filteredUnits}
        columns={columns}
        rowKey={(row) => row.id}
        caption="Tabel daftar bab kurikulum Nalamatika"
        searchable={true}
        searchPlaceholder="Cari kode atau judul bab..."
        getSearchText={(row) =>
          `${row.code} ${row.title} ${row.summary} ${row.createdByName ?? ''}`
        }
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        disableSearch={isReordering}
        sortState={tableSortState}
        onSortChange={setTableSortState}
        disableSort={isReordering}
        pageSize={isReordering ? Math.max(orderedUnits.length, 50) : 10}
        selectable={canEdit && !isReordering}
        selectedKeys={selectedIds}
        onSelectionChange={setSelectedIds}
        onRowClick={isReordering ? undefined : (row) => router.push(`/guru/konten/unit/${row.id}`)}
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
            <Button
              type="button"
              variant="secondary"
              size="xs"
              loading={pendingActionKey === 'bulk:verified'}
              disabled={pendingActionKey !== null && pendingActionKey !== 'bulk:verified'}
              onClick={() => handleBulkStatus('verified', clearSelection)}
            >
              <CheckCircle2 size={14} strokeWidth={1.8} aria-hidden="true" />
              <span>Tandai diperiksa</span>
            </Button>
            <Button
              type="button"
              variant="primary"
              size="xs"
              loading={pendingActionKey === 'bulk:published'}
              disabled={pendingActionKey !== null && pendingActionKey !== 'bulk:published'}
              onClick={() => handleBulkPublishClick(clearSelection)}
            >
              <Globe size={14} strokeWidth={1.8} aria-hidden="true" />
              <span>Terbitkan</span>
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="xs"
              loading={pendingActionKey === 'bulk:draft'}
              disabled={pendingActionKey !== null && pendingActionKey !== 'bulk:draft'}
              onClick={() => handleBulkStatus('draft', clearSelection)}
            >
              <RotateCcw size={14} strokeWidth={1.8} aria-hidden="true" />
              <span>Ke Konsep</span>
            </Button>
          </>
        )}
        filterSlot={
          !isReordering ? (
            <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap">
              <select
                aria-label="Filter kelas bab"
                value={gradeFilter}
                onChange={(e) => {
                  const v = e.target.value;
                  setGradeFilter(v === 'all' ? 'all' : (Number(v) as 10 | 11 | 12));
                }}
                className="min-h-[40px] rounded-[11px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-base font-semibold text-[var(--ink)] sm:text-sm"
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
                className="min-h-[40px] rounded-[11px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-base font-semibold text-[var(--ink)] sm:text-sm"
              >
                {STATUS_FILTERS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter kepemilikan bab"
                value={ownershipFilter}
                onChange={(e) => setOwnershipFilter(e.target.value as OwnershipFilter)}
                className="min-h-[40px] rounded-[11px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-base font-semibold text-[var(--ink)] sm:text-sm"
              >
                {OWNERSHIP_FILTERS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          ) : null
        }
        toolbarActions={
          isReordering ? null : canEdit ? (
            <div className="flex flex-nowrap items-center gap-1.5">
              {editableUnits.length > 1 && (
                <IconButton
                  size="sm"
                  variant="secondary"
                  label="Urutkan bab"
                  disabled={pendingActionKey !== null}
                  onClick={enterReorderMode}
                >
                  <ArrowUpDown size={16} strokeWidth={1.85} aria-hidden="true" />
                </IconButton>
              )}
              <a
                href="/api/ekspor/konten?format=xlsx"
                title="Ekspor konten (.xlsx)"
                aria-label="Ekspor konten ke Excel (.xlsx)"
                className="inline-flex h-10 w-10 min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)] hover:text-[var(--forest)]"
              >
                <Download size={16} strokeWidth={1.85} aria-hidden="true" />
              </a>
              <IconButton
                size="sm"
                variant="secondary"
                label="Impor Excel & AI Kit"
                onClick={() => setImportOpen(true)}
              >
                <FileUp size={16} strokeWidth={1.85} aria-hidden="true" />
              </IconButton>
              <IconButton
                size="sm"
                variant="primary"
                label="Tambah bab baru"
                onClick={() => setCreateOpen(true)}
              >
                <Plus size={17} strokeWidth={2} aria-hidden="true" />
              </IconButton>
            </div>
          ) : (
            <IconButton
              size="sm"
              variant="secondary"
              label="Lihat AI Kit"
              onClick={() => setImportOpen(true)}
            >
              <FileUp size={16} strokeWidth={1.85} aria-hidden="true" />
            </IconButton>
          )
        }
        emptyState={<StatusBanner tone="info">{APP_COPY.contentCms.emptyUnits}</StatusBanner>}
      />

      {/* Modal Tambah Bab Baru */}
      <Modal
        open={createOpen}
        onClose={() => pendingActionKey !== 'create-unit' && setCreateOpen(false)}
        title="Tambah Bab Baru"
        description="Bab baru dimulai sebagai Konsep untuk disusun aktivitas materi dan soalnya sebelum diterbitkan."
        size="md"
        busy={pendingActionKey === 'create-unit'}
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
                className="min-h-[48px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-base text-[var(--ink)] sm:text-sm"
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
              className="w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-base text-[var(--ink)] placeholder:text-[var(--ink-muted)] sm:text-sm"
            />
          </div>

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
              disabled={pendingActionKey === 'create-unit'}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={pendingActionKey === 'create-unit'}
              loadingText="Menyimpan..."
            >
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
        onConfirm={handleConfirmDelete}
        onCancel={() => setUnitToDelete(null)}
      />

      <ConfirmDialog
        open={confirmCancelReorder}
        title="Batalkan perubahan urutan?"
        description="Perubahan urutan bab belum disimpan dan akan dikembalikan ke posisi semula."
        confirmLabel="Batalkan perubahan"
        cancelLabel="Lanjut mengurutkan"
        destructive={true}
        onConfirm={exitReorderMode}
        onCancel={() => setConfirmCancelReorder(false)}
      />

      <Modal
        open={bulkPublishModalOpen}
        onClose={() => {
          if (pendingActionKey !== 'bulk:published') setBulkPublishModalOpen(false);
        }}
        title="Periksa & Terbitkan Bab Terpilih"
        description="Konfirmasikan pemeriksaan sebelum menerbitkan bab berstatus Konsep agar langsung tersedia sesuai pengaturan visibilitasnya."
        size="md"
        busy={pendingActionKey === 'bulk:published'}
      >
        <div className="space-y-4">
          <div className="space-y-2.5 rounded-[14px] border border-[var(--line)] bg-[var(--surface-soft)]/50 p-3.5 text-sm">
            <p className="font-semibold text-[var(--ink)]">
              {selectedIds.length} bab dipilih untuk diterbitkan.
            </p>
            <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-sm text-[var(--ink)]">
              <input
                type="checkbox"
                checked={bulkCascadeReadyActivities}
                onChange={(e) => setBulkCascadeReadyActivities(e.target.checked)}
                className="mt-1 h-4 w-4 rounded accent-[var(--forest)]"
              />
              <span>
                Sekaligus terbitkan aktivitas yang sudah siap di dalam bab terpilih (beserta soal
                kuis di dalamnya)
              </span>
            </label>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-[12px] border border-[var(--forest)]/30 bg-[var(--forest-soft)]/50 p-3 text-sm font-medium text-[var(--ink)]">
            <input
              type="checkbox"
              checked={bulkVerifyChecked}
              onChange={(e) => setBulkVerifyChecked(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-[var(--forest)]"
            />
            <span>Saya sudah memeriksa kebenaran materi dan kunci jawaban pada bab terpilih.</span>
          </label>

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              disabled={pendingActionKey === 'bulk:published'}
              onClick={() => setBulkPublishModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="primary"
              loading={pendingActionKey === 'bulk:published'}
              loadingText="Menerbitkan..."
              disabled={!bulkVerifyChecked}
              onClick={() =>
                void handleBulkStatus('published', () => setSelectedIds([]), {
                  confirmVerification: true,
                  cascadeReadyActivities: bulkCascadeReadyActivities,
                })
              }
            >
              <Globe size={15} strokeWidth={1.85} aria-hidden="true" />
              <span>{APP_COPY.contentCms.actions.verifyAndPublish}</span>
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
