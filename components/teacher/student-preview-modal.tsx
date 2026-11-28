'use client';

import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { ActivityContentView } from '@/components/content/activity-content-view';
import { Button } from '@/components/ui/button';
import type { TeacherActivityItem } from '@/lib/server/content-service';

export interface StudentPreviewModalProps {
  open: boolean;
  unitCode: string;
  unitTitle: string;
  activity: TeacherActivityItem | null;
  onClose: () => void;
}

/**
 * Pratinjau "tampilan siswa" sebelum terbit (FR-CMS-3),
 * menggunakan komponen ActivityContentView yang sama dengan halaman pembacaan siswa/publik.
 */
export function StudentPreviewModal({
  open,
  unitCode,
  unitTitle,
  activity,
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
            <div className="space-y-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5">
              <p className="text-xs font-semibold text-[var(--forest)]">Level {activity.level}</p>
              <h3 className="font-display text-xl font-bold text-[var(--ink)]">{activity.title}</h3>
              <p className="text-sm text-[var(--ink-muted)]">
                Sesi latihan ini memiliki {activity.totalQuestions} soal (
                {activity.automaticQuestions} soal otomatis, {activity.essayQuestions} uraian).
                Tampilan pengerjaan soal interaktif hadir di Milestone M4.
              </p>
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
