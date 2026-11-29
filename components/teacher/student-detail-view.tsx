'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  FileDown,
  Lock,
  LockOpen,
  Plus,
  Send,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { XpBadge } from '@/components/student/study-badges';
import { ReportPdfDialog } from '@/components/teacher/report-pdf-dialog';
import { Button } from '@/components/ui/button';
import { MasteryIndicatorsRow } from '@/components/ui/mastery-indicators';
import { StatusBanner } from '@/components/ui/status-banner';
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
    <article className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[var(--paper)] px-2.5 py-1 text-xs font-bold text-[var(--ink)]">
              {essay.unitCode} · {essay.level}
            </span>
            {essay.reviewStatus === 'pending' ? (
              <span className="rounded-full bg-[var(--berry-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--berry)]">
                Menunggu penilaian
              </span>
            ) : (
              <span className="rounded-full bg-[var(--ok-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--ok)]">
                Sudah dinilai ({APP_COPY.progress.rubricLabels[essay.reviewScore ?? 2]})
              </span>
            )}
          </div>
          <h3 className="font-display text-lg font-bold text-[var(--ink)]">{essay.unitTitle}</h3>
        </div>
        <span className="text-xs text-[var(--ink-muted)]">
          Dikirim {formatDateTimeInTimeZone(essay.submittedAt, timezone)}
        </span>
      </div>

      <div className="mt-4 space-y-3">
        <div className="rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-3.5">
          <p className="text-xs font-semibold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
            Pertanyaan
          </p>
          <p className="mt-1 text-sm leading-[1.5] text-[var(--ink)]">{essay.promptText}</p>
        </div>

        <div className="rounded-[14px] border border-[var(--line-strong)] bg-[var(--surface)] p-3.5">
          <p className="text-xs font-semibold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
            Jawaban siswa
          </p>
          <p className="mt-1 whitespace-pre-wrap text-base leading-[1.55] text-[var(--ink)]">
            {essay.answerText || '(Jawaban kosong)'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold text-[var(--ink)]">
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
                    'min-h-[48px] rounded-[12px] border p-3 text-left transition-colors',
                    active
                      ? 'border-[var(--forest)] bg-[var(--forest-soft)] text-[var(--ink)]'
                      : 'border-[var(--line-strong)] bg-[var(--paper)] text-[var(--ink)] hover:bg-[var(--surface)]',
                  ].join(' ')}
                >
                  <p className="text-sm font-bold">
                    {APP_COPY.progress.rubricLabels[levelItem.score] ?? `Skor ${levelItem.score}`}
                  </p>
                  <p className="mt-1 text-xs leading-[1.4] text-[var(--ink-muted)]">
                    {levelItem.criteria}
                  </p>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="space-y-1.5">
          <label
            htmlFor={`essay-comment-${essay.answerId}`}
            className="block text-sm font-semibold text-[var(--ink)]"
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
            className="min-h-[88px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-base text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
          />
        </div>

        {error ? <StatusBanner tone="bad">{error}</StatusBanner> : null}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button type="submit" variant="primary" loading={isPending}>
            <Send size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>
              {essay.reviewStatus === 'reviewed' ? 'Perbarui penilaian' : 'Simpan penilaian'}
            </span>
          </Button>
          {essay.reviewedAt ? (
            <span className="text-xs text-[var(--ink-muted)]">
              Terakhir dinilai: {formatDateTimeInTimeZone(essay.reviewedAt, timezone)}
            </span>
          ) : null}
        </div>
      </form>
    </article>
  );
}

export function StudentDetailView({ detail, initialTab }: StudentDetailViewProps) {
  const router = useRouter();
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

  const [banner, setBanner] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null);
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

  function handleCreateRecommendation(event: React.FormEvent) {
    event.preventDefault();
    setBanner(null);
    startTransition(async () => {
      const result = await createRecommendationAction({
        studentId: detail.student.id,
        unitId: recUnitId,
        level: recLevel === 'ALL' ? null : recLevel,
        note: recNote,
      });
      if (!result.ok) {
        setBanner({ tone: 'bad', text: result.error });
        return;
      }
      setRecNote('');
      setBanner({ tone: 'ok', text: result.message });
      router.refresh();
    });
  }

  function handleRecommendationUpdate(
    recommendationId: string,
    action: 'complete' | 'reopen' | 'delete',
  ) {
    setBanner(null);
    startTransition(async () => {
      const result = await updateRecommendationAction({
        studentId: detail.student.id,
        recommendationId,
        action,
      });
      if (!result.ok) {
        setBanner({ tone: 'bad', text: result.error });
        return;
      }
      setBanner({ tone: 'ok', text: result.message });
      router.refresh();
    });
  }

  function handleUnlockLevel(unitId: string, level: MasteryLevelCode) {
    setBanner(null);
    startTransition(async () => {
      const result = await unlockStudentLevelAction({
        studentId: detail.student.id,
        unitId,
        level,
      });
      if (!result.ok) {
        setBanner({ tone: 'bad', text: result.error });
        return;
      }
      setBanner({ tone: 'ok', text: result.message });
      router.refresh();
    });
  }

  function handleRevokeUnlock(unlockId: string) {
    setBanner(null);
    startTransition(async () => {
      const result = await revokeStudentLevelUnlockAction({
        studentId: detail.student.id,
        unlockId,
      });
      if (!result.ok) {
        setBanner({ tone: 'bad', text: result.error });
        return;
      }
      setBanner({ tone: 'ok', text: result.message });
      router.refresh();
    });
  }

  function handleSavePrivateNote(event: React.FormEvent) {
    event.preventDefault();
    setBanner(null);
    startTransition(async () => {
      const result = await saveTeacherNoteAction({
        studentId: detail.student.id,
        body: noteBody,
      });
      if (!result.ok) {
        setBanner({ tone: 'bad', text: result.error });
        return;
      }
      setNoteBody('');
      setBanner({ tone: 'ok', text: result.message });
      router.refresh();
    });
  }

  function handleDeletePrivateNote(noteId: string) {
    setBanner(null);
    startTransition(async () => {
      const result = await deleteTeacherNoteAction({
        studentId: detail.student.id,
        noteId,
      });
      if (!result.ok) {
        setBanner({ tone: 'bad', text: result.error });
        return;
      }
      setBanner({ tone: 'ok', text: result.message });
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/guru/siswa"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2 text-sm font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--paper)]"
        >
          <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>{copy.backToList}</span>
        </Link>

        <Button type="button" variant="primary" onClick={() => setReportOpen(true)}>
          <FileDown size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>{copy.reportButton}</span>
        </Button>
      </div>

      <section className="rounded-[24px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)]">
                {detail.student.fullName}
              </h1>
              <span className="rounded-full border border-[var(--line)] bg-[var(--paper)] px-3 py-1 text-xs font-semibold text-[var(--ink-muted)]">
                Siswa aktif
              </span>
            </div>
            {detail.teacherName ? (
              <p className="text-sm text-[var(--ink-muted)]">
                Guru pembimbing: <strong className="text-[var(--ink)]">{detail.teacherName}</strong>
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <XpBadge totalXp={detail.totalXp} />
            <span className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--line)] bg-[var(--paper)] px-3.5 py-1.5 text-sm font-semibold text-[var(--ink)]">
              {detail.streak.totalStudyDays} hari belajar · Rangkaian {detail.streak.currentStreak}
            </span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-3.5">
            <p className="text-xs font-medium text-[var(--ink-muted)]">Indikator tercapai</p>
            <p className="mt-1 font-display text-2xl font-bold text-[var(--ink)]">
              {detail.achievedLevelsCount} / {detail.totalPossibleLevels}
            </p>
          </div>
          <div className="rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-3.5">
            <p className="text-xs font-medium text-[var(--ink-muted)]">Rangkaian terbaik</p>
            <p className="mt-1 font-display text-2xl font-bold text-[var(--ink)]">
              {detail.streak.bestStreak} hari
            </p>
          </div>
          <div className="rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-3.5">
            <p className="text-xs font-medium text-[var(--ink-muted)]">Sesi selesai</p>
            <p className="mt-1 font-display text-2xl font-bold text-[var(--ink)]">
              {detail.attempts.filter((a) => a.status === 'finished').length}
            </p>
          </div>
          <div className="rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-3.5">
            <p className="text-xs font-medium text-[var(--ink-muted)]">Uraian menunggu</p>
            <p className="mt-1 font-display text-2xl font-bold text-[var(--berry)]">
              {detail.pendingEssays.length}
            </p>
          </div>
        </div>
      </section>

      {banner ? <StatusBanner tone={banner.tone}>{banner.text}</StatusBanner> : null}

      <div
        role="tablist"
        aria-label="Bagian detail siswa"
        className="flex flex-wrap gap-2 rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-2"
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
                'inline-flex min-h-[44px] items-center gap-2 rounded-[12px] px-4 py-2 text-sm font-semibold transition-colors',
                selected
                  ? 'bg-[var(--forest)] text-[var(--on-forest)]'
                  : 'text-[var(--ink-muted)] hover:bg-[var(--paper)] hover:text-[var(--ink)]',
              ].join(' ')}
            >
              <span>{tab.label}</span>
              {tab.badge ? (
                <span
                  className={[
                    'rounded-full px-2 py-0.5 text-xs font-bold',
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

      {activeTab === 'ringkasan' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6">
            <h2 className="font-display text-xl font-bold text-[var(--ink)]">
              {copy.recommendationsTitle}
            </h2>
            <form onSubmit={handleCreateRecommendation} className="mt-4 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="rec-unit-select"
                    className="block text-sm font-semibold text-[var(--ink)]"
                  >
                    Unit belajar
                  </label>
                  <select
                    id="rec-unit-select"
                    value={recUnitId}
                    onChange={(event) => setRecUnitId(event.target.value)}
                    className="min-h-[48px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2 text-base text-[var(--ink)]"
                  >
                    {detail.unitRows.map((unit) => (
                      <option key={unit.unitId} value={unit.unitId}>
                        {unit.code} · {unit.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="rec-level-select"
                    className="block text-sm font-semibold text-[var(--ink)]"
                  >
                    Target level (opsional)
                  </label>
                  <select
                    id="rec-level-select"
                    value={recLevel}
                    onChange={(event) =>
                      setRecLevel(event.target.value as 'ALL' | MasteryLevelCode)
                    }
                    className="min-h-[48px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2 text-base text-[var(--ink)]"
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

              <div className="space-y-1.5">
                <label htmlFor="rec-note" className="block text-sm font-semibold text-[var(--ink)]">
                  Catatan arahan untuk siswa
                </label>
                <textarea
                  id="rec-note"
                  rows={2}
                  maxLength={400}
                  value={recNote}
                  onChange={(event) => setRecNote(event.target.value)}
                  placeholder="Contoh: Fokuskan latihan pada sifat pangkat negatif sebelum lanjut ke Application."
                  className="min-h-[84px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-base text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
                />
              </div>

              <Button type="submit" variant="primary" loading={isPending}>
                <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
                <span>Kirim rekomendasi</span>
              </Button>
            </form>

            <div className="mt-5 space-y-2.5">
              {detail.recommendations.length === 0 ? (
                <p className="text-sm text-[var(--ink-muted)]">{copy.recommendationsEmpty}</p>
              ) : (
                detail.recommendations.map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-3.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[var(--ink)]">
                          {rec.unitCode} · {rec.unitTitle}
                          {rec.level ? ` (${rec.level})` : ''}
                        </p>
                        {rec.note ? (
                          <p className="mt-1 text-sm text-[var(--ink-muted)]">{rec.note}</p>
                        ) : null}
                      </div>
                      <span
                        className={[
                          'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                          rec.doneAt
                            ? 'bg-[var(--ok-soft)] text-[var(--ok)]'
                            : 'bg-[var(--berry-soft)] text-[var(--berry)]',
                        ].join(' ')}
                      >
                        {rec.doneAt ? 'Selesai' : 'Aktif'}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          handleRecommendationUpdate(rec.id, rec.doneAt ? 'reopen' : 'complete')
                        }
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
                      >
                        <CheckCircle2 size={15} strokeWidth={1.75} aria-hidden="true" />
                        <span>{rec.doneAt ? 'Buka kembali' : 'Tandai selesai'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleRecommendationUpdate(rec.id, 'delete')}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--bad)] hover:bg-[var(--bad-soft)]"
                      >
                        <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <div className="space-y-6">
            <section className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6">
              <h2 className="font-display text-xl font-bold text-[var(--ink)]">
                {copy.weakTopicsTitle}
              </h2>
              {detail.weakTopics.length === 0 ? (
                <p className="mt-3 text-sm text-[var(--ink-muted)]">{copy.weakTopicsEmpty}</p>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {detail.weakTopics.map((topic) => (
                    <li
                      key={topic.tag}
                      className="flex items-center justify-between gap-3 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] px-4 py-3"
                    >
                      <span className="text-sm font-semibold text-[var(--ink)]">{topic.tag}</span>
                      <span className="rounded-full bg-[var(--bad-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--bad)]">
                        {topic.wrongCount} perlu latihan ({topic.attemptCount} soal)
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6">
              <h2 className="font-display text-xl font-bold text-[var(--ink)]">
                Riwayat ekspor laporan PDF
              </h2>
              {detail.recentExports.length === 0 ? (
                <p className="mt-3 text-sm text-[var(--ink-muted)]">
                  Belum ada laporan PDF yang pernah diunduh untuk siswa ini.
                </p>
              ) : (
                <ul className="mt-4 space-y-2">
                  {detail.recentExports.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] px-3.5 py-2.5 text-sm"
                    >
                      <span className="font-semibold text-[var(--ink)]">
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
      ) : null}

      {activeTab === 'unit' ? (
        <section className="space-y-4 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-[var(--ink)]">
                Indikator penguasaan per unit
              </h2>
              <p className="text-sm text-[var(--ink-muted)]">
                Buka level lebih awal apabila Anda ingin menugaskan siswa langsung ke level
                tertentu.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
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
                    'min-h-[44px] rounded-[12px] border px-3.5 py-2 text-sm font-semibold transition-colors',
                    gradeFilter === opt.value
                      ? 'border-[var(--forest)] bg-[var(--forest-soft)] text-[var(--ink)]'
                      : 'border-[var(--line-strong)] bg-[var(--paper)] text-[var(--ink-muted)] hover:text-[var(--ink)]',
                  ].join(' ')}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {filteredUnits.map((unit) => (
              <div
                key={unit.unitId}
                className="rounded-[16px] border border-[var(--line)] bg-[var(--paper)] p-4"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 text-xs font-bold text-[var(--ink)]">
                        {unit.code}
                      </span>
                      <h3 className="font-display text-lg font-bold text-[var(--ink)]">
                        {unit.title}
                      </h3>
                    </div>
                    <MasteryIndicatorsRow indicators={unit.indicators} variant="full" />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {unit.indicators
                      .filter((ind) => ind.level !== 'FND')
                      .map((ind) => {
                        const manualUnlock = unit.unlocks[ind.level];
                        if (manualUnlock) {
                          return (
                            <button
                              key={ind.level}
                              type="button"
                              disabled={isPending}
                              onClick={() => handleRevokeUnlock(manualUnlock.id)}
                              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--bad-soft)]"
                            >
                              <LockOpen
                                size={14}
                                strokeWidth={1.75}
                                className="text-[var(--forest)]"
                                aria-hidden="true"
                              />
                              <span>Cabut buka {ind.level}</span>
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
                              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
                            >
                              <Lock size={14} strokeWidth={1.75} aria-hidden="true" />
                              <span>Buka {ind.level}</span>
                            </button>
                          );
                        }
                        return null;
                      })}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {activeTab === 'uraian' ? (
        <div className="space-y-6">
          <StatusBanner tone="info">{copy.essayPolicyNote}</StatusBanner>

          <section className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[var(--ink)]">
              {copy.essayPendingTitle} ({detail.pendingEssays.length})
            </h2>
            {detail.pendingEssays.length === 0 ? (
              <p className="text-sm text-[var(--ink-muted)]">
                Tidak ada jawaban uraian yang menunggu penilaian.
              </p>
            ) : (
              <div className="space-y-4">
                {detail.pendingEssays.map((essay) => (
                  <EssayReviewCard
                    key={essay.answerId}
                    studentId={detail.student.id}
                    essay={essay}
                    timezone={detail.timezone}
                    onSuccess={(msg) => setBanner({ tone: 'ok', text: msg })}
                  />
                ))}
              </div>
            )}
          </section>

          {detail.reviewedEssays.length > 0 ? (
            <section className="space-y-4">
              <h2 className="font-display text-xl font-bold text-[var(--ink)]">
                {copy.essayReviewedTitle} ({detail.reviewedEssays.length})
              </h2>
              <div className="space-y-4">
                {detail.reviewedEssays.map((essay) => (
                  <EssayReviewCard
                    key={essay.answerId}
                    studentId={detail.student.id}
                    essay={essay}
                    timezone={detail.timezone}
                    onSuccess={(msg) => setBanner({ tone: 'ok', text: msg })}
                  />
                ))}
              </div>
            </section>
          ) : null}

          <section className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <BookOpen
                size={18}
                strokeWidth={1.75}
                className="text-[var(--forest)]"
                aria-hidden="true"
              />
              <h2 className="font-display text-xl font-bold text-[var(--ink)]">
                {copy.attemptsTitle}
              </h2>
            </div>
            {detail.attempts.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--ink-muted)]">{copy.attemptsEmpty}</p>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {detail.attempts.map((attempt) => (
                  <li
                    key={attempt.attemptId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] px-4 py-3"
                  >
                    <div className="space-y-0.5">
                      <p className="text-sm font-bold text-[var(--ink)]">
                        {attempt.unitCode} · {attempt.unitTitle} ({attempt.level})
                      </p>
                      <p className="text-xs text-[var(--ink-muted)]">
                        {formatDateTimeInTimeZone(
                          attempt.finishedAt ?? attempt.startedAt,
                          detail.timezone,
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      {attempt.status === 'finished' ? (
                        <span className="rounded-full bg-[var(--surface)] px-3 py-1 text-sm font-bold text-[var(--ink)]">
                          {Math.round(attempt.scorePct)}% ({attempt.scorePoints}/{attempt.maxPoints}
                          )
                        </span>
                      ) : (
                        <span className="rounded-full bg-[var(--mustard-soft)] px-3 py-1 text-xs font-semibold text-[var(--ink)]">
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
      ) : null}

      {activeTab === 'catatan' && detail.canViewPrivateNotes ? (
        <section className="space-y-5 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6">
          <div className="flex items-start gap-2.5 rounded-[14px] border border-[var(--line-strong)] bg-[var(--paper)] p-4">
            <ShieldAlert
              size={18}
              strokeWidth={1.75}
              className="mt-0.5 shrink-0 text-[var(--forest)]"
              aria-hidden="true"
            />
            <p className="text-sm leading-[1.45] text-[var(--ink)]">{copy.privateNotesPrivacy}</p>
          </div>

          <form onSubmit={handleSavePrivateNote} className="space-y-3">
            <div className="space-y-1.5">
              <label
                htmlFor="teacher-private-note"
                className="block text-sm font-semibold text-[var(--ink)]"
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
                className="min-h-[96px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-base text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
              />
            </div>

            <Button type="submit" variant="primary" loading={isPending}>
              <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
              <span>Simpan catatan pribadi</span>
            </Button>
          </form>

          {detail.teacherNotes.length === 0 ? (
            <p className="text-sm text-[var(--ink-muted)]">{copy.privateNotesEmpty}</p>
          ) : (
            <ul className="space-y-3">
              {detail.teacherNotes.map((note) => (
                <li
                  key={note.id}
                  className="rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-4"
                >
                  <p className="whitespace-pre-wrap text-base leading-[1.5] text-[var(--ink)]">
                    {note.body}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-[var(--ink-muted)]">
                      {formatDateTimeInTimeZone(note.createdAt, detail.timezone)}
                    </span>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDeletePrivateNote(note.id)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--bad)] hover:bg-[var(--bad-soft)]"
                    >
                      <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>Hapus catatan</span>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      <ReportPdfDialog
        open={reportOpen}
        studentId={detail.student.id}
        studentName={detail.student.fullName}
        defaultCustomStart={defaultCustomStart}
        defaultCustomEnd={todayKey}
        latestCommentBody={detail.latestReportComment?.body ?? null}
        onClose={() => setReportOpen(false)}
        onDownloaded={() => router.refresh()}
      />
    </div>
  );
}
