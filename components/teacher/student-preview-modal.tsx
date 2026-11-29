'use client';

import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { ActivityContentView } from '@/components/content/activity-content-view';
import { ContentRenderer, InlineNodesRenderer } from '@/components/content/content-renderer';
import { Button } from '@/components/ui/button';
import { MASTERY_LEVEL_META } from '@/lib/mastery/rules';
import type { TeacherActivityItem } from '@/lib/server/content-service';
import type { TeacherQuestionItem } from '@/lib/server/question-service';

export interface StudentPreviewModalProps {
  open: boolean;
  unitCode: string;
  unitTitle: string;
  activity: TeacherActivityItem | null;
  questions?: TeacherQuestionItem[];
  onClose: () => void;
}

/**
 * Pratinjau "tampilan siswa" sebelum terbit (FR-CMS-3),
 * menggunakan komponen ActivityContentView & ContentRenderer yang sama dengan halaman siswa.
 */
export function StudentPreviewModal({
  open,
  unitCode,
  unitTitle,
  activity,
  questions = [],
  onClose,
}: StudentPreviewModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="student-preview-heading"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-[760px] overflow-y-auto rounded-[24px] border border-[var(--line)] bg-[var(--paper)] p-5 text-[var(--ink)] shadow-[0_8px_24px_rgba(0,0,0,0.22)] backdrop:bg-black/55 sm:p-8"
    >
      <div className="flex items-start justify-between gap-3 border-b border-[var(--line)] pb-4">
        <div className="space-y-0.5">
          <p className="text-xs font-semibold text-[var(--forest)]">
            Pratinjau tampilan siswa · {unitCode}
          </p>
          <h2
            id="student-preview-heading"
            className="font-display text-xl font-bold text-[var(--ink)]"
          >
            {unitTitle}
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup pratinjau"
          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[12px] text-[var(--ink-muted)] hover:bg-[var(--surface)] hover:text-[var(--ink)]"
        >
          <X size={20} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      <div className="py-6">
        {activity ? (
          activity.kind === 'QUIZ' ? (
            <div className="space-y-4">
              <div className="space-y-1 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4">
                <p className="text-xs font-semibold text-[var(--forest)]">
                  {activity.level ? MASTERY_LEVEL_META[activity.level].fullLabel : 'Latihan'} ·{' '}
                  {questions.length} soal tersimpan
                </p>
                <h3 className="font-display text-xl font-bold text-[var(--ink)]">
                  {activity.title}
                </h3>
                <p className="text-xs text-[var(--ink-muted)]">
                  Tampilan soal berikut menyerupai layar sesi siswa tanpa menampilkan kunci jawaban.
                </p>
              </div>

              {questions.length === 0 ? (
                <p className="rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-4 text-sm text-[var(--ink-muted)]">
                  Belum ada soal pada kuis level ini.
                </p>
              ) : (
                questions.map((q, qIdx) => (
                  <article
                    key={q.id}
                    className="space-y-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5"
                  >
                    <p className="tabular-nums text-xs font-semibold text-[var(--forest)]">
                      Soal {qIdx + 1} dari {questions.length}
                    </p>
                    <ContentRenderer document={q.stemJson} />

                    {(q.type === 'mcq' || q.type === 'mcq_complex') && (
                      <div className="space-y-2 pt-1">
                        {q.type === 'mcq_complex' && (
                          <p className="text-xs font-semibold text-[var(--ink-muted)]">
                            Pilih semua yang benar
                          </p>
                        )}
                        {q.options.map((opt, oIdx) => (
                          <div
                            key={opt.id}
                            className="flex min-h-[52px] items-center gap-3 rounded-[12px] border border-[var(--line-strong)] bg-[var(--paper)] px-4 py-2.5 text-sm text-[var(--ink)]"
                          >
                            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--line-strong)] bg-[var(--surface)] text-xs font-bold">
                              {String.fromCharCode(65 + oIdx)}
                            </span>
                            <div className="min-w-0 flex-1">
                              <InlineNodesRenderer
                                nodes={opt.content}
                                keyPrefix={`prev-${q.id}-${oIdx}`}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {q.type === 'short_answer' && q.answerSpec && (
                      <div className="space-y-2 pt-1">
                        {q.answerSpec.fields.map((f, fIdx) => (
                          <div
                            key={`prev-f-${fIdx}`}
                            className="flex items-center gap-3 rounded-[12px] border border-[var(--line-strong)] bg-[var(--paper)] px-4 py-3 text-sm"
                          >
                            <span className="font-semibold text-[var(--ink)]">{f.label} =</span>
                            <span className="text-[var(--ink-muted)]">Kotak jawaban siswa</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {q.type === 'essay' && (
                      <div className="rounded-[12px] border border-[var(--line-strong)] bg-[var(--paper)] p-4 text-sm text-[var(--ink-muted)]">
                        Kolom uraian teks bebas (Guru akan membaca jawaban ini).
                      </div>
                    )}
                  </article>
                ))
              )}
            </div>
          ) : (
            <ActivityContentView
              kind={activity.kind}
              title={activity.title}
              estMinutes={activity.estMinutes}
              contentJson={activity.contentJson}
              videoUrl={activity.videoUrl}
            />
          )
        ) : (
          <p className="text-sm text-[var(--ink-muted)]">
            Pilih aktivitas untuk melihat pratinjau.
          </p>
        )}
      </div>

      <div className="flex justify-end border-t border-[var(--line)] pt-4">
        <Button type="button" variant="secondary" onClick={onClose}>
          Tutup pratinjau
        </Button>
      </div>
    </dialog>
  );
}
