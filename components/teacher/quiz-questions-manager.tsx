'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Globe,
  GripVertical,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { ContentRenderer } from '@/components/content/content-renderer';
import { QuestionEditorPanel } from '@/components/teacher/question-editor-panel';
import { useSortableList } from '@/components/teacher/use-sortable-list';
import { Button, IconButton } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ContentStatusChip } from '@/components/ui/content-status-chip';
import { useToast } from '@/components/ui/toast-provider';
import {
  bulkTransitionQuestionsAction,
  deleteQuestionAction,
  duplicateQuestionAction,
  reorderQuestionsByIdsAction,
  transitionQuestionStatusAction,
} from '@/lib/actions/questions';
import { APP_COPY } from '@/lib/config/copy';
import {
  formatBulkTransitionDescription,
  type ContentStatus,
  type QuestionType,
} from '@/lib/content/status';
import { MASTERY_LEVEL_META } from '@/lib/mastery/rules';
import type { TeacherActivityItem } from '@/lib/server/content-service';
import type { TeacherQuestionItem } from '@/lib/server/question-service';

export interface QuizQuestionsManagerProps {
  unitId: string;
  activity: TeacherActivityItem;
  questions: TeacherQuestionItem[];
  canEdit: boolean;
  onPreviewQuiz: () => void;
}

const TYPE_LABEL: Record<QuestionType, string> = {
  mcq: 'Pilihan ganda',
  mcq_complex: 'PG kompleks',
  short_answer: 'Isian singkat',
  essay: 'Uraian',
};

const PAGE_SIZE = 10;

export function QuizQuestionsManager({
  unitId,
  activity,
  questions,
  canEdit,
  onPreviewQuiz,
}: QuizQuestionsManagerProps) {
  const router = useRouter();
  const { toast, scheduleUndoableAction } = useToast();
  const [editingQuestion, setEditingQuestion] = useState<TeacherQuestionItem | null | undefined>(
    undefined,
  );
  const [questionToDelete, setQuestionToDelete] = useState<TeacherQuestionItem | null>(null);
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | ContentStatus>('all');
  const [page, setPage] = useState(1);
  const [pendingActionKey, setPendingActionKey] = useState<string | null>(null);

  const baseStatusSignature = useMemo(
    () => questions.map((q) => `${q.id}:${q.status}`).join('|'),
    [questions],
  );
  const [optimisticStatuses, setOptimisticStatuses] = useState<{
    baseSignature: string;
    map: Record<string, ContentStatus>;
  } | null>(null);
  const activeStatusMap = useMemo(
    () =>
      optimisticStatuses && optimisticStatuses.baseSignature === baseStatusSignature
        ? optimisticStatuses.map
        : {},
    [optimisticStatuses, baseStatusSignature],
  );

  const baseOrderSignature = useMemo(
    () => questions.map((q) => `${q.id}:${q.sortOrder}`).join('|'),
    [questions],
  );
  const [orderOverride, setOrderOverride] = useState<{
    baseSignature: string;
    ids: string[];
  } | null>(null);
  const [isReordering, setIsReordering] = useState(false);
  const [draftOrderIds, setDraftOrderIds] = useState<string[] | null>(null);
  const [confirmCancelReorder, setConfirmCancelReorder] = useState(false);

  const orderedQuestions = useMemo(() => {
    const visible = questions.filter((q) => !hiddenIds.includes(q.id));
    if (!orderOverride || orderOverride.baseSignature !== baseOrderSignature) {
      return visible;
    }
    const rank = new Map(orderOverride.ids.map((id, idx) => [id, idx]));
    return [...visible].sort((a, b) => {
      const ra = rank.get(a.id) ?? Number.MAX_SAFE_INTEGER;
      const rb = rank.get(b.id) ?? Number.MAX_SAFE_INTEGER;
      return ra - rb;
    });
  }, [questions, hiddenIds, orderOverride, baseOrderSignature]);

  const draftOrderedQuestions = useMemo(() => {
    if (!isReordering || !draftOrderIds) return orderedQuestions;
    const rank = new Map(draftOrderIds.map((id, idx) => [id, idx]));
    return [...orderedQuestions].sort((a, b) => {
      const ra = rank.get(a.id) ?? Number.MAX_SAFE_INTEGER;
      const rb = rank.get(b.id) ?? Number.MAX_SAFE_INTEGER;
      return ra - rb;
    });
  }, [isReordering, draftOrderIds, orderedQuestions]);

  const hasOrderChanges = useMemo(() => {
    if (!isReordering || !draftOrderIds) return false;
    const origIds = orderedQuestions.map((q) => q.id);
    return (
      draftOrderIds.length !== origIds.length || draftOrderIds.some((id, i) => id !== origIds[i])
    );
  }, [isReordering, draftOrderIds, orderedQuestions]);

  const filteredQuestions = useMemo(() => {
    if (isReordering) return draftOrderedQuestions;
    if (statusFilter === 'all') return orderedQuestions;
    return orderedQuestions.filter((q) => (activeStatusMap[q.id] ?? q.status) === statusFilter);
  }, [isReordering, draftOrderedQuestions, orderedQuestions, statusFilter, activeStatusMap]);

  const totalPages = isReordering
    ? 1
    : Math.max(1, Math.ceil(filteredQuestions.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageQuestions = useMemo(() => {
    if (isReordering) return filteredQuestions;
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredQuestions.slice(start, start + PAGE_SIZE);
  }, [isReordering, filteredQuestions, safePage]);

  const handleDraftReorder = useCallback(
    (_reorderedItems: TeacherQuestionItem[], orderedIds: string[]) => {
      setDraftOrderIds(orderedIds);
    },
    [],
  );

  const { draggingId, overId, moveItem, getHandleProps } = useSortableList({
    groupId: `questions-${activity.id}`,
    items: pageQuestions,
    getId: (q) => q.id,
    disabled:
      !canEdit || !isReordering || pendingActionKey !== null || editingQuestion !== undefined,
    onCommitOrder: handleDraftReorder,
  });

  function enterReorderMode() {
    setStatusFilter('all');
    setSelectedIds([]);
    setPage(1);
    setDraftOrderIds(orderedQuestions.map((q) => q.id));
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
    setPendingActionKey('q-save-order');
    try {
      setOrderOverride({ baseSignature: baseOrderSignature, ids: targetIds });
      const res = await reorderQuestionsByIdsAction(unitId, activity.id, targetIds);
      if (!res.ok) {
        setOrderOverride(null);
        toast({
          title: 'Gagal menyimpan urutan soal',
          description: res.error ?? APP_COPY.errors.unexpected,
          tone: 'error',
        });
        return;
      }
      toast({ title: 'Urutan soal disimpan', tone: 'success' });
      exitReorderMode();
      router.refresh();
    } finally {
      setPendingActionKey(null);
    }
  }

  async function handleDuplicate(questionId: string) {
    setPendingActionKey(`q-dup:${questionId}`);
    try {
      const res = await duplicateQuestionAction(unitId, questionId);
      if (!res.ok) {
        toast({ title: 'Gagal menduplikasi soal', description: res.error, tone: 'error' });
        return;
      }
      toast({ title: 'Soal diduplikasi sebagai Konsep', tone: 'success' });
      router.refresh();
    } finally {
      setPendingActionKey(null);
    }
  }

  async function handleStatus(questionId: string, nextStatus: ContentStatus) {
    setPendingActionKey(`q-status:${questionId}:${nextStatus}`);
    setOptimisticStatuses((prev) => ({
      baseSignature: baseStatusSignature,
      map: {
        ...(prev?.baseSignature === baseStatusSignature ? prev.map : {}),
        [questionId]: nextStatus,
      },
    }));
    try {
      const res = await transitionQuestionStatusAction(
        unitId,
        questionId,
        nextStatus,
        nextStatus === 'published' ? { confirmVerification: true } : undefined,
      );
      if (!res.ok) {
        setOptimisticStatuses(null);
        toast({
          title: 'Gagal mengubah status soal',
          description: res.error ?? APP_COPY.errors.unexpected,
          tone: 'error',
        });
        return;
      }
      toast({
        title:
          nextStatus === 'published'
            ? 'Soal diaktifkan (Terbit)'
            : 'Soal disembunyikan sebagai Konsep',
        tone: 'success',
      });
      router.refresh();
    } finally {
      setPendingActionKey(null);
    }
  }

  async function handleBulkStatus(nextStatus: ContentStatus) {
    if (selectedIds.length === 0) return;
    setPendingActionKey(`q-bulk:${nextStatus}`);
    const batchMap: Record<string, ContentStatus> = {};
    for (const id of selectedIds) {
      batchMap[id] = nextStatus;
    }
    setOptimisticStatuses((prev) => ({
      baseSignature: baseStatusSignature,
      map: {
        ...(prev?.baseSignature === baseStatusSignature ? prev.map : {}),
        ...batchMap,
      },
    }));
    try {
      const res = await bulkTransitionQuestionsAction(
        unitId,
        activity.id,
        selectedIds,
        nextStatus,
        nextStatus === 'published' ? { confirmVerification: true } : undefined,
      );
      if (!res.ok) {
        setOptimisticStatuses(null);
        toast({ title: 'Gagal memperbarui status', description: res.error, tone: 'error' });
        return;
      }
      if (res.skippedCount > 0) {
        setOptimisticStatuses(null);
      }
      const label = APP_COPY.contentCms.statusLabels[nextStatus];
      toast({
        title: `${res.updatedCount} soal diubah ke ${label}`,
        description: formatBulkTransitionDescription(res.skippedCount, res.errors, 'soal'),
        tone: res.updatedCount > 0 ? 'success' : 'warning',
      });
      setSelectedIds([]);
      router.refresh();
    } finally {
      setPendingActionKey(null);
    }
  }

  function handleConfirmDelete() {
    if (!questionToDelete) return;
    const targetId = questionToDelete.id;
    setQuestionToDelete(null);
    setHiddenIds((prev) => [...prev, targetId]);
    setSelectedIds((prev) => prev.filter((id) => id !== targetId));

    scheduleUndoableAction({
      label: 'Soal dihapus dari bank latihan',
      description: 'Penghapusan akan disimpan dalam 5 detik.',
      onUndo: () => {
        setHiddenIds((prev) => prev.filter((id) => id !== targetId));
      },
      onCommit: async () => {
        const res = await deleteQuestionAction(unitId, targetId);
        if (!res.ok) {
          setHiddenIds((prev) => prev.filter((id) => id !== targetId));
          toast({
            title: 'Gagal menghapus soal',
            description: res.error ?? APP_COPY.errors.unexpected,
            tone: 'error',
          });
          return;
        }
        router.refresh();
      },
    });
  }

  const pageKeys = pageQuestions.map((q) => q.id);
  const allPageSelected = pageKeys.length > 0 && pageKeys.every((id) => selectedIds.includes(id));

  function togglePageSelectAll() {
    if (allPageSelected) {
      const pageSet = new Set(pageKeys);
      setSelectedIds((prev) => prev.filter((id) => !pageSet.has(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageKeys])));
    }
  }

  const autoCount = orderedQuestions.filter((q) => q.type !== 'essay').length;
  const levelLabel = MASTERY_LEVEL_META[activity.level ?? 'FND'].fullLabel;

  return (
    <div className="space-y-4">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.04em] text-[var(--forest)]">
            {levelLabel}
          </p>
          <p className="tabular-nums text-xs text-[var(--ink-muted)]">
            {orderedQuestions.length} soal ({autoCount} otomatis ·{' '}
            {orderedQuestions.length - autoCount} uraian)
            {autoCount < 1
              ? ' — wajib minimal 1 soal otomatis sebelum kuis dapat diperiksa/diterbitkan.'
              : ''}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
            Status soal otomatis mengikuti aktivitas kuis saat diterbitkan; Anda dapat
            menyembunyikan soal tertentu jika diperlukan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <IconButton size="sm" variant="secondary" label="Pratinjau kuis" onClick={onPreviewQuiz}>
            <Eye size={16} strokeWidth={1.8} aria-hidden="true" />
          </IconButton>

          {canEdit &&
            editingQuestion === undefined &&
            !isReordering &&
            orderedQuestions.length > 1 && (
              <IconButton
                size="sm"
                variant="secondary"
                label="Urutkan soal"
                disabled={pendingActionKey !== null}
                onClick={enterReorderMode}
              >
                <ArrowUpDown size={16} strokeWidth={1.85} aria-hidden="true" />
              </IconButton>
            )}

          {canEdit && editingQuestion === undefined && !isReordering && (
            <IconButton
              size="sm"
              variant="primary"
              label="Tambah soal baru"
              onClick={() => setEditingQuestion(null)}
            >
              <Plus size={17} strokeWidth={2} aria-hidden="true" />
            </IconButton>
          )}
        </div>
      </div>

      {editingQuestion !== undefined ? (
        <QuestionEditorPanel
          unitId={unitId}
          activityId={activity.id}
          level={activity.level ?? 'FND'}
          question={editingQuestion}
          canEdit={canEdit}
          onCancel={() => setEditingQuestion(undefined)}
          onSaved={(message) => {
            setEditingQuestion(undefined);
            toast({ title: message, tone: 'success' });
            router.refresh();
          }}
        />
      ) : (
        <>
          {isReordering && (
            <div
              role="region"
              aria-label="Kontrol pengurutan soal"
              className="animate-nala-pop-in flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--forest)] bg-[var(--forest-soft)] px-4 py-3"
            >
              <span className="text-xs font-bold text-[var(--forest)] sm:text-sm">
                Mode Urutkan Soal · Seret pegangan atau tekan ↑ / ↓
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  disabled={pendingActionKey === 'q-save-order'}
                  onClick={handleRequestCancelReorder}
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="xs"
                  loading={pendingActionKey === 'q-save-order'}
                  loadingText="Menyimpan..."
                  disabled={!hasOrderChanges}
                  onClick={handleSaveOrder}
                >
                  Simpan urutan
                </Button>
              </div>
            </div>
          )}

          {/* Filter Status */}
          {!isReordering && orderedQuestions.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <select
                aria-label="Filter status soal"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as 'all' | ContentStatus);
                  setPage(1);
                }}
                className="min-h-[40px] rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-base font-semibold text-[var(--ink)] sm:text-sm"
              >
                <option value="all">Semua status ({orderedQuestions.length})</option>
                <option value="draft">Konsep</option>
                <option value="verified">Sudah diperiksa</option>
                <option value="published">Terbit</option>
              </select>
            </div>
          )}

          {/* Bilah Bulk Action */}
          {canEdit && !isReordering && selectedIds.length > 0 && (
            <div
              role="region"
              aria-label="Aksi massal soal terpilih"
              className="animate-nala-pop-in flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--forest)] bg-[var(--forest-soft)] px-3.5 py-2.5"
            >
              <span className="tabular-nums text-xs font-bold text-[var(--forest)]">
                {selectedIds.length} soal dipilih
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  variant="primary"
                  size="xs"
                  loading={pendingActionKey === 'q-bulk:published'}
                  disabled={pendingActionKey !== null && pendingActionKey !== 'q-bulk:published'}
                  onClick={() => handleBulkStatus('published')}
                >
                  <Globe size={13} strokeWidth={1.8} aria-hidden="true" />
                  <span>Aktifkan (Terbit)</span>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  loading={pendingActionKey === 'q-bulk:draft'}
                  disabled={pendingActionKey !== null && pendingActionKey !== 'q-bulk:draft'}
                  onClick={() => handleBulkStatus('draft')}
                >
                  <EyeOff size={13} strokeWidth={1.8} aria-hidden="true" />
                  <span>Sembunyikan (Konsep)</span>
                </Button>
                <Button
                  type="button"
                  variant="tertiary"
                  size="xs"
                  disabled={pendingActionKey !== null}
                  onClick={() => setSelectedIds([])}
                >
                  Batal pilih
                </Button>
              </div>
            </div>
          )}

          {pageQuestions.length === 0 ? (
            <div className="rounded-[14px] border border-dashed border-[var(--line-strong)] bg-[var(--surface-soft)] p-6 text-center text-sm text-[var(--ink-muted)]">
              {orderedQuestions.length === 0
                ? 'Belum ada soal pada level ini. Tambahkan soal manual di sini atau gunakan fitur Impor Excel & AI Kit di halaman Konten.'
                : 'Tidak ada soal dengan status yang dipilih.'}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3 rounded-[12px] border border-[var(--line)] bg-[var(--surface-soft)] px-4 py-2.5 text-xs font-bold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
                <div className="flex items-center gap-2">
                  {canEdit && !isReordering && (
                    <input
                      type="checkbox"
                      checked={allPageSelected}
                      onChange={togglePageSelectAll}
                      aria-label="Pilih semua soal di halaman ini"
                      title="Pilih semua soal di halaman ini"
                      className="h-4 w-4 cursor-pointer rounded accent-[var(--forest)]"
                    />
                  )}
                  <span>Soal</span>
                </div>
                <span className="hidden sm:inline">Aksi</span>
              </div>
              {pageQuestions.map((q, idx) => {
                const checked = selectedIds.includes(q.id);
                const numberOnList = (safePage - 1) * PAGE_SIZE + idx + 1;
                const qStatus = activeStatusMap[q.id] ?? q.status;
                const rowBusy = pendingActionKey?.includes(q.id) ?? false;

                return (
                  <article
                    key={q.id}
                    data-sortable-group={`questions-${activity.id}`}
                    data-sortable-id={q.id}
                    className={[
                      'space-y-3 rounded-[14px] border p-4 transition-all',
                      checked
                        ? 'border-[var(--forest)] bg-[var(--forest-soft)]/35'
                        : 'border-[var(--line)] bg-[var(--surface-soft)]',
                      draggingId === q.id ? 'opacity-60' : '',
                      overId === q.id && draggingId ? 'ring-2 ring-[var(--forest)]' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {canEdit && isReordering && (
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              {...getHandleProps(q.id, `soal ${numberOnList}`)}
                              className="touch-none inline-flex h-11 w-11 shrink-0 cursor-grab items-center justify-center rounded-[10px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)] hover:bg-[var(--forest-soft)] hover:text-[var(--forest)] active:cursor-grabbing"
                            >
                              <GripVertical size={18} strokeWidth={1.85} aria-hidden="true" />
                            </button>
                            <div className="flex flex-col gap-1">
                              <IconButton
                                size="xs"
                                variant="secondary"
                                label={`Naikkan soal ${numberOnList}`}
                                disabled={idx === 0 || pendingActionKey !== null}
                                onClick={() => moveItem(q.id, 'up')}
                                className="h-7 min-h-[28px] w-7 min-w-[28px] rounded-[7px]"
                              >
                                <ArrowUp size={13} strokeWidth={2} aria-hidden="true" />
                              </IconButton>
                              <IconButton
                                size="xs"
                                variant="secondary"
                                label={`Turunkan soal ${numberOnList}`}
                                disabled={
                                  idx === pageQuestions.length - 1 || pendingActionKey !== null
                                }
                                onClick={() => moveItem(q.id, 'down')}
                                className="h-7 min-h-[28px] w-7 min-w-[28px] rounded-[7px]"
                              >
                                <ArrowDown size={13} strokeWidth={2} aria-hidden="true" />
                              </IconButton>
                            </div>
                          </div>
                        )}

                        {canEdit && !isReordering && (
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedIds((prev) =>
                                prev.includes(q.id)
                                  ? prev.filter((id) => id !== q.id)
                                  : [...prev, q.id],
                              )
                            }
                            aria-label={`Pilih soal ${numberOnList}`}
                            className="h-4 w-4 cursor-pointer rounded accent-[var(--forest)]"
                          />
                        )}

                        <span className="tabular-nums rounded-full border border-[var(--line)] bg-[var(--surface)] px-2.5 py-0.5 text-xs font-bold text-[var(--forest)]">
                          #{numberOnList} · {TYPE_LABEL[q.type]}
                        </span>
                        <ContentStatusChip status={qStatus} />
                        {q.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-[11px] text-[var(--ink-muted)]"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>

                      {!isReordering && (
                        <div
                          className={
                            canEdit
                              ? 'inline-grid shrink-0 grid-cols-4 items-center gap-1.5'
                              : 'inline-flex shrink-0 items-center'
                          }
                        >
                          <IconButton
                            size="xs"
                            variant="secondary"
                            label={
                              canEdit
                                ? `Sunting soal ${numberOnList}`
                                : `Detail soal ${numberOnList}`
                            }
                            onClick={() => setEditingQuestion(q)}
                          >
                            {canEdit ? (
                              <Pencil size={14} strokeWidth={1.8} aria-hidden="true" />
                            ) : (
                              <Eye size={14} strokeWidth={1.8} aria-hidden="true" />
                            )}
                          </IconButton>

                          {canEdit && (
                            <>
                              {qStatus === 'published' ? (
                                <IconButton
                                  size="xs"
                                  variant="secondary"
                                  label={`Sembunyikan soal ${numberOnList} ke Konsep`}
                                  loading={pendingActionKey === `q-status:${q.id}:draft`}
                                  disabled={
                                    rowBusy && pendingActionKey !== `q-status:${q.id}:draft`
                                  }
                                  onClick={() => handleStatus(q.id, 'draft')}
                                >
                                  <EyeOff size={14} strokeWidth={1.85} aria-hidden="true" />
                                </IconButton>
                              ) : (
                                <IconButton
                                  size="xs"
                                  variant="primary"
                                  label={`Aktifkan (terbitkan) soal ${numberOnList}`}
                                  loading={pendingActionKey === `q-status:${q.id}:published`}
                                  disabled={
                                    rowBusy && pendingActionKey !== `q-status:${q.id}:published`
                                  }
                                  onClick={() => handleStatus(q.id, 'published')}
                                >
                                  <Globe size={14} strokeWidth={1.85} aria-hidden="true" />
                                </IconButton>
                              )}

                              <IconButton
                                size="xs"
                                variant="secondary"
                                label={`Duplikasi soal ${numberOnList}`}
                                loading={pendingActionKey === `q-dup:${q.id}`}
                                disabled={rowBusy && pendingActionKey !== `q-dup:${q.id}`}
                                onClick={() => handleDuplicate(q.id)}
                              >
                                <Copy size={14} strokeWidth={1.8} aria-hidden="true" />
                              </IconButton>
                              <IconButton
                                size="xs"
                                variant="danger"
                                label={`Hapus soal ${numberOnList}`}
                                disabled={rowBusy}
                                onClick={() => setQuestionToDelete(q)}
                              >
                                <Trash2 size={14} strokeWidth={1.8} aria-hidden="true" />
                              </IconButton>
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3.5">
                      <ContentRenderer document={q.stemJson} />
                    </div>
                  </article>
                );
              })}

              {totalPages > 1 && (
                <div className="flex items-center justify-between pt-1 text-xs font-medium text-[var(--ink-muted)]">
                  <span className="tabular-nums">
                    Hal {safePage} / {totalPages} ({filteredQuestions.length} soal)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <IconButton
                      size="xs"
                      variant="secondary"
                      label="Halaman soal sebelumnya"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft size={15} aria-hidden="true" />
                    </IconButton>
                    <IconButton
                      size="xs"
                      variant="secondary"
                      label="Halaman soal berikutnya"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      <ChevronRight size={15} aria-hidden="true" />
                    </IconButton>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(questionToDelete)}
        title="Hapus soal ini?"
        description="Soal beserta opsi dan pembahasannya akan dihapus dari bank latihan."
        confirmLabel="Hapus soal"
        destructive={true}
        onConfirm={handleConfirmDelete}
        onCancel={() => setQuestionToDelete(null)}
      />

      <ConfirmDialog
        open={confirmCancelReorder}
        title="Batalkan perubahan urutan?"
        description="Perubahan urutan soal belum disimpan dan akan dikembalikan ke posisi semula."
        confirmLabel="Batalkan perubahan"
        cancelLabel="Lanjut mengurutkan"
        destructive={true}
        onConfirm={exitReorderMode}
        onCancel={() => setConfirmCancelReorder(false)}
      />
    </div>
  );
}
