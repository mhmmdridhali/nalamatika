'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  Globe,
  GripVertical,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { LazyContentEditor } from '@/components/editor/lazy-content-editor';
import { QuizQuestionsManager } from '@/components/teacher/quiz-questions-manager';
import { StudentPreviewModal } from '@/components/teacher/student-preview-modal';
import { useSortableList } from '@/components/teacher/use-sortable-list';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ContentStatusChip } from '@/components/ui/content-status-chip';
import { Modal } from '@/components/ui/modal';
import { SideDrawer } from '@/components/ui/side-drawer';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast-provider';
import {
  bulkTransitionActivitiesAction,
  createActivityAction,
  deleteActivityAction,
  duplicateActivityAction,
  reorderActivitiesByIdsAction,
  transitionActivityStatusAction,
  transitionUnitStatusAction,
  updateActivityAction,
  updateUnitAction,
} from '@/lib/actions/content';
import { APP_COPY } from '@/lib/config/copy';
import { createEmptyContentDocument, type ContentDocument } from '@/lib/content/schema';
import type { ContentStatus } from '@/lib/content/status';
import { MASTERY_LEVEL_META } from '@/lib/mastery/rules';
import type { TeacherActivityItem, TeacherUnitDetail } from '@/lib/server/content-service';
import type { TeacherQuestionItem } from '@/lib/server/question-service';

export interface UnitEditorViewProps {
  unit: TeacherUnitDetail;
  canEdit: boolean;
  questionsByActivity?: Record<string, TeacherQuestionItem[]>;
}

type UnitEditorTab = 'activities' | 'metadata';

const KIND_BADGES: Record<TeacherActivityItem['kind'], string> = {
  MAT: 'Materi',
  EX: 'Contoh',
  VID: 'Video',
  QUIZ: 'Latihan soal',
  REF: 'Refleksi',
};

export function UnitEditorView({ unit, canEdit, questionsByActivity = {} }: UnitEditorViewProps) {
  const router = useRouter();
  const { toast, scheduleUndoableAction } = useToast();
  const [activeTab, setActiveTab] = useState<UnitEditorTab>('activities');
  const [isPending, startTransition] = useTransition();

  // Metadata Bab state (Tab 2)
  const [code, setCode] = useState(unit.code);
  const [grade, setGrade] = useState<10 | 11 | 12>(unit.grade);
  const [title, setTitle] = useState(unit.title);
  const [summary, setSummary] = useState(unit.summary);
  const [objectivesText, setObjectivesText] = useState(unit.learningObjectives.join('\n'));
  const [estMinutes, setEstMinutes] = useState(String(unit.estMinutes));
  const [isPublic, setIsPublic] = useState(unit.isPublic);
  const [yearLabel, setYearLabel] = useState(unit.yearLabel ? String(unit.yearLabel) : '');
  const [prerequisiteIds, setPrerequisiteIds] = useState<string[]>(unit.prerequisiteIds);

  // Daftar aktivitas + optimistik reorder + undo delete
  const [hiddenActivityIds, setHiddenActivityIds] = useState<string[]>([]);
  const [selectedActivityIds, setSelectedActivityIds] = useState<string[]>([]);
  const baseOrderSignature = useMemo(
    () => unit.activities.map((a) => `${a.id}:${a.sortOrder}`).join('|'),
    [unit.activities],
  );
  const [orderOverride, setOrderOverride] = useState<{
    baseSignature: string;
    ids: string[];
  } | null>(null);

  const orderedActivities = useMemo(() => {
    const visible = unit.activities.filter((a) => !hiddenActivityIds.includes(a.id));
    if (!orderOverride || orderOverride.baseSignature !== baseOrderSignature) {
      return visible;
    }
    const rank = new Map(orderOverride.ids.map((id, idx) => [id, idx]));
    return [...visible].sort((a, b) => {
      const ra = rank.get(a.id) ?? Number.MAX_SAFE_INTEGER;
      const rb = rank.get(b.id) ?? Number.MAX_SAFE_INTEGER;
      return ra - rb;
    });
  }, [unit.activities, hiddenActivityIds, orderOverride, baseOrderSignature]);

  // SideDrawer Editor Aktivitas (pisahkan drawerOpen dengan editingActivity agar animasi slide-out mulus)
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<TeacherActivityItem | null>(null);
  const [actTitle, setActTitle] = useState('');
  const [actSubunit, setActSubunit] = useState('');
  const [actMinutes, setActMinutes] = useState('10');
  const [actVideoUrl, setActVideoUrl] = useState('');
  const [actContent, setActContent] = useState<ContentDocument>(createEmptyContentDocument());
  const [autosaveState, setAutosaveState] = useState<'idle' | 'dirty' | 'saving' | 'saved'>('idle');
  const lastSavedSnapshotRef = useRef<string>('');

  // Modal Tambah Aktivitas
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newActKind, setNewActKind] = useState<'MAT' | 'EX' | 'REF' | 'VID'>('MAT');
  const [newActTitle, setNewActTitle] = useState('');
  const [newActMinutes, setNewActMinutes] = useState('10');
  const [newActVideoUrl, setNewActVideoUrl] = useState('');
  const [newActError, setNewActError] = useState<string | null>(null);

  // Dialog konfirmasi & pratinjau
  const [confirmPublishUnit, setConfirmPublishUnit] = useState(false);
  const [activityToDelete, setActivityToDelete] = useState<TeacherActivityItem | null>(null);
  const [previewActivity, setPreviewActivity] = useState<TeacherActivityItem | null>(null);

  const liveEditingActivity = useMemo(() => {
    if (!editingActivity) return null;
    return unit.activities.find((a) => a.id === editingActivity.id) ?? editingActivity;
  }, [editingActivity, unit.activities]);

  function openActivityDrawer(act: TeacherActivityItem) {
    const nextContent = act.contentJson ?? createEmptyContentDocument();
    const nextSub = act.subunitCode ?? '';
    const nextMin = String(act.estMinutes);
    const nextVid = act.videoUrl ?? '';
    setEditingActivity(act);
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
    setDrawerOpen(true);
  }

  useEffect(() => {
    if (!drawerOpen || !canEdit || !liveEditingActivity || liveEditingActivity.kind === 'QUIZ') {
      return;
    }
    if (actTitle.trim().length < 2) return;

    const snapshot = JSON.stringify({
      id: liveEditingActivity.id,
      title: actTitle,
      subunit: actSubunit,
      minutes: actMinutes,
      videoUrl: actVideoUrl,
      content: actContent,
    });

    if (snapshot === lastSavedSnapshotRef.current) return;

    setAutosaveState('dirty');
    const targetId = liveEditingActivity.id;
    const isVideo = liveEditingActivity.kind === 'VID';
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
    drawerOpen,
    canEdit,
    liveEditingActivity,
    unit.id,
    actTitle,
    actSubunit,
    actMinutes,
    actVideoUrl,
    actContent,
  ]);

  const handleCommitActivityReorder = useCallback(
    async (_reorderedItems: TeacherActivityItem[], orderedIds: string[]) => {
      setOrderOverride({ baseSignature: baseOrderSignature, ids: orderedIds });
      const res = await reorderActivitiesByIdsAction(unit.id, orderedIds);
      if (!res.ok) {
        setOrderOverride(null);
        toast({
          title: 'Gagal menyimpan urutan aktivitas',
          description: res.error ?? APP_COPY.errors.unexpected,
          tone: 'error',
        });
        return;
      }
      toast({ title: 'Urutan aktivitas diperbarui', tone: 'success' });
      router.refresh();
    },
    [baseOrderSignature, unit.id, router, toast],
  );

  const { draggingId, overId, getHandleProps } = useSortableList({
    groupId: `unit-activities-${unit.id}`,
    items: orderedActivities,
    getId: (a) => a.id,
    disabled: !canEdit || isPending,
    onCommitOrder: handleCommitActivityReorder,
  });

  function togglePrerequisite(reqId: string) {
    setPrerequisiteIds((prev) =>
      prev.includes(reqId) ? prev.filter((id) => id !== reqId) : [...prev, reqId],
    );
  }

  function handleSaveUnit(event: React.FormEvent) {
    event.preventDefault();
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
        toast({ title: 'Gagal menyimpan bab', description: res.error, tone: 'error' });
        return;
      }

      toast({
        title: 'Identitas bab disimpan',
        description: res.resetToDraft
          ? 'Karena isi bab berubah, status dikembalikan ke Konsep untuk diperiksa ulang.'
          : undefined,
        tone: 'success',
      });
      router.refresh();
    });
  }

  function handleUnitStatus(nextStatus: ContentStatus) {
    startTransition(async () => {
      const res = await transitionUnitStatusAction(unit.id, nextStatus);
      setConfirmPublishUnit(false);
      if (!res.ok) {
        toast({
          title: 'Gagal memperbarui status bab',
          description: res.error ?? APP_COPY.errors.unexpected,
          tone: 'error',
        });
        return;
      }
      const label = APP_COPY.contentCms.statusLabels[nextStatus];
      toast({ title: `Status bab diubah menjadi ${label}`, tone: 'success' });
      router.refresh();
    });
  }

  function handleCreateActivity(event: React.FormEvent) {
    event.preventDefault();
    setNewActError(null);
    startTransition(async () => {
      const res = await createActivityAction({
        unitId: unit.id,
        kind: newActKind,
        title: newActTitle,
        estMinutes: Math.max(1, Number(newActMinutes) || 10),
        videoUrl: newActKind === 'VID' ? newActVideoUrl : null,
      });

      if (!res.ok) {
        setNewActError(res.error);
        return;
      }

      setNewModalOpen(false);
      setNewActTitle('');
      setNewActVideoUrl('');
      toast({ title: 'Aktivitas baru ditambahkan sebagai Konsep', tone: 'success' });
      router.refresh();
    });
  }

  function handleSaveDrawerActivity(event: React.FormEvent) {
    event.preventDefault();
    if (!liveEditingActivity) return;

    startTransition(async () => {
      const res = await updateActivityAction(unit.id, {
        activityId: liveEditingActivity.id,
        title: actTitle,
        subunitCode: actSubunit.trim() || null,
        estMinutes: Math.max(1, Number(actMinutes) || 10),
        contentJson: liveEditingActivity.kind === 'VID' ? null : actContent,
        videoUrl: liveEditingActivity.kind === 'VID' ? actVideoUrl : null,
      });

      if (!res.ok) {
        toast({ title: 'Gagal menyimpan aktivitas', description: res.error, tone: 'error' });
        return;
      }

      lastSavedSnapshotRef.current = JSON.stringify({
        id: liveEditingActivity.id,
        title: actTitle,
        subunit: actSubunit,
        minutes: actMinutes,
        videoUrl: actVideoUrl,
        content: actContent,
      });
      setAutosaveState('saved');
      toast({
        title: 'Isi aktivitas disimpan',
        description: res.resetToDraft
          ? 'Status aktivitas dikembalikan ke Konsep karena isinya berubah.'
          : undefined,
        tone: 'success',
      });
      router.refresh();
    });
  }

  function handleActivityStatus(activityId: string, nextStatus: ContentStatus) {
    startTransition(async () => {
      const res = await transitionActivityStatusAction(unit.id, activityId, nextStatus);
      if (!res.ok) {
        toast({
          title: 'Gagal mengubah status aktivitas',
          description: res.error ?? APP_COPY.errors.unexpected,
          tone: 'error',
        });
        return;
      }
      const label = APP_COPY.contentCms.statusLabels[nextStatus];
      toast({ title: `Status aktivitas diubah menjadi ${label}`, tone: 'success' });
      router.refresh();
    });
  }

  function handleBulkActivityStatus(nextStatus: ContentStatus) {
    if (selectedActivityIds.length === 0) return;
    startTransition(async () => {
      const res = await bulkTransitionActivitiesAction(unit.id, selectedActivityIds, nextStatus);
      if (!res.ok) {
        toast({ title: 'Gagal mengubah status massal', description: res.error, tone: 'error' });
        return;
      }
      const label = APP_COPY.contentCms.statusLabels[nextStatus];
      toast({
        title: `${res.updatedCount} aktivitas diubah ke ${label}`,
        description: res.skippedCount > 0 ? `${res.skippedCount} aktivitas dilewati.` : undefined,
        tone: res.updatedCount > 0 ? 'success' : 'warning',
      });
      setSelectedActivityIds([]);
      router.refresh();
    });
  }

  function handleDuplicateActivity(act: TeacherActivityItem) {
    startTransition(async () => {
      const res = await duplicateActivityAction(unit.id, act.id);
      if (!res.ok) {
        toast({ title: 'Gagal menduplikasi aktivitas', description: res.error, tone: 'error' });
        return;
      }
      toast({ title: `Aktivitas "${act.title}" diduplikasi`, tone: 'success' });
      router.refresh();
    });
  }

  function handleConfirmDeleteActivity() {
    if (!activityToDelete) return;
    const target = activityToDelete;
    setActivityToDelete(null);
    setHiddenActivityIds((prev) => [...prev, target.id]);
    setSelectedActivityIds((prev) => prev.filter((id) => id !== target.id));
    if (liveEditingActivity?.id === target.id) {
      setDrawerOpen(false);
    }

    scheduleUndoableAction({
      label: `Aktivitas "${target.title}" dihapus`,
      description: 'Aktivitas akan dihapus permanen dalam 5 detik.',
      onUndo: () => {
        setHiddenActivityIds((prev) => prev.filter((id) => id !== target.id));
      },
      onCommit: async () => {
        const res = await deleteActivityAction(unit.id, target.id);
        if (!res.ok) {
          setHiddenActivityIds((prev) => prev.filter((id) => id !== target.id));
          toast({
            title: 'Gagal menghapus aktivitas',
            description: res.error ?? APP_COPY.errors.unexpected,
            tone: 'error',
          });
          return;
        }
        router.refresh();
      },
    });
  }

  const allSelected =
    orderedActivities.length > 0 &&
    orderedActivities.every((a) => selectedActivityIds.includes(a.id));

  function toggleSelectAllActivities() {
    if (allSelected) {
      setSelectedActivityIds([]);
    } else {
      setSelectedActivityIds(orderedActivities.map((a) => a.id));
    }
  }

  const otherUnits = unit.allUnitsSummary.filter((u) => u.id !== unit.id);

  return (
    <div className="space-y-5">
      {/* Bilah navigasi atas */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/guru/konten"
          className="inline-flex min-h-[42px] items-center gap-2 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--surface-soft)]"
        >
          <ArrowLeft size={16} strokeWidth={1.8} aria-hidden="true" />
          <span>Daftar bab</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit && (
            <a
              href={`/api/ekspor/konten?format=xlsx&unitId=${unit.id}`}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--surface-soft)]"
            >
              <Download size={16} strokeWidth={1.8} aria-hidden="true" />
              <span>Ekspor Excel (.xlsx)</span>
            </a>
          )}

          {unit.status === 'published' && unit.isPublic && (
            <Link
              href={`/unit/${unit.code}`}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-[12px] border border-[var(--forest)] bg-[var(--forest-soft)] px-3.5 text-sm font-semibold text-[var(--forest)]"
            >
              <Globe size={16} strokeWidth={1.8} aria-hidden="true" />
              <span>Halaman publik</span>
            </Link>
          )}
        </div>
      </div>

      {!canEdit && (
        <StatusBanner tone="info" title="Mode baca saja">
          {APP_COPY.contentCms.readOnlyBanner}
        </StatusBanner>
      )}

      {/* Bilah Status Bab */}
      <section
        aria-label="Status penerbitan bab"
        className="flex flex-wrap items-center justify-between gap-4 rounded-[18px] border border-[var(--line)] bg-[var(--surface)] px-5 py-4"
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <ContentStatusChip status={unit.status} />
            <span className="tabular-nums text-sm font-semibold text-[var(--ink-muted)]">
              {unit.code} · Kelas {unit.grade === 10 ? 'X' : unit.grade === 11 ? 'XI' : 'XII'} ·{' '}
              {unit.estMinutes} menit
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
                <CheckCircle2 size={16} strokeWidth={1.8} aria-hidden="true" />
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
                <Globe size={16} strokeWidth={1.8} aria-hidden="true" />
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
                <RotateCcw size={15} strokeWidth={1.8} aria-hidden="true" />
                <span>{APP_COPY.contentCms.actions.revertDraft}</span>
              </Button>
            )}
          </div>
        )}
      </section>

      {/* 2 Tab Bersih Editor Bab */}
      <div
        role="tablist"
        aria-label="Bagian penyuntingan bab"
        className="inline-flex flex-wrap gap-1.5 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-1.5"
      >
        {(
          [
            {
              key: 'activities',
              label: `Aktivitas & Bank Soal (${orderedActivities.length})`,
            },
            { key: 'metadata', label: 'Identitas & Prasyarat Bab' },
          ] as const
        ).map((tab) => {
          const selected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveTab(tab.key)}
              className={[
                'relative inline-flex min-h-[42px] items-center rounded-[11px] px-4 py-1.5 text-sm font-semibold transition-colors',
                selected
                  ? 'text-[var(--on-forest)]'
                  : 'text-[var(--ink-muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--ink)]',
              ].join(' ')}
            >
              {selected && (
                <motion.span
                  layoutId="unit-editor-tabs"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-[11px] bg-[var(--forest)]"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Aktivitas & Bank Soal */}
      {activeTab === 'activities' && (
        <section
          aria-labelledby="activities-heading"
          className="space-y-4 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              {canEdit && orderedActivities.length > 0 && (
                <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[10px] border border-[var(--line)] bg-[var(--surface-soft)] px-3 text-xs font-semibold text-[var(--ink)]">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleSelectAllActivities}
                    className="h-4 w-4 rounded accent-[var(--forest)]"
                  />
                  <span>Pilih semua</span>
                </label>
              )}
              <div>
                <h2
                  id="activities-heading"
                  className="font-display text-lg font-bold text-[var(--ink)]"
                >
                  Alur aktivitas dalam bab
                </h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  Seret handle untuk mengatur urutan, atau klik aktivitas untuk menyunting materi /
                  soal di panel kanan.
                </p>
              </div>
            </div>

            {canEdit && (
              <Button type="button" variant="primary" onClick={() => setNewModalOpen(true)}>
                <Plus size={16} strokeWidth={1.9} aria-hidden="true" />
                <span>Tambah aktivitas</span>
              </Button>
            )}
          </div>

          {/* Bilah Bulk Action Aktivitas */}
          {canEdit && selectedActivityIds.length > 0 && (
            <div
              role="region"
              aria-label="Aksi massal aktivitas terpilih"
              className="animate-nala-pop-in flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--forest)] bg-[var(--forest-soft)] px-4 py-2.5"
            >
              <span className="tabular-nums text-sm font-bold text-[var(--forest)]">
                {selectedActivityIds.length} aktivitas dipilih
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleBulkActivityStatus('verified')}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] border border-[var(--forest)] bg-[var(--surface)] px-3 text-xs font-bold text-[var(--forest)]"
                >
                  <CheckCircle2 size={14} strokeWidth={1.8} aria-hidden="true" />
                  <span>Tandai diperiksa</span>
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleBulkActivityStatus('published')}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] bg-[var(--forest)] px-3 text-xs font-bold text-[var(--on-forest)]"
                >
                  <Globe size={14} strokeWidth={1.8} aria-hidden="true" />
                  <span>Terbitkan</span>
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleBulkActivityStatus('draft')}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)]"
                >
                  <RotateCcw size={14} strokeWidth={1.8} aria-hidden="true" />
                  <span>Ke Konsep</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedActivityIds([])}
                  className="inline-flex min-h-[36px] items-center rounded-[10px] px-2.5 text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)]"
                >
                  Batal pilih
                </button>
              </div>
            </div>
          )}

          {orderedActivities.length === 0 ? (
            <div className="rounded-[14px] border border-dashed border-[var(--line-strong)] bg-[var(--surface-soft)] p-6 text-center text-sm text-[var(--ink-muted)]">
              Belum ada aktivitas pada bab ini.
            </div>
          ) : (
            <div className="divide-y divide-[var(--line)] overflow-hidden rounded-[16px] border border-[var(--line)] bg-[var(--surface-soft)]/40">
              {orderedActivities.map((act, idx) => {
                const isSelected = drawerOpen && liveEditingActivity?.id === act.id;
                const isChecked = selectedActivityIds.includes(act.id);
                const quizNeedsAutoQuestion = act.kind === 'QUIZ' && act.automaticQuestions < 1;
                const levelShort = act.level ? MASTERY_LEVEL_META[act.level].shortLabel : null;

                return (
                  <div
                    key={act.id}
                    data-sortable-group={`unit-activities-${unit.id}`}
                    data-sortable-id={act.id}
                    className={[
                      'flex flex-col gap-3 px-4 py-3.5 transition-colors lg:flex-row lg:items-center lg:justify-between',
                      isSelected
                        ? 'bg-[var(--forest-soft)]/70'
                        : isChecked
                          ? 'bg-[var(--forest-soft)]/35'
                          : 'bg-[var(--surface)] hover:bg-[var(--surface-soft)]/70',
                      draggingId === act.id ? 'opacity-60' : '',
                      overId === act.id && draggingId
                        ? 'ring-2 ring-inset ring-[var(--forest)]'
                        : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      {canEdit && (
                        <div className="flex items-center gap-1 pt-0.5">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() =>
                              setSelectedActivityIds((prev) =>
                                prev.includes(act.id)
                                  ? prev.filter((id) => id !== act.id)
                                  : [...prev, act.id],
                              )
                            }
                            aria-label={`Pilih aktivitas ${act.title}`}
                            className="h-4 w-4 rounded accent-[var(--forest)]"
                          />
                          <button
                            {...getHandleProps(act.id, act.title)}
                            className="touch-none inline-flex h-8 w-8 shrink-0 cursor-grab items-center justify-center rounded-[8px] text-[var(--ink-muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--ink)] active:cursor-grabbing"
                          >
                            <GripVertical size={16} strokeWidth={1.8} aria-hidden="true" />
                          </button>
                        </div>
                      )}

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="tabular-nums text-xs font-bold text-[var(--ink-muted)]">
                            #{idx + 1}
                          </span>
                          <span className="rounded-full border border-[var(--line)] bg-[var(--surface-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink)]">
                            {KIND_BADGES[act.kind]}
                            {levelShort ? ` · ${levelShort}` : ''}
                          </span>
                          <ContentStatusChip status={act.status} />
                          <span className="tabular-nums text-xs text-[var(--ink-muted)]">
                            {act.estMinutes} menit
                          </span>
                        </div>

                        <p className="font-display text-base font-bold text-[var(--ink)]">
                          {act.title}
                        </p>

                        {act.kind === 'QUIZ' && (
                          <p className="text-xs text-[var(--ink-muted)]">
                            {act.automaticQuestions} soal otomatis · {act.essayQuestions} uraian
                            {quizNeedsAutoQuestion
                              ? ' — wajib minimal 1 soal otomatis sebelum diperiksa/terbit.'
                              : ''}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openActivityDrawer(act)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] border border-[var(--forest)] bg-[var(--forest-soft)] px-3 text-xs font-bold text-[var(--forest)] transition-colors hover:bg-[var(--forest)] hover:text-[var(--on-forest)]"
                      >
                        <Pencil size={13} strokeWidth={1.8} aria-hidden="true" />
                        <span>
                          {act.kind === 'QUIZ'
                            ? 'Kelola soal'
                            : canEdit
                              ? 'Sunting isi'
                              : 'Lihat isi'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPreviewActivity(act)}
                        aria-label={`Pratinjau ${act.title}`}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--surface-soft)]"
                      >
                        <Eye size={14} strokeWidth={1.8} aria-hidden="true" />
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
                              className="inline-flex min-h-[38px] items-center rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--forest)] disabled:opacity-45"
                            >
                              Periksa
                            </button>
                          )}
                          {act.status === 'verified' && (
                            <button
                              type="button"
                              disabled={isPending || quizNeedsAutoQuestion}
                              onClick={() => handleActivityStatus(act.id, 'published')}
                              className="inline-flex min-h-[38px] items-center rounded-[10px] bg-[var(--forest)] px-2.5 text-xs font-semibold text-[var(--on-forest)] disabled:opacity-45"
                            >
                              Terbitkan
                            </button>
                          )}
                          {act.status !== 'draft' && (
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleActivityStatus(act.id, 'draft')}
                              className="inline-flex min-h-[38px] items-center rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--ink-muted)]"
                            >
                              Ke Konsep
                            </button>
                          )}
                          {act.kind !== 'QUIZ' && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleDuplicateActivity(act)}
                                disabled={isPending}
                                aria-label={`Duplikasi ${act.title}`}
                                className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-[10px] border border-[var(--line)] bg-[var(--surface)]"
                              >
                                <Copy size={14} strokeWidth={1.8} aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setActivityToDelete(act)}
                                disabled={isPending}
                                aria-label={`Hapus ${act.title}`}
                                className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-[10px] border border-[var(--bad)]/40 bg-[var(--bad-soft)] text-[var(--bad)]"
                              >
                                <Trash2 size={14} strokeWidth={1.8} aria-hidden="true" />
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
          )}
        </section>
      )}

      {/* Tab 2: Identitas & Prasyarat Bab */}
      {activeTab === 'metadata' && (
        <form
          onSubmit={handleSaveUnit}
          className="space-y-5 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
        >
          <h2 className="font-display text-lg font-bold text-[var(--ink)]">
            Identitas & prasyarat bab
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <TextField
              id="edit-unit-code"
              label="Kode bab"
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
            label="Judul bab"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={!canEdit}
            required
          />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="edit-unit-summary"
                className="block text-sm font-semibold text-[var(--ink)]"
              >
                Ringkasan bab
              </label>
              <textarea
                id="edit-unit-summary"
                rows={4}
                disabled={!canEdit}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--ink)]"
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
                rows={4}
                disabled={!canEdit}
                value={objectivesText}
                onChange={(e) => setObjectivesText(e.target.value)}
                placeholder="Siswa mampu menjelaskan sifat dasar eksponen..."
                className="w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--ink)]"
              />
            </div>
          </div>

          <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2.5 text-sm font-medium text-[var(--ink)]">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="h-4 w-4 rounded accent-[var(--forest)]"
            />
            <span>Bab terbuka (materi dapat dibaca tamu publik tanpa akun)</span>
          </label>

          <div className="space-y-2">
            <p className="text-sm font-semibold text-[var(--ink)]">
              Prasyarat lunak (penanda bantu, tidak mengunci)
            </p>
            <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto rounded-[12px] border border-[var(--line)] bg-[var(--surface-soft)] p-3">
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
                      'min-h-[38px] rounded-[10px] border px-3 text-xs font-semibold transition-colors',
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
      )}

      {/* SideDrawer Editor Materi (TipTap + MathLive) atau Bank Soal */}
      <SideDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={
          liveEditingActivity
            ? liveEditingActivity.kind === 'QUIZ'
              ? `Bank Soal · ${liveEditingActivity.title}`
              : `Sunting ${KIND_BADGES[liveEditingActivity.kind]} · ${liveEditingActivity.title}`
            : 'Editor aktivitas'
        }
        subtitle={
          liveEditingActivity?.kind === 'QUIZ'
            ? 'Kelola butir soal, kunci otomatis, pembahasan, dan rubrik uraian.'
            : 'Susun blok materi dan rumus visual tanpa menulis kode LaTeX.'
        }
        width="xl"
      >
        {liveEditingActivity && liveEditingActivity.kind === 'QUIZ' ? (
          <QuizQuestionsManager
            unitId={unit.id}
            activity={liveEditingActivity}
            questions={questionsByActivity[liveEditingActivity.id] ?? []}
            canEdit={canEdit}
            onPreviewQuiz={() => setPreviewActivity(liveEditingActivity)}
          />
        ) : liveEditingActivity ? (
          <form onSubmit={handleSaveDrawerActivity} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <ContentStatusChip status={liveEditingActivity.status} />
                {canEdit && autosaveState !== 'idle' && (
                  <span className="rounded-full border border-[var(--line)] bg-[var(--surface-soft)] px-3 py-1 text-xs font-semibold text-[var(--ink-muted)]">
                    {autosaveState === 'saving'
                      ? 'Menyimpan otomatis...'
                      : autosaveState === 'saved'
                        ? 'Tersimpan otomatis'
                        : 'Perubahan belum disimpan'}
                  </span>
                )}
              </div>

              <Button
                type="button"
                variant="secondary"
                onClick={() =>
                  setPreviewActivity({
                    ...liveEditingActivity,
                    title: actTitle,
                    estMinutes: Math.max(1, Number(actMinutes) || 10),
                    contentJson: actContent,
                    videoUrl: actVideoUrl || null,
                  })
                }
              >
                <Eye size={16} strokeWidth={1.8} aria-hidden="true" />
                <span>{APP_COPY.contentCms.actions.preview}</span>
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
                label="Kode subbab (opsional)"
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

            {liveEditingActivity.kind === 'VID' ? (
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
                key={`activity-editor-${liveEditingActivity.id}`}
                value={actContent}
                onChange={setActContent}
                disabled={!canEdit}
                mode="activity"
                ariaLabel={`Penyunting isi ${liveEditingActivity.title}`}
              />
            )}

            {canEdit && (
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setDrawerOpen(false)}>
                  Tutup
                </Button>
                <Button type="submit" loading={isPending} loadingText="Menyimpan...">
                  Simpan isi aktivitas
                </Button>
              </div>
            )}
          </form>
        ) : null}
      </SideDrawer>

      {/* Modal Tambah Aktivitas Baru */}
      <Modal
        open={newModalOpen}
        onClose={() => !isPending && setNewModalOpen(false)}
        title="Tambah Aktivitas Baru"
        description="Pilih jenis aktivitas pembelajaran untuk ditambahkan ke bab ini sebagai Konsep."
        size="md"
        busy={isPending}
      >
        <form onSubmit={handleCreateActivity} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="new-act-kind"
                className="block text-sm font-semibold text-[var(--ink)]"
              >
                Jenis aktivitas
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

          <TextField
            id="new-act-title"
            label="Judul aktivitas"
            value={newActTitle}
            onChange={(e) => setNewActTitle(e.target.value)}
            placeholder="Contoh: Sifat Pangkat Bulat Negatif"
            required
          />

          {newActKind === 'VID' && (
            <TextField
              id="new-act-video"
              label="URL Video (HTTPS)"
              value={newActVideoUrl}
              onChange={(e) => setNewActVideoUrl(e.target.value)}
              placeholder="https://..."
            />
          )}

          {newActError && <StatusBanner tone="bad">{newActError}</StatusBanner>}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setNewModalOpen(false)}
              disabled={isPending}
            >
              Batal
            </Button>
            <Button type="submit" loading={isPending} loadingText="Menyimpan...">
              Simpan aktivitas
            </Button>
          </div>
        </form>
      </Modal>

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
            ? `Aktivitas "${activityToDelete.title}" akan dihapus dari bab ini.`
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
