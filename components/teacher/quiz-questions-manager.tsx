'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  Eye,
  Globe,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { ContentRenderer } from '@/components/content/content-renderer';
import { QuestionEditorPanel } from '@/components/teacher/question-editor-panel';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ContentStatusChip } from '@/components/ui/content-status-chip';
import { StatusBanner } from '@/components/ui/status-banner';
import {
  deleteQuestionAction,
  duplicateQuestionAction,
  reorderQuestionAction,
  transitionQuestionStatusAction,
} from '@/lib/actions/questions';
import type { ContentStatus, QuestionType } from '@/lib/content/status';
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

export function QuizQuestionsManager({
  unitId,
  activity,
  questions,
  canEdit,
  onPreviewQuiz,
}: QuizQuestionsManagerProps) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [editingQuestion, setEditingQuestion] = useState<TeacherQuestionItem | null | undefined>(
    undefined,
  );
  const [questionToDelete, setQuestionToDelete] = useState<TeacherQuestionItem | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleReorder(questionId: string, direction: 'up' | 'down') {
    setFeedback(null);
    startTransition(async () => {
      const res = await reorderQuestionAction(unitId, questionId, direction);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error ?? 'Gagal mengubah urutan soal.' });
      } else {
        router.refresh();
      }
    });
  }

  function handleDuplicate(questionId: string) {
    setFeedback(null);
    startTransition(async () => {
      const res = await duplicateQuestionAction(unitId, questionId);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setFeedback({ ok: true, text: 'Soal diduplikasi sebagai Konsep.' });
      router.refresh();
    });
  }

  function handleStatus(questionId: string, nextStatus: ContentStatus) {
    setFeedback(null);
    startTransition(async () => {
      const res = await transitionQuestionStatusAction(unitId, questionId, nextStatus);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error ?? 'Gagal mengubah status soal.' });
        return;
      }
      setFeedback({
        ok: true,
        text:
          nextStatus === 'published'
            ? 'Soal diterbitkan.'
            : nextStatus === 'verified'
              ? 'Soal ditandai Sudah diperiksa.'
              : 'Soal dikembalikan ke Konsep.',
      });
      router.refresh();
    });
  }

  function handleConfirmDelete() {
    if (!questionToDelete) return;
    const targetId = questionToDelete.id;
    setFeedback(null);
    startTransition(async () => {
      const res = await deleteQuestionAction(unitId, targetId);
      setQuestionToDelete(null);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error ?? 'Gagal menghapus soal.' });
        return;
      }
      setFeedback({ ok: true, text: 'Soal dihapus dari bank latihan.' });
      router.refresh();
    });
  }

  const autoCount = questions.filter((q) => q.type !== 'essay').length;

  return (
    <section
      aria-labelledby="quiz-bank-heading"
      className="space-y-4 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-3">
        <div>
          <h2 id="quiz-bank-heading" className="font-display text-xl font-bold text-[var(--ink)]">
            Bank soal · {activity.title}
          </h2>
          <p className="text-xs text-[var(--ink-muted)]">
            {questions.length} soal ({autoCount} otomatis · {questions.length - autoCount} uraian)
            {autoCount < 1
              ? ' — wajib minimal 1 soal otomatis sebelum kuis dapat diperiksa/diterbitkan.'
              : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="secondary" onClick={onPreviewQuiz}>
            <Eye size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Pratinjau kuis</span>
          </Button>

          {canEdit && editingQuestion === undefined && (
            <Button type="button" variant="primary" onClick={() => setEditingQuestion(null)}>
              <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Tambah soal</span>
            </Button>
          )}
        </div>
      </div>

      {feedback && <StatusBanner tone={feedback.ok ? 'ok' : 'bad'}>{feedback.text}</StatusBanner>}

      {editingQuestion !== undefined && (
        <QuestionEditorPanel
          unitId={unitId}
          activityId={activity.id}
          level={activity.level ?? 'FND'}
          question={editingQuestion}
          canEdit={canEdit}
          onCancel={() => setEditingQuestion(undefined)}
          onSaved={(message) => {
            setEditingQuestion(undefined);
            setFeedback({ ok: true, text: message });
            router.refresh();
          }}
        />
      )}

      {questions.length === 0 ? (
        <div className="rounded-[12px] border border-dashed border-[var(--line-strong)] bg-[var(--paper)] p-6 text-center text-sm text-[var(--ink-muted)]">
          Belum ada soal pada level ini. Tambahkan soal manual di sini atau gunakan fitur Impor
          Nala-MD/CSV/XLSX.
        </div>
      ) : (
        <div className="space-y-3">
          {questions.map((q, idx) => (
            <article
              key={q.id}
              className="space-y-3 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="tabular-nums rounded-full border border-[var(--line)] bg-[var(--surface)] px-2.5 py-0.5 text-xs font-bold text-[var(--forest)]">
                    #{idx + 1} · {TYPE_LABEL[q.type]}
                  </span>
                  <ContentStatusChip status={q.status} />
                  {q.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 text-xs text-[var(--ink-muted)]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditingQuestion(q)}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
                  >
                    <Pencil size={14} strokeWidth={1.75} aria-hidden="true" />
                    <span>{canEdit ? 'Sunting' : 'Detail'}</span>
                  </button>

                  {canEdit && (
                    <>
                      {q.status === 'draft' && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleStatus(q.id, 'verified')}
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-[10px] border border-[var(--forest)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--forest)]"
                        >
                          <CheckCircle2 size={14} strokeWidth={1.75} aria-hidden="true" />
                          <span>Periksa</span>
                        </button>
                      )}
                      {q.status === 'verified' && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleStatus(q.id, 'published')}
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-[10px] border border-[var(--forest)] bg-[var(--forest)] px-3 text-xs font-semibold text-[var(--on-forest)]"
                        >
                          <Globe size={14} strokeWidth={1.75} aria-hidden="true" />
                          <span>Terbitkan</span>
                        </button>
                      )}
                      {q.status !== 'draft' && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleStatus(q.id, 'draft')}
                          aria-label={`Kembalikan soal ${idx + 1} ke Konsep`}
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--ink-muted)]"
                        >
                          <RotateCcw size={14} strokeWidth={1.75} aria-hidden="true" />
                          <span>Ke Konsep</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isPending || idx === 0}
                        onClick={() => handleReorder(q.id, 'up')}
                        aria-label={`Naikkan soal ${idx + 1}`}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--line)] bg-[var(--surface)] disabled:opacity-40"
                      >
                        <ArrowUp size={15} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={isPending || idx === questions.length - 1}
                        onClick={() => handleReorder(q.id, 'down')}
                        aria-label={`Turunkan soal ${idx + 1}`}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--line)] bg-[var(--surface)] disabled:opacity-40"
                      >
                        <ArrowDown size={15} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleDuplicate(q.id)}
                        aria-label={`Duplikasi soal ${idx + 1}`}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--line)] bg-[var(--surface)]"
                      >
                        <Copy size={15} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => setQuestionToDelete(q)}
                        aria-label={`Hapus soal ${idx + 1}`}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)]"
                      >
                        <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3.5">
                <ContentRenderer document={q.stemJson} />
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(questionToDelete)}
        title="Hapus soal ini?"
        description="Soal beserta opsi dan pembahasannya akan dihapus permanen dari bank latihan."
        confirmLabel="Hapus soal"
        destructive={true}
        loading={isPending}
        onConfirm={handleConfirmDelete}
        onCancel={() => setQuestionToDelete(null)}
      />
    </section>
  );
}
