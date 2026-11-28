'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  Globe,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { LazyContentEditor } from '@/components/editor/lazy-content-editor';
import { QuizQuestionsManager } from '@/components/teacher/quiz-questions-manager';
import { StudentPreviewModal } from '@/components/teacher/student-preview-modal';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ContentStatusChip } from '@/components/ui/content-status-chip';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import {
  createActivityAction,
  deleteActivityAction,
  duplicateActivityAction,
  reorderActivityAction,
  transitionActivityStatusAction,
  transitionUnitStatusAction,
  updateActivityAction,
  updateUnitAction,
} from '@/lib/actions/content';
import { APP_COPY } from '@/lib/config/copy';
import { createEmptyContentDocument, type ContentDocument } from '@/lib/content/schema';
import type { ContentStatus } from '@/lib/content/status';
import type { TeacherActivityItem, TeacherUnitDetail } from '@/lib/server/content-service';
import type { TeacherQuestionItem } from '@/lib/server/question-service';

export interface UnitEditorViewProps {
  unit: TeacherUnitDetail;
  canEdit: boolean;
  questionsByActivity?: Record<string, TeacherQuestionItem[]>;
}

const KIND_BADGES: Record<TeacherActivityItem['kind'], string> = {
  MAT: 'Materi',
  EX: 'Contoh',
  VID: 'Video',
  QUIZ: 'Latihan soal',
  REF: 'Refleksi',
};

export function UnitEditorView({ unit, canEdit, questionsByActivity = {} }: UnitEditorViewProps) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  // Unit metadata state
  const [code, setCode] = useState(unit.code);
  const [grade, setGrade] = useState<10 | 11 | 12>(unit.grade);
  const [title, setTitle] = useState(unit.title);
  const [summary, setSummary] = useState(unit.summary);
  const [objectivesText, setObjectivesText] = useState(unit.learningObjectives.join('\n'));
  const [estMinutes, setEstMinutes] = useState(String(unit.estMinutes));
  const [isPublic, setIsPublic] = useState(unit.isPublic);
  const [yearLabel, setYearLabel] = useState(unit.yearLabel ? String(unit.yearLabel) : '');
  const [prerequisiteIds, setPrerequisiteIds] = useState<string[]>(unit.prerequisiteIds);

  // Selected activity editor state
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(
    unit.activities.find((a) => a.kind !== 'QUIZ')?.id ?? unit.activities[0]?.id ?? null,
  );
  const selectedActivity =
    unit.activities.find((a) => a.id === selectedActivityId) ?? unit.activities[0] ?? null;

  const [actTitle, setActTitle] = useState(selectedActivity?.title ?? '');
  const [actSubunit, setActSubunit] = useState(selectedActivity?.subunitCode ?? '');
  const [actMinutes, setActMinutes] = useState(String(selectedActivity?.estMinutes ?? 10));
  const [actVideoUrl, setActVideoUrl] = useState(selectedActivity?.videoUrl ?? '');
  const [actContent, setActContent] = useState<ContentDocument>(
    selectedActivity?.contentJson ?? createEmptyContentDocument(),
  );

  // New activity form
  const [showNewActivity, setShowNewActivity] = useState(false);
  const [newActKind, setNewActKind] = useState<'MAT' | 'EX' | 'REF' | 'VID'>('MAT');
  const [newActTitle, setNewActTitle] = useState('');
  const [newActMinutes, setNewActMinutes] = useState('10');
  const [newActVideoUrl, setNewActVideoUrl] = useState('');

  // Dialogs & autosave
  const [confirmPublishUnit, setConfirmPublishUnit] = useState(false);
  const [activityToDelete, setActivityToDelete] = useState<TeacherActivityItem | null>(null);
  const [previewActivity, setPreviewActivity] = useState<TeacherActivityItem | null>(null);
  const [autosaveState, setAutosaveState] = useState<'idle' | 'dirty' | 'saving' | 'saved'>('idle');
  const lastSavedSnapshotRef = useRef<string>(
    JSON.stringify({
      id: selectedActivity?.id ?? '',
      title: selectedActivity?.title ?? '',
      subunit: selectedActivity?.subunitCode ?? '',
      minutes: String(selectedActivity?.estMinutes ?? 10),
      videoUrl: selectedActivity?.videoUrl ?? '',
      content: selectedActivity?.contentJson ?? createEmptyContentDocument(),
    }),
  );

  function selectActivityForEditing(act: TeacherActivityItem) {
    const nextContent = act.contentJson ?? createEmptyContentDocument();
    const nextSub = act.subunitCode ?? '';
    const nextMin = String(act.estMinutes);
    const nextVid = act.videoUrl ?? '';
    setSelectedActivityId(act.id);
    setActTitle(act.title);
    setActSubunit(nextSub);
    setActMinutes(nextMin);
    setActVideoUrl(nextVid);
    setActContent(nextContent);
    setAutosaveState('idle');
    lastSavedSnapshotRef.current = JSON.stringify({
      id: act.id,
      title: act.title,
      subunit: nextSub,
      minutes: nextMin,
      videoUrl: nextVid,
      content: nextContent,
    });
  }

  useEffect(() => {
    if (!canEdit || !selectedActivity || selectedActivity.kind === 'QUIZ') return;
    if (actTitle.trim().length < 2) return;

    const snapshot = JSON.stringify({
      id: selectedActivity.id,
      title: actTitle,
      subunit: actSubunit,
      minutes: actMinutes,
      videoUrl: actVideoUrl,
      content: actContent,
    });

    if (snapshot === lastSavedSnapshotRef.current) return;

    setAutosaveState('dirty');
    const targetId = selectedActivity.id;
    const isVideo = selectedActivity.kind === 'VID';
    const timer = window.setTimeout(async () => {
      setAutosaveState('saving');
      const res = await updateActivityAction(unit.id, {
        activityId: targetId,
        title: actTitle.trim(),
        subunitCode: actSubunit.trim() || null,
        estMinutes: Math.max(1, Number(actMinutes) || 10),
        contentJson: isVideo ? null : actContent,
        videoUrl: isVideo ? actVideoUrl : null,
      });
      if (res.ok) {
        lastSavedSnapshotRef.current = snapshot;
        setAutosaveState('saved');
      } else {
        setAutosaveState('dirty');
      }
    }, 1800);

    return () => window.clearTimeout(timer);
  }, [
    canEdit,
    selectedActivity,
    unit.id,
    actTitle,
    actSubunit,
    actMinutes,
    actVideoUrl,
    actContent,
  ]);

  function togglePrerequisite(reqId: string) {
    setPrerequisiteIds((prev) =>
      prev.includes(reqId) ? prev.filter((id) => id !== reqId) : [...prev, reqId],
    );
  }

  function handleSaveUnit(event: React.FormEvent) {
    event.preventDefault();
    setFeedback(null);
    const objectives = objectivesText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    startTransition(async () => {
      const res = await updateUnitAction({
        unitId: unit.id,
        code,
        grade,
        track: unit.track,
        title,
        summary,
        learningObjectives: objectives,
        estMinutes: Math.max(5, Number(estMinutes) || 30),
        isPublic,
        yearLabel: yearLabel.trim() ? Number(yearLabel) : null,
        prerequisiteIds,
      });

      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }

      setFeedback({
        ok: true,
        text: res.resetToDraft
          ? 'Perubahan unit disimpan. Karena isi unit berubah, status dikembalikan ke Konsep.'
          : 'Perubahan unit disimpan.',
      });
      router.refresh();
    });
  }

  function handleUnitStatus(nextStatus: ContentStatus) {
    setFeedback(null);
    startTransition(async () => {
      const res = await transitionUnitStatusAction(unit.id, nextStatus);
      setConfirmPublishUnit(false);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error ?? APP_COPY.errors.unexpected });
        return;
      }
      setFeedback({
        ok: true,
        text:
          nextStatus === 'published'
            ? 'Unit terbit.'
            : nextStatus === 'verified'
              ? 'Unit ditandai Sudah diperiksa.'
              : 'Unit dikembalikan ke Konsep.',
      });
      router.refresh();
    });
  }

  function handleCreateActivity(event: React.FormEvent) {
    event.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await createActivityAction({
        unitId: unit.id,
        kind: newActKind,
        title: newActTitle,
        estMinutes: Math.max(1, Number(newActMinutes) || 10),
        videoUrl: newActKind === 'VID' ? newActVideoUrl : null,
      });

      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }

      setShowNewActivity(false);
      setNewActTitle('');
      setNewActVideoUrl('');
      setFeedback({ ok: true, text: 'Aktivitas baru ditambahkan sebagai Konsep.' });
      router.refresh();
    });
  }

  function handleSaveSelectedActivity(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedActivity) return;
    setFeedback(null);

    startTransition(async () => {
      const res = await updateActivityAction(unit.id, {
        activityId: selectedActivity.id,
        title: actTitle,
        subunitCode: actSubunit.trim() || null,
        estMinutes: Math.max(1, Number(actMinutes) || 10),
        contentJson: selectedActivity.kind === 'VID' ? null : actContent,
        videoUrl: selectedActivity.kind === 'VID' ? actVideoUrl : null,
      });

      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }

      setFeedback({
        ok: true,
        text: res.resetToDraft
          ? 'Isi aktivitas disimpan. Status aktivitas dikembalikan ke Konsep agar diperiksa ulang.'
          : 'Aktivitas disimpan.',
      });
      router.refresh();
    });
  }

  function handleActivityStatus(activityId: string, nextStatus: ContentStatus) {
    setFeedback(null);
    startTransition(async () => {
      const res = await transitionActivityStatusAction(unit.id, activityId, nextStatus);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error ?? APP_COPY.errors.unexpected });
        return;
      }
      setFeedback({
        ok: true,
        text:
          nextStatus === 'published'
            ? 'Aktivitas terbit.'
            : nextStatus === 'verified'
              ? 'Aktivitas ditandai Sudah diperiksa.'
              : 'Aktivitas dikembalikan ke Konsep.',
      });
      router.refresh();
    });
  }

  function handleReorderActivity(activityId: string, direction: 'up' | 'down') {
    setFeedback(null);
    startTransition(async () => {
      const res = await reorderActivityAction(unit.id, activityId, direction);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error ?? APP_COPY.errors.unexpected });
      } else {
        router.refresh();
      }
    });
  }

  function handleDuplicateActivity(act: TeacherActivityItem) {
    setFeedback(null);
    startTransition(async () => {
      const res = await duplicateActivityAction(unit.id, act.id);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setFeedback({ ok: true, text: `Aktivitas "${act.title}" diduplikasi.` });
      router.refresh();
    });
  }

  function handleConfirmDeleteActivity() {
    if (!activityToDelete) return;
    const target = activityToDelete;
    setFeedback(null);
    startTransition(async () => {
      const res = await deleteActivityAction(unit.id, target.id);
      setActivityToDelete(null);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error ?? APP_COPY.errors.unexpected });
        return;
      }
      setFeedback({ ok: true, text: `Aktivitas "${target.title}" dihapus.` });
      router.refresh();
    });
  }

  const otherUnits = unit.allUnitsSummary.filter((u) => u.id !== unit.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/guru/konten"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
        >
          <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>Kembali ke daftar unit</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit && (
            <>
              <a
                href={`/api/ekspor/konten?format=xlsx&unitId=${unit.id}`}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
              >
                <Download size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Ekspor XLSX</span>
              </a>
              <a
                href={`/api/ekspor/konten?format=csv&unitId=${unit.id}`}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
              >
                <Download size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Ekspor CSV</span>
              </a>
            </>
          )}

          {unit.status === 'published' && unit.isPublic && (
            <Link
              href={`/unit/${unit.code}`}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border border-[var(--forest)] bg-[var(--forest-soft)] px-3.5 text-sm font-semibold text-[var(--forest)]"
            >
              <Globe size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Buka halaman publik</span>
            </Link>
          )}
        </div>
      </div>

      {!canEdit && (
        <StatusBanner tone="info" title="Mode baca saja">
          {APP_COPY.contentCms.readOnlyBanner}
        </StatusBanner>
      )}

      {feedback && <StatusBanner tone={feedback.ok ? 'ok' : 'bad'}>{feedback.text}</StatusBanner>}

      {/* Bilah Status Unit */}
      <section
        aria-label="Status penerbitan unit"
        className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5"
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <ContentStatusChip status={unit.status} />
            <span className="tabular-nums text-sm font-semibold text-[var(--ink-muted)]">
              {unit.code} · Kelas {unit.grade}
            </span>
          </div>
          {unit.verifiedAt && (
            <p className="text-xs text-[var(--ink-muted)]">
              Diperiksa oleh {unit.verifiedByName || 'Guru'} pada {unit.verifiedAt.slice(0, 10)}
            </p>
          )}
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            {unit.status === 'draft' && (
              <Button
                type="button"
                variant="secondary"
                disabled={isPending}
                onClick={() => handleUnitStatus('verified')}
              >
                <CheckCircle2 size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>{APP_COPY.contentCms.actions.verify}</span>
              </Button>
            )}

            {unit.status === 'verified' && (
              <Button
                type="button"
                variant="primary"
                disabled={isPending}
                onClick={() => setConfirmPublishUnit(true)}
              >
                <Globe size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>{APP_COPY.contentCms.actions.publish}</span>
              </Button>
            )}

            {unit.status !== 'draft' && (
              <Button
                type="button"
                variant="tertiary"
                disabled={isPending}
                onClick={() => handleUnitStatus('draft')}
              >
                <RotateCcw size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>{APP_COPY.contentCms.actions.revertDraft}</span>
              </Button>
            )}
          </div>
        )}
      </section>

      {/* Detail & Prasyarat Unit */}
      <form
        onSubmit={handleSaveUnit}
        className="space-y-5 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5"
      >
        <h2 className="font-display text-xl font-bold text-[var(--ink)]">
          Identitas & prasyarat unit
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <TextField
            id="edit-unit-code"
            label="Kode unit"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            disabled={!canEdit}
            required
          />

          <div className="space-y-1.5">
            <label
              htmlFor="edit-unit-grade"
              className="block text-sm font-semibold text-[var(--ink)]"
            >
              Kelas
            </label>
            <select
              id="edit-unit-grade"
              value={grade}
              disabled={!canEdit}
              onChange={(e) => setGrade(Number(e.target.value) as 10 | 11 | 12)}
              className="min-h-[48px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-base text-[var(--ink)]"
            >
              <option value={10}>Kelas X</option>
              <option value={11}>Kelas XI</option>
              <option value={12}>Kelas XII</option>
            </select>
          </div>

          <TextField
            id="edit-unit-minutes"
            label="Estimasi menit"
            type="number"
            min={5}
            max={600}
            value={estMinutes}
            onChange={(e) => setEstMinutes(e.target.value)}
            disabled={!canEdit}
            required
          />

          <TextField
            id="edit-unit-year"
            label="Label tahun (opsional)"
            type="number"
            min={2020}
            max={2100}
            value={yearLabel}
            onChange={(e) => setYearLabel(e.target.value)}
            disabled={!canEdit}
            placeholder="Mis. 2026"
          />
        </div>

        <TextField
          id="edit-unit-title"
          label="Judul unit"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          disabled={!canEdit}
          required
        />

        <div className="space-y-1.5">
          <label
            htmlFor="edit-unit-summary"
            className="block text-sm font-semibold text-[var(--ink)]"
          >
            Ringkasan unit
          </label>
          <textarea
            id="edit-unit-summary"
            rows={2}
            disabled={!canEdit}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            className="w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-base text-[var(--ink)]"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="edit-unit-objectives"
            className="block text-sm font-semibold text-[var(--ink)]"
          >
            Tujuan pembelajaran (satu tujuan per baris)
          </label>
          <textarea
            id="edit-unit-objectives"
            rows={3}
            disabled={!canEdit}
            value={objectivesText}
            onChange={(e) => setObjectivesText(e.target.value)}
            placeholder="Siswa mampu menjelaskan sifat dasar eksponen..."
            className="w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-base text-[var(--ink)]"
          />
        </div>

        <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm font-medium text-[var(--ink)]">
          <input
            type="checkbox"
            disabled={!canEdit}
            checked={isPublic}
            onChange={(e) => setIsPublic(e.target.checked)}
            className="h-5 w-5 rounded border-[var(--line-strong)]"
          />
          <span>Unit terbuka (materi dapat dibaca tamu publik tanpa akun)</span>
        </label>

        <div className="space-y-2">
          <p className="text-sm font-semibold text-[var(--ink)]">
            Prasyarat lunak (penanda bantu, tidak mengunci)
          </p>
          <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-3">
            {otherUnits.map((item) => {
              const selected = prerequisiteIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!canEdit}
                  onClick={() => togglePrerequisite(item.id)}
                  aria-pressed={selected}
                  className={[
                    'min-h-[44px] rounded-[10px] border px-3 text-xs font-semibold transition-colors duration-120',
                    selected
                      ? 'border-[var(--forest)] bg-[var(--forest-soft)] text-[var(--forest)]'
                      : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)]',
                  ].join(' ')}
                >
                  {item.code} · {item.title}
                </button>
              );
            })}
          </div>
        </div>

        {canEdit && (
          <Button type="submit" loading={isPending} loadingText="Menyimpan...">
            {APP_COPY.contentCms.actions.save}
          </Button>
        )}
      </form>

      {/* Daftar Aktivitas Unit */}
      <section
        aria-labelledby="activities-heading"
        className="space-y-4 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="activities-heading" className="font-display text-xl font-bold text-[var(--ink)]">
            Aktivitas dalam unit ({unit.activities.length})
          </h2>

          {canEdit && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowNewActivity((prev) => !prev)}
            >
              <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Tambah aktivitas</span>
            </Button>
          )}
        </div>

        {showNewActivity && canEdit && (
          <form
            onSubmit={handleCreateActivity}
            className="space-y-3 rounded-[12px] border border-[var(--forest)] bg-[var(--paper)] p-4"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="new-act-kind"
                  className="block text-sm font-semibold text-[var(--ink)]"
                >
                  Jenis
                </label>
                <select
                  id="new-act-kind"
                  value={newActKind}
                  onChange={(e) => setNewActKind(e.target.value as 'MAT' | 'EX' | 'REF' | 'VID')}
                  className="min-h-[48px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-base text-[var(--ink)]"
                >
                  <option value="MAT">Materi (MAT)</option>
                  <option value="EX">Contoh terbimbing (EX)</option>
                  <option value="REF">Refleksi (REF)</option>
                  <option value="VID">Video tautan (VID)</option>
                </select>
              </div>

              <TextField
                id="new-act-title"
                label="Judul aktivitas"
                value={newActTitle}
                onChange={(e) => setNewActTitle(e.target.value)}
                required
              />

              <TextField
                id="new-act-minutes"
                label="Estimasi menit"
                type="number"
                min={1}
                max={240}
                value={newActMinutes}
                onChange={(e) => setNewActMinutes(e.target.value)}
                required
              />
            </div>

            {newActKind === 'VID' && (
              <TextField
                id="new-act-video"
                label="URL Video (HTTPS)"
                value={newActVideoUrl}
                onChange={(e) => setNewActVideoUrl(e.target.value)}
                placeholder="https://..."
              />
            )}

            <div className="flex flex-wrap gap-2">
              <Button type="submit" loading={isPending}>
                Simpan aktivitas
              </Button>
              <Button type="button" variant="secondary" onClick={() => setShowNewActivity(false)}>
                Batal
              </Button>
            </div>
          </form>
        )}

        <div className="space-y-2.5">
          {unit.activities.map((act, idx) => {
            const isSelected = selectedActivity?.id === act.id;
            const quizNeedsAutoQuestion = act.kind === 'QUIZ' && act.automaticQuestions < 1;

            return (
              <div
                key={act.id}
                className={[
                  'flex flex-col gap-3 rounded-[14px] border p-4 sm:flex-row sm:items-center sm:justify-between',
                  isSelected
                    ? 'border-[var(--forest)] bg-[var(--forest-soft)]/50'
                    : 'border-[var(--line)] bg-[var(--paper)]',
                ].join(' ')}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-[var(--line)] bg-[var(--surface)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink)]">
                      {KIND_BADGES[act.kind]}
                      {act.level ? ` · ${act.level}` : ''}
                    </span>
                    <ContentStatusChip status={act.status} />
                  </div>

                  <p className="font-display text-base font-bold text-[var(--ink)]">{act.title}</p>

                  {act.kind === 'QUIZ' && (
                    <p className="text-xs text-[var(--ink-muted)]">
                      {act.automaticQuestions} soal otomatis · {act.essayQuestions} uraian
                      {quizNeedsAutoQuestion
                        ? ' — wajib minimal 1 soal otomatis sebelum diperiksa/terbit.'
                        : ''}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => selectActivityForEditing(act)}
                    className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
                  >
                    {act.kind === 'QUIZ' ? 'Detail' : canEdit ? 'Sunting isi' : 'Lihat isi'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setPreviewActivity(act)}
                    aria-label={`Pratinjau ${act.title}`}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
                  >
                    <Eye size={14} strokeWidth={1.75} aria-hidden="true" />
                    <span>Pratinjau</span>
                  </button>

                  {canEdit && (
                    <>
                      {act.status === 'draft' && (
                        <button
                          type="button"
                          disabled={isPending || quizNeedsAutoQuestion}
                          onClick={() => handleActivityStatus(act.id, 'verified')}
                          title={
                            quizNeedsAutoQuestion
                              ? 'Tambahkan minimal 1 soal otomatis dulu'
                              : undefined
                          }
                          className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[var(--forest)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--forest)] disabled:opacity-45"
                        >
                          Periksa
                        </button>
                      )}
                      {act.status === 'verified' && (
                        <button
                          type="button"
                          disabled={isPending || quizNeedsAutoQuestion}
                          onClick={() => handleActivityStatus(act.id, 'published')}
                          className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[var(--forest)] bg-[var(--forest)] px-3 text-xs font-semibold text-[var(--on-forest)] disabled:opacity-45"
                        >
                          Terbitkan
                        </button>
                      )}
                      {act.status !== 'draft' && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleActivityStatus(act.id, 'draft')}
                          className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink-muted)]"
                        >
                          Ke Konsep
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleReorderActivity(act.id, 'up')}
                        disabled={isPending || idx === 0}
                        aria-label={`Naikkan ${act.title}`}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--line)] bg-[var(--surface)] disabled:opacity-40"
                      >
                        <ArrowUp size={15} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReorderActivity(act.id, 'down')}
                        disabled={isPending || idx === unit.activities.length - 1}
                        aria-label={`Turunkan ${act.title}`}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--line)] bg-[var(--surface)] disabled:opacity-40"
                      >
                        <ArrowDown size={15} strokeWidth={1.75} aria-hidden="true" />
                      </button>

                      {act.kind !== 'QUIZ' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDuplicateActivity(act)}
                            disabled={isPending}
                            aria-label={`Duplikasi ${act.title}`}
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--line)] bg-[var(--surface)]"
                          >
                            <Copy size={15} strokeWidth={1.75} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setActivityToDelete(act)}
                            disabled={isPending}
                            aria-label={`Hapus ${act.title}`}
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)]"
                          >
                            <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Editor Isi Aktivitas Terpilih */}
      {selectedActivity && selectedActivity.kind !== 'QUIZ' && (
        <form
          onSubmit={handleSaveSelectedActivity}
          className="space-y-4 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-3">
            <div>
              <h2 className="font-display text-xl font-bold text-[var(--ink)]">
                Penyuntingan {KIND_BADGES[selectedActivity.kind]}
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Susun blok materi dan rumus visual tanpa menulis kode LaTeX.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {canEdit && autosaveState !== 'idle' && (
                <span className="rounded-full border border-[var(--line)] bg-[var(--paper)] px-3 py-1 text-xs font-semibold text-[var(--ink-muted)]">
                  {autosaveState === 'saving'
                    ? 'Menyimpan otomatis...'
                    : autosaveState === 'saved'
                      ? 'Tersimpan otomatis'
                      : 'Perubahan belum disimpan'}
                </span>
              )}
              <Button
                type="button"
                variant="secondary"
                onClick={() =>
                  setPreviewActivity({
                    ...selectedActivity,
                    title: actTitle,
                    estMinutes: Math.max(1, Number(actMinutes) || 10),
                    contentJson: actContent,
                    videoUrl: actVideoUrl || null,
                  })
                }
              >
                <Eye size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>{APP_COPY.contentCms.actions.preview}</span>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <TextField
              id="edit-act-title"
              label="Judul aktivitas"
              value={actTitle}
              onChange={(e) => setActTitle(e.target.value)}
              disabled={!canEdit}
              required
            />
            <TextField
              id="edit-act-subunit"
              label="Kode subtopik (opsional)"
              value={actSubunit}
              onChange={(e) => setActSubunit(e.target.value)}
              disabled={!canEdit}
              placeholder="Mis. X-02.01"
            />
            <TextField
              id="edit-act-minutes"
              label="Estimasi menit"
              type="number"
              min={1}
              max={240}
              value={actMinutes}
              onChange={(e) => setActMinutes(e.target.value)}
              disabled={!canEdit}
              required
            />
          </div>

          {selectedActivity.kind === 'VID' ? (
            <TextField
              id="edit-act-video-url"
              label="URL Video Pembelajaran (HTTPS)"
              value={actVideoUrl}
              onChange={(e) => setActVideoUrl(e.target.value)}
              disabled={!canEdit}
              placeholder="https://..."
            />
          ) : (
            <LazyContentEditor
              key={`activity-editor-${selectedActivity.id}`}
              value={actContent}
              onChange={setActContent}
              disabled={!canEdit}
              mode="activity"
              ariaLabel={`Penyunting isi ${selectedActivity.title}`}
            />
          )}

          {canEdit && (
            <div className="pt-2">
              <Button type="submit" loading={isPending} loadingText="Menyimpan...">
                Simpan isi aktivitas
              </Button>
            </div>
          )}
        </form>
      )}

      {/* Bank Soal & Editor Soal (G7) untuk Aktivitas QUIZ */}
      {selectedActivity && selectedActivity.kind === 'QUIZ' && (
        <QuizQuestionsManager
          unitId={unit.id}
          activity={selectedActivity}
          questions={questionsByActivity[selectedActivity.id] ?? []}
          canEdit={canEdit}
          onPreviewQuiz={() => setPreviewActivity(selectedActivity)}
        />
      )}

      <StudentPreviewModal
        open={Boolean(previewActivity)}
        unitCode={unit.code}
        unitTitle={unit.title}
        activity={previewActivity}
        questions={
          previewActivity && previewActivity.kind === 'QUIZ'
            ? (questionsByActivity[previewActivity.id] ?? [])
            : []
        }
        onClose={() => setPreviewActivity(null)}
      />

      <ConfirmDialog
        open={confirmPublishUnit}
        title={APP_COPY.contentCms.publishDialogTitle}
        description={APP_COPY.contentCms.publishDialogDescription}
        confirmLabel={APP_COPY.contentCms.actions.publish}
        destructive={false}
        loading={isPending}
        onConfirm={() => handleUnitStatus('published')}
        onCancel={() => setConfirmPublishUnit(false)}
      />

      <ConfirmDialog
        open={Boolean(activityToDelete)}
        title={APP_COPY.contentCms.deleteActivityTitle}
        description={
          activityToDelete
            ? `Aktivitas "${activityToDelete.title}" akan dihapus dari unit ini.`
            : APP_COPY.contentCms.deleteActivityDescription
        }
        confirmLabel={APP_COPY.contentCms.actions.delete}
        loading={isPending}
        onConfirm={handleConfirmDeleteActivity}
        onCancel={() => setActivityToDelete(null)}
      />
    </div>
  );
}
