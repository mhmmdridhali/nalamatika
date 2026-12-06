'use client';

import { ActivityContentView } from '@/components/content/activity-content-view';
import { ContentRenderer, InlineNodesRenderer } from '@/components/content/content-renderer';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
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
 * menggunakan komponen Modal standar (header/footer sticky + scroll lock)
 * dan renderer yang sama dengan halaman siswa.
 */
export function StudentPreviewModal({
  open,
  unitCode,
  unitTitle,
  activity,
  questions = [],
  onClose,
}: StudentPreviewModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={unitTitle}
      description={`Pratinjau tampilan siswa · ${unitCode}`}
      footer={
        <div className="flex justify-end">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            Tutup pratinjau
          </Button>
        </div>
      }
    >
      {activity ? (
        activity.kind === 'QUIZ' ? (
          <div className="space-y-4">
            <div className="space-y-1 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4">
              <p className="text-xs font-semibold text-[var(--forest)]">
                {activity.level ? MASTERY_LEVEL_META[activity.level].fullLabel : 'Latihan'} ·{' '}
                {questions.length} soal tersimpan
              </p>
              <h3 className="font-display text-xl font-bold text-[var(--ink)]">{activity.title}</h3>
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
                          Pilih semua jawaban yang benar
                        </p>
                      )}
                      {q.options.map((opt, oIdx) => (
                        <div
                          key={opt.id}
                          className="flex min-h-[52px] items-center gap-3 rounded-[12px] border border-[var(--line-strong)] bg-[var(--paper)] px-4 py-2.5 text-sm text-[var(--ink)]"
                        >
                          <span
                            className={[
                              'inline-flex h-7 w-7 shrink-0 items-center justify-center border border-[var(--line-strong)] bg-[var(--surface)] text-xs font-bold',
                              q.type === 'mcq_complex' ? 'rounded-[6px]' : 'rounded-full',
                            ].join(' ')}
                          >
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
        <p className="text-sm text-[var(--ink-muted)]">Pilih aktivitas untuk melihat pratinjau.</p>
      )}
    </Modal>
  );
}
