'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileDown,
  Lock,
  LockOpen,
  Plus,
  Send,
  ShieldAlert,
  Star,
  Trash2,
} from 'lucide-react';
import { ReportPdfDialog } from '@/components/teacher/report-pdf-dialog';
import { Button } from '@/components/ui/button';
import { MasteryIndicatorsRow } from '@/components/ui/mastery-indicators';
import { StatusBanner } from '@/components/ui/status-banner';
import { useToast } from '@/components/ui/toast-provider';
import {
  createRecommendationAction,
  deleteTeacherNoteAction,
  reviewStudentEssayAction,
  revokeStudentLevelUnlockAction,
  saveTeacherNoteAction,
  unlockStudentLevelAction,
  updateRecommendationAction,
} from '@/lib/actions/teacher';
import { APP_COPY } from '@/lib/config/copy';
import {
  MASTERY_LEVEL_META,
  MASTERY_LEVEL_ORDER,
  type MasteryLevelCode,
} from '@/lib/mastery/rules';
import { addCalendarDays, formatDateTimeInTimeZone, getLocalDateKey } from '@/lib/mastery/streak';
import type {
  TeacherEssayReviewItem,
  TeacherStudentDetailData,
} from '@/lib/server/teacher-service';

export type DetailTabKey = 'ringkasan' | 'unit' | 'uraian' | 'catatan';

interface StudentDetailViewProps {
  detail: TeacherStudentDetailData;
  initialTab: DetailTabKey;
  inDrawer?: boolean;
  onDataChanged?: () => void;
}

function EssayReviewCard({
  studentId,
  essay,
  timezone,
  onSuccess,
}: {
  studentId: string;
  essay: TeacherEssayReviewItem;
  timezone: string;
  onSuccess: (msg: string) => void;
}) {
  const router = useRouter();
  const [selectedScore, setSelectedScore] = useState<1 | 2 | 3>(
    essay.reviewScore === 1 || essay.reviewScore === 2 || essay.reviewScore === 3
      ? essay.reviewScore
      : 2,
  );
  const [comment, setComment] = useState(essay.reviewComment ?? '');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await reviewStudentEssayAction({
        studentId,
        answerId: essay.answerId,
        reviewScore: selectedScore,
        reviewComment: comment,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onSuccess(result.message);
      router.refresh();
    });
  }

  return (
    <article className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-[var(--surface-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ink)]">
              {essay.unitCode} · {MASTERY_LEVEL_META[essay.level].fullLabel}
            </span>
            {essay.reviewStatus === 'pending' ? (
              <span className="rounded-full bg-[var(--berry-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--berry)]">
                Menunggu penilaian
              </span>
            ) : (
              <span className="rounded-full bg-[var(--ok-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--ok)]">
                Sudah dinilai ({APP_COPY.progress.rubricLabels[essay.reviewScore ?? 2]})
              </span>
            )}
          </div>
          <h3 className="font-display text-base font-bold text-[var(--ink)]">{essay.unitTitle}</h3>
        </div>
        <span className="text-[11px] text-[var(--ink-muted)]">
          Dikirim {formatDateTimeInTimeZone(essay.submittedAt, timezone)}
        </span>
      </div>

      <div className="mt-3 space-y-2.5">
        <div className="rounded-[12px] border border-[var(--line)] bg-[var(--surface-soft)] p-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
            Pertanyaan
          </p>
          <p className="mt-1 text-xs leading-[1.5] text-[var(--ink)] sm:text-sm">
            {essay.promptText}
          </p>
        </div>

        <div className="rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] p-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
            Jawaban siswa
          </p>
          <p className="mt-1 whitespace-pre-wrap text-xs leading-[1.55] text-[var(--ink)] sm:text-sm">
            {essay.answerText || '(Jawaban kosong)'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-3.5 space-y-3">
        <fieldset className="space-y-1.5">
          <legend className="text-xs font-semibold text-[var(--ink)]">
            Pilih skor rubrik (1–3)
          </legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {essay.rubricLevels.map((levelItem) => {
              const active = selectedScore === levelItem.score;
              return (
                <button
                  key={levelItem.score}
                  type="button"
                  onClick={() => setSelectedScore(levelItem.score)}
                  aria-pressed={active}
                  className={[
                    'min-h-[42px] rounded-[10px] border p-2.5 text-left transition-colors',
                    active
                      ? 'border-[var(--forest)] bg-[var(--forest-soft)] text-[var(--ink)]'
                      : 'border-[var(--line-strong)] bg-[var(--surface-soft)] text-[var(--ink)] hover:bg-[var(--surface)]',
                  ].join(' ')}
                >
                  <p className="text-xs font-bold sm:text-sm">
                    {APP_COPY.progress.rubricLabels[levelItem.score] ?? `Skor ${levelItem.score}`}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-[1.35] text-[var(--ink-muted)]">
                    {levelItem.criteria}
                  </p>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="space-y-1">
          <label
            htmlFor={`essay-comment-${essay.answerId}`}
            className="block text-xs font-semibold text-[var(--ink)]"
          >
            Komentar pembinaan untuk siswa
          </label>
          <textarea
            id={`essay-comment-${essay.answerId}`}
            rows={2}
            maxLength={1000}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder="Berikan umpan balik yang membangun..."
            className="min-h-[68px] w-full rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] sm:text-sm"
          />
        </div>

        {error && <StatusBanner tone="bad">{error}</StatusBanner>}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            type="submit"
            variant="primary"
            size="sm"
            className="!min-h-[36px] !px-3.5 !text-xs sm:!text-sm"
            loading={isPending}
          >
            <Send size={14} strokeWidth={1.85} aria-hidden="true" />
            <span>
              {essay.reviewStatus === 'reviewed' ? 'Perbarui penilaian' : 'Simpan penilaian'}
            </span>
          </Button>
          {essay.reviewedAt && (
            <span className="text-[11px] text-[var(--ink-muted)]">
              Terakhir dinilai: {formatDateTimeInTimeZone(essay.reviewedAt, timezone)}
            </span>
          )}
        </div>
      </form>
    </article>
  );
}

export function StudentDetailView({
  detail,
  initialTab,
  inDrawer = false,
  onDataChanged,
}: StudentDetailViewProps) {
  const router = useRouter();
  const { toast, scheduleUndoableAction } = useToast();
  const copy = APP_COPY.teacher.studentDetail;
  const safeInitialTab: DetailTabKey =
    initialTab === 'catatan' && !detail.canViewPrivateNotes ? 'ringkasan' : initialTab;

  const [activeTab, setActiveTab] = useState<DetailTabKey>(safeInitialTab);
  const [gradeFilter, setGradeFilter] = useState<0 | 10 | 11 | 12>(0);
  const [reportOpen, setReportOpen] = useState(false);

  const [recUnitId, setRecUnitId] = useState<string>(detail.unitRows[0]?.unitId ?? '');
  const [recLevel, setRecLevel] = useState<'ALL' | MasteryLevelCode>('ALL');
  const [recNote, setRecNote] = useState('');
  const [noteBody, setNoteBody] = useState('');

  // Optimistic hide untuk aksi Undo 5 detik
  const [hiddenNoteIds, setHiddenNoteIds] = useState<string[]>([]);
  const [hiddenRecIds, setHiddenRecIds] = useState<string[]>([]);

  const [isPending, startTransition] = useTransition();

  const todayKey = getLocalDateKey(new Date(), detail.timezone);
  const defaultCustomStart = addCalendarDays(todayKey, -29);

  const tabs = useMemo(() => {
    const base: Array<{ key: DetailTabKey; label: string; badge?: number }> = [
      { key: 'ringkasan', label: copy.tabs.summary },
      { key: 'unit', label: copy.tabs.units },
      {
        key: 'uraian',
        label: copy.tabs.history,
        badge: detail.pendingEssays.length > 0 ? detail.pendingEssays.length : undefined,
      },
    ];
    if (detail.canViewPrivateNotes) {
      base.push({ key: 'catatan', label: copy.tabs.notes });
    }
    return base;
  }, [copy.tabs, detail.canViewPrivateNotes, detail.pendingEssays.length]);

  const filteredUnits = useMemo(() => {
    if (gradeFilter === 0) return detail.unitRows;
    return detail.unitRows.filter((u) => u.grade === gradeFilter);
  }, [detail.unitRows, gradeFilter]);

  const visibleRecommendations = useMemo(
    () => detail.recommendations.filter((r) => !hiddenRecIds.includes(r.id)),
    [detail.recommendations, hiddenRecIds],
  );

  const visibleNotes = useMemo(
    () => detail.teacherNotes.filter((n) => !hiddenNoteIds.includes(n.id)),
    [detail.teacherNotes, hiddenNoteIds],
  );

  function notifyChanged(title: string) {
    toast({ title, tone: 'success' });
    router.refresh();
    onDataChanged?.();
  }

  function handleCreateRecommendation(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await createRecommendationAction({
        studentId: detail.student.id,
        unitId: recUnitId,
        level: recLevel === 'ALL' ? null : recLevel,
        note: recNote,
      });
      if (!result.ok) {
        toast({ title: 'Gagal mengirim rekomendasi', description: result.error, tone: 'error' });
        return;
      }
      setRecNote('');
      notifyChanged(result.message);
    });
  }

  function handleRecommendationUpdate(
    recommendationId: string,
    action: 'complete' | 'reopen' | 'delete',
  ) {
    if (action === 'delete') {
      setHiddenRecIds((prev) => [...prev, recommendationId]);
      scheduleUndoableAction({
        label: 'Rekomendasi dihapus',
        description: 'Tindakan akan disimpan dalam 5 detik.',
        onUndo: () => {
          setHiddenRecIds((prev) => prev.filter((id) => id !== recommendationId));
        },
        onCommit: async () => {
          const result = await updateRecommendationAction({
            studentId: detail.student.id,
            recommendationId,
            action: 'delete',
          });
          if (!result.ok) {
            setHiddenRecIds((prev) => prev.filter((id) => id !== recommendationId));
            toast({
              title: 'Gagal menghapus rekomendasi',
              description: result.error,
              tone: 'error',
            });
            return;
          }
          router.refresh();
          onDataChanged?.();
        },
      });
      return;
    }

    startTransition(async () => {
      const result = await updateRecommendationAction({
        studentId: detail.student.id,
        recommendationId,
        action,
      });
      if (!result.ok) {
        toast({ title: 'Gagal memperbarui status', description: result.error, tone: 'error' });
        return;
      }
      notifyChanged(result.message);
    });
  }

  function handleUnlockLevel(unitId: string, level: MasteryLevelCode) {
    startTransition(async () => {
      const result = await unlockStudentLevelAction({
        studentId: detail.student.id,
        unitId,
        level,
      });
      if (!result.ok) {
        toast({ title: 'Gagal membuka level', description: result.error, tone: 'error' });
        return;
      }
      notifyChanged(result.message);
    });
  }

  function handleRevokeUnlock(unlockId: string) {
    startTransition(async () => {
      const result = await revokeStudentLevelUnlockAction({
        studentId: detail.student.id,
        unlockId,
      });
      if (!result.ok) {
        toast({ title: 'Gagal mencabut buka level', description: result.error, tone: 'error' });
        return;
      }
      notifyChanged(result.message);
    });
  }

  function handleSavePrivateNote(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await saveTeacherNoteAction({
        studentId: detail.student.id,
        body: noteBody,
      });
      if (!result.ok) {
        toast({ title: 'Gagal menyimpan catatan', description: result.error, tone: 'error' });
        return;
      }
      setNoteBody('');
      notifyChanged(result.message);
    });
  }

  function handleDeletePrivateNote(noteId: string) {
    setHiddenNoteIds((prev) => [...prev, noteId]);
    scheduleUndoableAction({
      label: 'Catatan pribadi dihapus',
      description: 'Catatan akan dihapus permanen dalam 5 detik.',
      onUndo: () => {
        setHiddenNoteIds((prev) => prev.filter((id) => id !== noteId));
      },
      onCommit: async () => {
        const result = await deleteTeacherNoteAction({
          studentId: detail.student.id,
          noteId,
        });
        if (!result.ok) {
          setHiddenNoteIds((prev) => prev.filter((id) => id !== noteId));
          toast({ title: 'Gagal menghapus catatan', description: result.error, tone: 'error' });
          return;
        }
        router.refresh();
        onDataChanged?.();
      },
    });
  }

  const layoutId = inDrawer ? 'teacher-drawer-student-tabs' : 'teacher-page-student-tabs';

  return (
    <div className="space-y-4">
      {!inDrawer ? (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <Link
            href="/guru/siswa"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--surface-soft)] sm:text-sm"
          >
            <ArrowLeft size={15} strokeWidth={1.85} aria-hidden="true" />
            <span>{copy.backToList}</span>
          </Link>

          <Button
            type="button"
            variant="primary"
            size="sm"
            className="!min-h-[38px] !px-3.5 !text-xs sm:!text-sm"
            onClick={() => setReportOpen(true)}
          >
            <FileDown size={15} strokeWidth={1.85} aria-hidden="true" />
            <span>{copy.reportButton}</span>
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href={`/guru/siswa/${detail.student.id}?full=1&tab=${activeTab}`}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[9px] border border-[var(--line)] bg-[var(--surface-soft)] px-2.5 text-xs font-semibold text-[var(--ink-muted)] transition-colors hover:text-[var(--ink)]"
          >
            <ExternalLink size={13} strokeWidth={1.85} aria-hidden="true" />
            <span>Buka halaman penuh</span>
          </Link>

          <Button
            type="button"
            variant="primary"
            size="sm"
            className="!min-h-[36px] !px-3.5 !text-xs sm:!text-sm"
            onClick={() => setReportOpen(true)}
          >
            <FileDown size={15} strokeWidth={1.85} aria-hidden="true" />
            <span>{copy.reportButton}</span>
          </Button>
        </div>
      )}

      <section className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            {!inDrawer && (
              <h1 className="font-display text-[24px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[28px]">
                {detail.student.fullName}
              </h1>
            )}
            {detail.teacherName && (
              <p className="text-xs text-[var(--ink-muted)] sm:text-sm">
                Guru pembimbing: <strong className="text-[var(--ink)]">{detail.teacherName}</strong>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span
              aria-label={`${detail.totalXp} poin`}
              className="tabular-nums inline-flex min-h-[28px] items-center gap-1 rounded-full border border-[var(--berry)]/45 bg-[var(--berry-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--ink)]"
            >
              <Star
                size={12}
                strokeWidth={2}
                aria-hidden="true"
                className="shrink-0 fill-[var(--berry)] text-[var(--berry)]"
              />
              <span>{detail.totalXp} poin</span>
            </span>
            <span className="tabular-nums inline-flex min-h-[28px] items-center rounded-full border border-[var(--line)] bg-[var(--surface-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink)]">
              {detail.streak.totalStudyDays} hari belajar · Rangkaian {detail.streak.currentStreak}
            </span>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-[11px] border border-[var(--line)] bg-[var(--surface-soft)] px-3 py-2.5">
            <p className="text-[11px] font-semibold text-[var(--ink-muted)]">Indikator tercapai</p>
            <p className="mt-0.5 font-display tabular-nums text-lg font-bold text-[var(--ink)]">
              {detail.achievedLevelsCount} / {detail.totalPossibleLevels}
            </p>
          </div>
          <div className="rounded-[11px] border border-[var(--line)] bg-[var(--surface-soft)] px-3 py-2.5">
            <p className="text-[11px] font-semibold text-[var(--ink-muted)]">Rangkaian terbaik</p>
            <p className="mt-0.5 font-display tabular-nums text-lg font-bold text-[var(--ink)]">
              {detail.streak.bestStreak} hari
            </p>
          </div>
          <div className="rounded-[11px] border border-[var(--line)] bg-[var(--surface-soft)] px-3 py-2.5">
            <p className="text-[11px] font-semibold text-[var(--ink-muted)]">Sesi selesai</p>
            <p className="mt-0.5 font-display tabular-nums text-lg font-bold text-[var(--ink)]">
              {detail.attempts.filter((a) => a.status === 'finished').length}
            </p>
          </div>
          <div className="rounded-[11px] border border-[var(--line)] bg-[var(--surface-soft)] px-3 py-2.5">
            <p className="text-[11px] font-semibold text-[var(--ink-muted)]">Uraian menunggu</p>
            <p className="mt-0.5 font-display tabular-nums text-lg font-bold text-[var(--berry)]">
              {detail.pendingEssays.length}
            </p>
          </div>
        </div>
      </section>

      <div
        role="tablist"
        aria-label="Bagian detail siswa"
        className="inline-flex w-full flex-wrap gap-1 rounded-[12px] border border-[var(--line)] bg-[var(--surface-soft)] p-1 sm:w-auto"
      >
        {tabs.map((tab) => {
          const selected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveTab(tab.key)}
              className={[
                'relative inline-flex min-h-[34px] items-center gap-1.5 rounded-[8px] px-3 py-1 text-xs font-semibold transition-colors sm:text-sm',
                selected
                  ? 'text-[var(--on-forest)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]',
              ].join(' ')}
            >
              {selected && (
                <motion.span
                  layoutId={layoutId}
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-[8px] bg-[var(--forest)]"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
              {tab.badge ? (
                <span
                  className={[
                    'relative z-10 tabular-nums rounded-full px-1.5 py-0.5 text-[11px] font-bold',
                    selected
                      ? 'bg-black/15 text-[var(--on-forest)]'
                      : 'bg-[var(--berry-soft)] text-[var(--berry)]',
                  ].join(' ')}
                >
                  {tab.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {activeTab === 'ringkasan' && (
        <div className={inDrawer ? 'space-y-4' : 'grid grid-cols-1 gap-5 lg:grid-cols-2'}>
          <section className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4">
            <h2 className="font-display text-base font-bold text-[var(--ink)]">
              {copy.recommendationsTitle}
            </h2>
            <form onSubmit={handleCreateRecommendation} className="mt-3 space-y-2.5">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <label
                    htmlFor="rec-unit-select"
                    className="block text-xs font-semibold text-[var(--ink)]"
                  >
                    Bab belajar
                  </label>
                  <select
                    id="rec-unit-select"
                    value={recUnitId}
                    onChange={(event) => setRecUnitId(event.target.value)}
                    className="min-h-[38px] w-full rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--ink)] sm:text-sm"
                  >
                    {detail.unitRows.map((unit) => (
                      <option key={unit.unitId} value={unit.unitId}>
                        {unit.code} · {unit.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="rec-level-select"
                    className="block text-xs font-semibold text-[var(--ink)]"
                  >
                    Target level (opsional)
                  </label>
                  <select
                    id="rec-level-select"
                    value={recLevel}
                    onChange={(event) =>
                      setRecLevel(event.target.value as 'ALL' | MasteryLevelCode)
                    }
                    className="min-h-[38px] w-full rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--ink)] sm:text-sm"
                  >
                    <option value="ALL">Seluruh bab</option>
                    {MASTERY_LEVEL_ORDER.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {MASTERY_LEVEL_META[lvl].fullLabel}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="rec-note" className="block text-xs font-semibold text-[var(--ink)]">
                  Catatan arahan untuk siswa
                </label>
                <textarea
                  id="rec-note"
                  rows={2}
                  maxLength={400}
                  value={recNote}
                  onChange={(event) => setRecNote(event.target.value)}
                  placeholder="Contoh: Ulangi sifat pangkat negatif sebelum melanjutkan ke Level 2."
                  className="min-h-[68px] w-full rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] sm:text-sm"
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                size="sm"
                className="!min-h-[36px] !px-3.5 !text-xs sm:!text-sm"
                loading={isPending}
              >
                <Plus size={15} strokeWidth={1.9} aria-hidden="true" />
                <span>Kirim rekomendasi</span>
              </Button>
            </form>

            <div className="mt-3.5 divide-y divide-[var(--line)]">
              {visibleRecommendations.length === 0 ? (
                <p className="py-1.5 text-xs text-[var(--ink-muted)] sm:text-sm">
                  {copy.recommendationsEmpty}
                </p>
              ) : (
                visibleRecommendations.map((rec) => (
                  <div key={rec.id} className="space-y-2 py-3 first:pt-1 last:pb-0">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-[var(--ink)] sm:text-sm">
                          {rec.unitCode} · {rec.unitTitle}
                          {rec.level ? ` (${MASTERY_LEVEL_META[rec.level].fullLabel})` : ''}
                        </p>
                        {rec.note && (
                          <p className="mt-0.5 text-xs text-[var(--ink-muted)]">{rec.note}</p>
                        )}
                      </div>
                      <span
                        className={[
                          'rounded-full px-2 py-0.5 text-[11px] font-semibold',
                          rec.doneAt
                            ? 'bg-[var(--ok-soft)] text-[var(--ok)]'
                            : 'bg-[var(--berry-soft)] text-[var(--berry)]',
                        ].join(' ')}
                      >
                        {rec.doneAt ? 'Selesai' : 'Aktif'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          handleRecommendationUpdate(rec.id, rec.doneAt ? 'reopen' : 'complete')
                        }
                        className="inline-flex min-h-[32px] items-center gap-1.5 rounded-[8px] border border-[var(--line-strong)] bg-[var(--surface-soft)] px-2.5 text-xs font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)]"
                      >
                        <CheckCircle2 size={13} strokeWidth={1.85} aria-hidden="true" />
                        <span>{rec.doneAt ? 'Buka kembali' : 'Tandai selesai'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleRecommendationUpdate(rec.id, 'delete')}
                        title="Hapus rekomendasi"
                        aria-label="Hapus rekomendasi"
                        className="inline-flex h-[32px] w-[32px] items-center justify-center rounded-[8px] border border-[var(--line-strong)] bg-[var(--surface-soft)] text-[var(--bad)] transition-colors hover:bg-[var(--bad-soft)]"
                      >
                        <Trash2 size={14} strokeWidth={1.85} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <div className="space-y-4">
            <section className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4">
              <h2 className="font-display text-base font-bold text-[var(--ink)]">
                {copy.weakTopicsTitle}
              </h2>
              {detail.weakTopics.length === 0 ? (
                <p className="mt-2 text-xs text-[var(--ink-muted)] sm:text-sm">
                  {copy.weakTopicsEmpty}
                </p>
              ) : (
                <ul className="mt-2.5 divide-y divide-[var(--line)]">
                  {detail.weakTopics.map((topic) => (
                    <li
                      key={topic.tag}
                      className="flex items-center justify-between gap-2.5 py-2 first:pt-0 last:pb-0"
                    >
                      <span className="text-xs font-semibold text-[var(--ink)] sm:text-sm">
                        {topic.tag}
                      </span>
                      <span className="tabular-nums rounded-full bg-[var(--bad-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--bad)]">
                        {topic.wrongCount} perlu latihan ({topic.attemptCount} soal)
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4">
              <h2 className="font-display text-base font-bold text-[var(--ink)]">
                Riwayat ekspor laporan PDF
              </h2>
              {detail.recentExports.length === 0 ? (
                <p className="mt-2 text-xs text-[var(--ink-muted)] sm:text-sm">
                  Belum ada laporan PDF yang pernah diunduh untuk siswa ini.
                </p>
              ) : (
                <ul className="mt-2.5 divide-y divide-[var(--line)]">
                  {detail.recentExports.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs first:pt-0 last:pb-0 sm:text-sm"
                    >
                      <span className="tabular-nums font-semibold text-[var(--ink)]">
                        {item.periodStart} – {item.periodEnd}
                      </span>
                      <span className="text-xs text-[var(--ink-muted)]">
                        {formatDateTimeInTimeZone(item.generatedAt, detail.timezone)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {activeTab === 'unit' && (
        <section className="space-y-3.5 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div>
              <h2 className="font-display text-base font-bold text-[var(--ink)]">
                Indikator penguasaan per bab
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Buka level lebih awal apabila Anda ingin menugaskan siswa langsung ke level
                tertentu.
              </p>
            </div>
            <div className="inline-flex flex-wrap items-center gap-1 rounded-[10px] border border-[var(--line)] bg-[var(--surface-soft)] p-1">
              {(
                [
                  { value: 0, label: 'Semua' },
                  { value: 10, label: 'Kelas X' },
                  { value: 11, label: 'Kelas XI' },
                  { value: 12, label: 'Kelas XII' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setGradeFilter(opt.value)}
                  aria-pressed={gradeFilter === opt.value}
                  className={[
                    'min-h-[30px] rounded-[7px] px-2.5 text-xs font-semibold transition-colors',
                    gradeFilter === opt.value
                      ? 'bg-[var(--forest)] text-[var(--on-forest)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]',
                  ].join(' ')}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            {filteredUnits.map((unit) => (
              <div
                key={unit.unitId}
                className="space-y-2.5 rounded-[14px] border border-[var(--line)] bg-[var(--surface-soft)] p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--forest)]">
                      {unit.code}
                    </span>
                    <h3 className="font-display text-sm font-bold text-[var(--ink)] sm:text-base">
                      {unit.title}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {unit.indicators
                      .filter((ind) => ind.level !== 'FND')
                      .map((ind) => {
                        const shortLabel = MASTERY_LEVEL_META[ind.level].shortLabel;
                        const manualUnlock = unit.unlocks[ind.level];
                        if (manualUnlock) {
                          return (
                            <button
                              key={ind.level}
                              type="button"
                              disabled={isPending}
                              onClick={() => handleRevokeUnlock(manualUnlock.id)}
                              className="inline-flex min-h-[30px] items-center gap-1 rounded-[8px] border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--bad-soft)]"
                            >
                              <LockOpen
                                size={12}
                                strokeWidth={1.85}
                                className="text-[var(--forest)]"
                                aria-hidden="true"
                              />
                              <span>Cabut {shortLabel}</span>
                            </button>
                          );
                        }
                        if (ind.displayStatus === 'locked') {
                          return (
                            <button
                              key={ind.level}
                              type="button"
                              disabled={isPending}
                              onClick={() => handleUnlockLevel(unit.unitId, ind.level)}
                              className="inline-flex min-h-[30px] items-center gap-1 rounded-[8px] border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
                            >
                              <Lock size={12} strokeWidth={1.85} aria-hidden="true" />
                              <span>Buka {shortLabel}</span>
                            </button>
                          );
                        }
                        return null;
                      })}
                  </div>
                </div>

                <MasteryIndicatorsRow
                  indicators={unit.indicators}
                  variant="full"
                  columns={inDrawer ? 2 : 4}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'uraian' && (
        <div className="space-y-4">
          <StatusBanner tone="info">{copy.essayPolicyNote}</StatusBanner>

          <section className="space-y-3">
            <h2 className="font-display text-base font-bold text-[var(--ink)]">
              {copy.essayPendingTitle} ({detail.pendingEssays.length})
            </h2>
            {detail.pendingEssays.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)] sm:text-sm">
                Tidak ada jawaban uraian yang menunggu penilaian.
              </p>
            ) : (
              <div className="space-y-3">
                {detail.pendingEssays.map((essay) => (
                  <EssayReviewCard
                    key={essay.answerId}
                    studentId={detail.student.id}
                    essay={essay}
                    timezone={detail.timezone}
                    onSuccess={(msg) => notifyChanged(msg)}
                  />
                ))}
              </div>
            )}
          </section>

          {detail.reviewedEssays.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-base font-bold text-[var(--ink)]">
                {copy.essayReviewedTitle} ({detail.reviewedEssays.length})
              </h2>
              <div className="space-y-3">
                {detail.reviewedEssays.map((essay) => (
                  <EssayReviewCard
                    key={essay.answerId}
                    studentId={detail.student.id}
                    essay={essay}
                    timezone={detail.timezone}
                    onSuccess={(msg) => notifyChanged(msg)}
                  />
                ))}
              </div>
            </section>
          )}

          <section className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4">
            <div className="flex items-center gap-2">
              <BookOpen
                size={16}
                strokeWidth={1.85}
                className="text-[var(--forest)]"
                aria-hidden="true"
              />
              <h2 className="font-display text-base font-bold text-[var(--ink)]">
                {copy.attemptsTitle}
              </h2>
            </div>
            {detail.attempts.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--ink-muted)] sm:text-sm">
                {copy.attemptsEmpty}
              </p>
            ) : (
              <ul className="mt-2.5 divide-y divide-[var(--line)]">
                {detail.attempts.map((attempt) => (
                  <li
                    key={attempt.attemptId}
                    className="flex flex-wrap items-center justify-between gap-2.5 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="space-y-0.5">
                      <p className="text-xs font-bold text-[var(--ink)] sm:text-sm">
                        {attempt.unitCode} · {attempt.unitTitle} (
                        {MASTERY_LEVEL_META[attempt.level].fullLabel})
                      </p>
                      <p className="text-[11px] text-[var(--ink-muted)]">
                        {formatDateTimeInTimeZone(
                          attempt.finishedAt ?? attempt.startedAt,
                          detail.timezone,
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {attempt.status === 'finished' ? (
                        <span className="tabular-nums rounded-full bg-[var(--surface-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--ink)]">
                          {Math.round(attempt.scorePct)}% ({attempt.scorePoints}/{attempt.maxPoints}
                          )
                        </span>
                      ) : (
                        <span className="rounded-full bg-[var(--gold-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--on-gold)]">
                          Sedang berlangsung
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {activeTab === 'catatan' && detail.canViewPrivateNotes && (
        <section className="space-y-4 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4">
          <div className="flex items-start gap-2.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface-soft)] p-3">
            <ShieldAlert
              size={16}
              strokeWidth={1.85}
              className="mt-0.5 shrink-0 text-[var(--forest)]"
              aria-hidden="true"
            />
            <p className="text-xs leading-[1.45] text-[var(--ink)]">{copy.privateNotesPrivacy}</p>
          </div>

          <form onSubmit={handleSavePrivateNote} className="space-y-2.5">
            <div className="space-y-1">
              <label
                htmlFor="teacher-private-note"
                className="block text-xs font-semibold text-[var(--ink)]"
              >
                Tambah catatan pribadi guru
              </label>
              <textarea
                id="teacher-private-note"
                rows={3}
                maxLength={2000}
                value={noteBody}
                onChange={(event) => setNoteBody(event.target.value)}
                placeholder="Catat observasi belajar siswa untuk referensi pribadi Anda..."
                className="min-h-[76px] w-full rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] sm:text-sm"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="sm"
              className="!min-h-[36px] !px-3.5 !text-xs sm:!text-sm"
              loading={isPending}
            >
              <Plus size={15} strokeWidth={1.9} aria-hidden="true" />
              <span>Simpan catatan pribadi</span>
            </Button>
          </form>

          {visibleNotes.length === 0 ? (
            <p className="text-xs text-[var(--ink-muted)] sm:text-sm">{copy.privateNotesEmpty}</p>
          ) : (
            <ul className="divide-y divide-[var(--line)]">
              {visibleNotes.map((note) => (
                <li key={note.id} className="py-3 first:pt-0 last:pb-0">
                  <p className="whitespace-pre-wrap text-xs leading-[1.55] text-[var(--ink)] sm:text-sm">
                    {note.body}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[var(--ink-muted)]">
                      {formatDateTimeInTimeZone(note.createdAt, detail.timezone)}
                    </span>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDeletePrivateNote(note.id)}
                      title="Hapus catatan"
                      aria-label="Hapus catatan"
                      className="inline-flex h-[32px] w-[32px] items-center justify-center rounded-[8px] border border-[var(--line-strong)] bg-[var(--surface-soft)] text-[var(--bad)] transition-colors hover:bg-[var(--bad-soft)]"
                    >
                      <Trash2 size={14} strokeWidth={1.85} aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <ReportPdfDialog
        open={reportOpen}
        studentId={detail.student.id}
        studentName={detail.student.fullName}
        defaultCustomStart={defaultCustomStart}
        defaultCustomEnd={todayKey}
        latestCommentBody={detail.latestReportComment?.body ?? null}
        onClose={() => setReportOpen(false)}
        onDownloaded={() => {
          router.refresh();
          onDataChanged?.();
        }}
      />
    </div>
  );
}
