'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useState, useTransition } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  Globe,
  GripVertical,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { ContentRenderer } from '@/components/content/content-renderer';
import { QuestionEditorPanel } from '@/components/teacher/question-editor-panel';
import { useSortableList } from '@/components/teacher/use-sortable-list';
import { Button } from '@/components/ui/button';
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
import type { ContentStatus, QuestionType } from '@/lib/content/status';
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
  const [isPending, startTransition] = useTransition();

  const baseOrderSignature = useMemo(
    () => questions.map((q) => `${q.id}:${q.sortOrder}`).join('|'),
    [questions],
  );
  const [orderOverride, setOrderOverride] = useState<{
    baseSignature: string;
    ids: string[];
  } | null>(null);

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

  const filteredQuestions = useMemo(() => {
    if (statusFilter === 'all') return orderedQuestions;
    return orderedQuestions.filter((q) => q.status === statusFilter);
  }, [orderedQuestions, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageQuestions = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredQuestions.slice(start, start + PAGE_SIZE);
  }, [filteredQuestions, safePage]);

  const handleCommitReorder = useCallback(
    async (_reorderedItems: TeacherQuestionItem[], orderedIds: string[]) => {
      const orderedSet = new Set(orderedIds);
      let cursor = 0;
      const nextFullIds = orderedQuestions.map((q) => {
        if (orderedSet.has(q.id)) {
          const id = orderedIds[cursor]!;
          cursor += 1;
          return id;
        }
        return q.id;
      });

      setOrderOverride({ baseSignature: baseOrderSignature, ids: nextFullIds });
      const res = await reorderQuestionsByIdsAction(unitId, activity.id, orderedIds);
      if (!res.ok) {
        setOrderOverride(null);
        toast({
          title: 'Gagal menyimpan urutan soal',
          description: res.error ?? APP_COPY.errors.unexpected,
          tone: 'error',
        });
        return;
      }
      toast({ title: 'Urutan soal diperbarui', tone: 'success' });
      router.refresh();
    },
    [orderedQuestions, baseOrderSignature, unitId, activity.id, router, toast],
  );

  const { draggingId, overId, getHandleProps } = useSortableList({
    groupId: `questions-${activity.id}`,
    items: pageQuestions,
    getId: (q) => q.id,
    disabled: !canEdit || isPending || editingQuestion !== undefined,
    onCommitOrder: handleCommitReorder,
  });

  function handleDuplicate(questionId: string) {
    startTransition(async () => {
      const res = await duplicateQuestionAction(unitId, questionId);
      if (!res.ok) {
        toast({ title: 'Gagal menduplikasi soal', description: res.error, tone: 'error' });
        return;
      }
      toast({ title: 'Soal diduplikasi sebagai Konsep', tone: 'success' });
      router.refresh();
    });
  }

  function handleStatus(questionId: string, nextStatus: ContentStatus) {
    startTransition(async () => {
      const res = await transitionQuestionStatusAction(unitId, questionId, nextStatus);
      if (!res.ok) {
        toast({
          title: 'Gagal mengubah status soal',
          description: res.error ?? APP_COPY.errors.unexpected,
          tone: 'error',
        });
        return;
      }
      const label = APP_COPY.contentCms.statusLabels[nextStatus];
      toast({ title: `Status soal diubah menjadi ${label}`, tone: 'success' });
      router.refresh();
    });
  }

  function handleBulkStatus(nextStatus: ContentStatus) {
    if (selectedIds.length === 0) return;
    startTransition(async () => {
      const res = await bulkTransitionQuestionsAction(unitId, activity.id, selectedIds, nextStatus);
      if (!res.ok) {
        toast({ title: 'Gagal memperbarui status', description: res.error, tone: 'error' });
        return;
      }
      const label = APP_COPY.contentCms.statusLabels[nextStatus];
      toast({
        title: `${res.updatedCount} soal diubah ke ${label}`,
        description: res.skippedCount > 0 ? `${res.skippedCount} soal dilewati.` : undefined,
        tone: res.updatedCount > 0 ? 'success' : 'warning',
      });
      setSelectedIds([]);
      router.refresh();
    });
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
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="secondary" onClick={onPreviewQuiz}>
            <Eye size={16} strokeWidth={1.8} aria-hidden="true" />
            <span>Pratinjau kuis</span>
          </Button>

          {canEdit && editingQuestion === undefined && (
            <Button type="button" variant="primary" onClick={() => setEditingQuestion(null)}>
              <Plus size={16} strokeWidth={1.9} aria-hidden="true" />
              <span>Tambah soal</span>
            </Button>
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
          {/* Filter Status & Pilih Semua */}
          {orderedQuestions.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {canEdit && (
                  <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-[10px] border border-[var(--line)] bg-[var(--surface-soft)] px-3 text-xs font-semibold text-[var(--ink)]">
                    <input
                      type="checkbox"
                      checked={allPageSelected}
                      onChange={togglePageSelectAll}
                      className="h-4 w-4 rounded accent-[var(--forest)]"
                    />
                    <span>Pilih halaman ini</span>
                  </label>
                )}

                <select
                  aria-label="Filter status soal"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value as 'all' | ContentStatus);
                    setPage(1);
                  }}
                  className="min-h-[38px] rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)]"
                >
                  <option value="all">Semua status ({orderedQuestions.length})</option>
                  <option value="draft">Konsep</option>
                  <option value="verified">Sudah diperiksa</option>
                  <option value="published">Terbit</option>
                </select>
              </div>
            </div>
          )}

          {/* Bilah Bulk Action */}
          {canEdit && selectedIds.length > 0 && (
            <div
              role="region"
              aria-label="Aksi massal soal terpilih"
              className="animate-nala-pop-in flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--forest)] bg-[var(--forest-soft)] px-3.5 py-2.5"
            >
              <span className="tabular-nums text-xs font-bold text-[var(--forest)]">
                {selectedIds.length} soal dipilih
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleBulkStatus('verified')}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-[9px] border border-[var(--forest)] bg-[var(--surface)] px-2.5 text-xs font-bold text-[var(--forest)]"
                >
                  <CheckCircle2 size={13} strokeWidth={1.8} aria-hidden="true" />
                  <span>Periksa</span>
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleBulkStatus('published')}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-[9px] bg-[var(--forest)] px-2.5 text-xs font-bold text-[var(--on-forest)]"
                >
                  <Globe size={13} strokeWidth={1.8} aria-hidden="true" />
                  <span>Terbitkan</span>
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleBulkStatus('draft')}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-[9px] border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--ink)]"
                >
                  <RotateCcw size={13} strokeWidth={1.8} aria-hidden="true" />
                  <span>Ke Konsep</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="inline-flex min-h-[34px] items-center rounded-[9px] px-2 text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)]"
                >
                  Batal
                </button>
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
              {pageQuestions.map((q, idx) => {
                const checked = selectedIds.includes(q.id);
                const numberOnList = (safePage - 1) * PAGE_SIZE + idx + 1;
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
                        {canEdit && (
                          <>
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
                              className="h-4 w-4 rounded accent-[var(--forest)]"
                            />
                            <button
                              {...getHandleProps(q.id, `soal ${numberOnList}`)}
                              className="touch-none inline-flex h-8 w-8 cursor-grab items-center justify-center rounded-[8px] text-[var(--ink-muted)] hover:bg-[var(--surface)] hover:text-[var(--ink)] active:cursor-grabbing"
                            >
                              <GripVertical size={15} strokeWidth={1.8} aria-hidden="true" />
                            </button>
                          </>
                        )}
                        <span className="tabular-nums rounded-full border border-[var(--line)] bg-[var(--surface)] px-2.5 py-0.5 text-xs font-bold text-[var(--forest)]">
                          #{numberOnList} · {TYPE_LABEL[q.type]}
                        </span>
                        <ContentStatusChip status={q.status} />
                        {q.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-[11px] text-[var(--ink-muted)]"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingQuestion(q)}
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
                        >
                          <Pencil size={13} strokeWidth={1.8} aria-hidden="true" />
                          <span>{canEdit ? 'Sunting' : 'Detail'}</span>
                        </button>

                        {canEdit && (
                          <>
                            {q.status === 'draft' && (
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() => handleStatus(q.id, 'verified')}
                                className="inline-flex min-h-[38px] items-center gap-1 rounded-[10px] border border-[var(--forest)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--forest)]"
                              >
                                <CheckCircle2 size={13} strokeWidth={1.8} aria-hidden="true" />
                                <span>Periksa</span>
                              </button>
                            )}
                            {q.status === 'verified' && (
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() => handleStatus(q.id, 'published')}
                                className="inline-flex min-h-[38px] items-center gap-1 rounded-[10px] bg-[var(--forest)] px-2.5 text-xs font-semibold text-[var(--on-forest)]"
                              >
                                <Globe size={13} strokeWidth={1.8} aria-hidden="true" />
                                <span>Terbitkan</span>
                              </button>
                            )}
                            {q.status !== 'draft' && (
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() => handleStatus(q.id, 'draft')}
                                aria-label={`Kembalikan soal ${numberOnList} ke Konsep`}
                                className="inline-flex min-h-[38px] items-center gap-1 rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--ink-muted)]"
                              >
                                <RotateCcw size={13} strokeWidth={1.8} aria-hidden="true" />
                                <span>Ke Konsep</span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleDuplicate(q.id)}
                              aria-label={`Duplikasi soal ${numberOnList}`}
                              className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-[10px] border border-[var(--line)] bg-[var(--surface)]"
                            >
                              <Copy size={14} strokeWidth={1.8} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => setQuestionToDelete(q)}
                              aria-label={`Hapus soal ${numberOnList}`}
                              className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-[10px] border border-[var(--bad)]/40 bg-[var(--bad-soft)] text-[var(--bad)]"
                            >
                              <Trash2 size={14} strokeWidth={1.8} aria-hidden="true" />
                            </button>
                          </>
                        )}
                      </div>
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
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      aria-label="Halaman soal sebelumnya"
                      className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-[9px] border border-[var(--line)] bg-[var(--surface)] disabled:opacity-40"
                    >
                      <ChevronLeft size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      aria-label="Halaman soal berikutnya"
                      className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-[9px] border border-[var(--line)] bg-[var(--surface)] disabled:opacity-40"
                    >
                      <ChevronRight size={15} aria-hidden="true" />
                    </button>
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
        loading={isPending}
        onConfirm={handleConfirmDelete}
        onCancel={() => setQuestionToDelete(null)}
      />
    </div>
  );
}
