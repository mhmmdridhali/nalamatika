'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { m } from 'framer-motion';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  Globe,
  GripVertical,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { LazyContentEditor } from '@/components/editor/lazy-content-editor';
import { QuizQuestionsManager } from '@/components/teacher/quiz-questions-manager';
import { StudentPreviewModal } from '@/components/teacher/student-preview-modal';
import { useSortableList } from '@/components/teacher/use-sortable-list';
import { Button, IconButton } from '@/components/ui/button';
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
  duplicateUnitAction,
  reorderActivitiesByIdsAction,
  transitionActivityStatusAction,
  transitionUnitStatusAction,
  updateActivityAction,
  updateUnitAction,
} from '@/lib/actions/content';
import { APP_COPY } from '@/lib/config/copy';
import { createEmptyContentDocument, type ContentDocument } from '@/lib/content/types';
import { formatBulkTransitionDescription, type ContentStatus } from '@/lib/content/status';
import { MASTERY_LEVEL_META } from '@/lib/mastery/rules';
import type {
  TeacherActivityItem,
  TeacherUnitDetail,
  UnitVisibility,
} from '@/lib/server/content-service';
import type { TeacherQuestionItem } from '@/lib/server/question-service';

export interface UnitEditorViewProps {
  unit: TeacherUnitDetail;
  canEdit: boolean;
  questionsByActivity?: Record<string, TeacherQuestionItem[]>;
  backHref?: string;
  backLabel?: string;
}

type UnitEditorTab = 'activities' | 'metadata';

type PublishModalTarget =
  | { kind: 'unit' }
  | { kind: 'activity'; activity: TeacherActivityItem }
  | { kind: 'bulk-activities'; activityIds: string[] };

const KIND_BADGES: Record<TeacherActivityItem['kind'], string> = {
  MAT: 'Materi',
  EX: 'Contoh',
  VID: 'Video',
  QUIZ: 'Latihan soal',
  REF: 'Refleksi',
};

export function UnitEditorView({
  unit,
  canEdit,
  questionsByActivity = {},
  backHref = '/guru/konten',
  backLabel = 'Daftar bab',
}: UnitEditorViewProps) {
  const router = useRouter();
  const { toast, scheduleUndoableAction } = useToast();
  const unitCanEdit = canEdit && unit.canEdit;
  const canDuplicateUnit = canEdit && !unit.canEdit;
  const [activeTab, setActiveTab] = useState<UnitEditorTab>('activities');
  const [pendingActionKey, setPendingActionKey] = useState<string | null>(null);

  // Optimistic status overrides yang otomatis tersinkron dengan snapshot server (MAN-03)
  const [optimisticUnitStatus, setOptimisticUnitStatus] = useState<{
    baseStatus: ContentStatus;
    status: ContentStatus;
  } | null>(null);
  const effectiveUnitStatus =
    optimisticUnitStatus && optimisticUnitStatus.baseStatus === unit.status
      ? optimisticUnitStatus.status
      : unit.status;

  const baseActStatusSignature = useMemo(
    () => unit.activities.map((a) => `${a.id}:${a.status}`).join('|'),
    [unit.activities],
  );
  const [optimisticActStatuses, setOptimisticActStatuses] = useState<{
    baseSignature: string;
    map: Record<string, ContentStatus>;
  } | null>(null);
  const activeActStatusMap = useMemo(
    () =>
      optimisticActStatuses && optimisticActStatuses.baseSignature === baseActStatusSignature
        ? optimisticActStatuses.map
        : {},
    [optimisticActStatuses, baseActStatusSignature],
  );

  // Metadata Bab state (Tab 2)
  const [code, setCode] = useState(unit.code);
  const [grade, setGrade] = useState<10 | 11 | 12>(unit.grade);
  const [title, setTitle] = useState(unit.title);
  const [summary, setSummary] = useState(unit.summary);
  const [objectivesText, setObjectivesText] = useState(unit.learningObjectives.join('\n'));
  const [estMinutes, setEstMinutes] = useState(String(unit.estMinutes));
  const [visibility, setVisibility] = useState<UnitVisibility>(unit.visibility);
  const [isPublic, setIsPublic] = useState(unit.isPublic);
  const [yearLabel, setYearLabel] = useState(unit.yearLabel ? String(unit.yearLabel) : '');
  const [prerequisiteIds, setPrerequisiteIds] = useState<string[]>(unit.prerequisiteIds);

  // Daftar aktivitas + Mode Urutkan (hide on default) + undo delete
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
  const [isReordering, setIsReordering] = useState(false);
  const [draftOrderIds, setDraftOrderIds] = useState<string[] | null>(null);
  const [confirmCancelReorder, setConfirmCancelReorder] = useState(false);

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

  const displayedActivities = useMemo(() => {
    if (!isReordering || !draftOrderIds) return orderedActivities;
    const rank = new Map(draftOrderIds.map((id, idx) => [id, idx]));
    return [...orderedActivities].sort((a, b) => {
      const ra = rank.get(a.id) ?? Number.MAX_SAFE_INTEGER;
      const rb = rank.get(b.id) ?? Number.MAX_SAFE_INTEGER;
      return ra - rb;
    });
  }, [isReordering, draftOrderIds, orderedActivities]);

  const hasOrderChanges = useMemo(() => {
    if (!isReordering || !draftOrderIds) return false;
    const originalIds = orderedActivities.map((a) => a.id);
    if (draftOrderIds.length !== originalIds.length) return true;
    return draftOrderIds.some((id, idx) => id !== originalIds[idx]);
  }, [isReordering, draftOrderIds, orderedActivities]);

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
  const autosaveTimerRef = useRef<number | null>(null);

  // Modal Tambah Aktivitas
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newActKind, setNewActKind] = useState<'MAT' | 'EX' | 'REF' | 'VID'>('MAT');
  const [newActTitle, setNewActTitle] = useState('');
  const [newActMinutes, setNewActMinutes] = useState('10');
  const [newActVideoUrl, setNewActVideoUrl] = useState('');
  const [newActError, setNewActError] = useState<string | null>(null);

  // Dialog konfirmasi & pratinjau
  const [publishTarget, setPublishTarget] = useState<PublishModalTarget | null>(null);
  const [verifyChecked, setVerifyChecked] = useState(false);
  const [cascadeReadyActivities, setCascadeReadyActivities] = useState(true);
  const [activityToDelete, setActivityToDelete] = useState<TeacherActivityItem | null>(null);
  const [previewActivity, setPreviewActivity] = useState<TeacherActivityItem | null>(null);

  function openPublishModal(target: PublishModalTarget) {
    setVerifyChecked(false);
    setCascadeReadyActivities(true);
    setPublishTarget(target);
  }

  const readyUnpublishedActivities = useMemo(
    () =>
      orderedActivities.filter(
        (a) =>
          (activeActStatusMap[a.id] ?? a.status) !== 'published' &&
          (a.kind !== 'QUIZ' || a.automaticQuestions >= 1),
      ),
    [orderedActivities, activeActStatusMap],
  );

  const blockedQuizActivities = useMemo(
    () =>
      orderedActivities.filter(
        (a) =>
          (activeActStatusMap[a.id] ?? a.status) !== 'published' &&
          a.kind === 'QUIZ' &&
          a.automaticQuestions < 1,
      ),
    [orderedActivities, activeActStatusMap],
  );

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
    if (
      !drawerOpen ||
      !unitCanEdit ||
      !liveEditingActivity ||
      liveEditingActivity.kind === 'QUIZ'
    ) {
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
      autosaveTimerRef.current = null;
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
    autosaveTimerRef.current = timer;

    return () => {
      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }
    };
  }, [
    drawerOpen,
    unitCanEdit,
    liveEditingActivity,
    unit.id,
    actTitle,
    actSubunit,
    actMinutes,
    actVideoUrl,
    actContent,
  ]);

  async function flushAutosaveIfDirty(): Promise<boolean> {
    if (autosaveTimerRef.current !== null) {
      window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }

    if (!unitCanEdit || !liveEditingActivity || liveEditingActivity.kind === 'QUIZ') {
      return true;
    }

    const currentSnapshot = JSON.stringify({
      id: liveEditingActivity.id,
      title: actTitle,
      subunit: actSubunit,
      minutes: actMinutes,
      videoUrl: actVideoUrl,
      content: actContent,
    });

    if (autosaveState !== 'dirty' && currentSnapshot === lastSavedSnapshotRef.current) {
      return autosaveState !== 'saving';
    }

    if (actTitle.trim().length < 2) {
      return true;
    }

    setAutosaveState('saving');
    const isVideo = liveEditingActivity.kind === 'VID';
    const res = await updateActivityAction(unit.id, {
      activityId: liveEditingActivity.id,
      title: actTitle.trim(),
      subunitCode: actSubunit.trim() || null,
      estMinutes: Math.max(1, Number(actMinutes) || 10),
      contentJson: isVideo ? null : actContent,
      videoUrl: isVideo ? actVideoUrl : null,
    });

    if (res.ok) {
      lastSavedSnapshotRef.current = currentSnapshot;
      setAutosaveState('saved');
      router.refresh();
      return true;
    }

    setAutosaveState('dirty');
    toast({
      title: 'Gagal menyimpan perubahan terakhir',
      description: res.error ?? APP_COPY.errors.unexpected,
      tone: 'error',
    });
    return false;
  }

  async function handleCloseActivityDrawer() {
    if (autosaveState === 'saving') return;
    const canClose = await flushAutosaveIfDirty();
    if (canClose) {
      setDrawerOpen(false);
    }
  }

  const handleDraftActivityReorder = useCallback(
    (_reorderedItems: TeacherActivityItem[], orderedIds: string[]) => {
      setDraftOrderIds(orderedIds);
    },
    [],
  );

  const { draggingId, overId, moveItem, getHandleProps } = useSortableList({
    groupId: `unit-activities-${unit.id}`,
    items: displayedActivities,
    getId: (a) => a.id,
    disabled: !unitCanEdit || !isReordering || pendingActionKey !== null,
    onCommitOrder: handleDraftActivityReorder,
  });

  function enterReorderMode() {
    setSelectedActivityIds([]);
    setDraftOrderIds(orderedActivities.map((a) => a.id));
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

  async function handleSaveActivityOrder() {
    if (!draftOrderIds || !hasOrderChanges) {
      exitReorderMode();
      return;
    }
    const targetIds = draftOrderIds;
    setPendingActionKey('save-order');
    try {
      setOrderOverride({ baseSignature: baseOrderSignature, ids: targetIds });
      const res = await reorderActivitiesByIdsAction(unit.id, targetIds);
      if (!res.ok) {
        setOrderOverride(null);
        toast({
          title: 'Gagal menyimpan urutan aktivitas',
          description: res.error ?? APP_COPY.errors.unexpected,
          tone: 'error',
        });
        return;
      }
      toast({ title: 'Urutan aktivitas disimpan', tone: 'success' });
      exitReorderMode();
      router.refresh();
    } finally {
      setPendingActionKey(null);
    }
  }

  function togglePrerequisite(reqId: string) {
    setPrerequisiteIds((prev) =>
      prev.includes(reqId) ? prev.filter((id) => id !== reqId) : [...prev, reqId],
    );
  }

  async function handleSaveUnit(event: React.FormEvent) {
    event.preventDefault();
    const objectives = objectivesText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    setPendingActionKey('save-unit');
    try {
      const res = await updateUnitAction({
        unitId: unit.id,
        code,
        grade,
        track: unit.track,
        title,
        summary,
        learningObjectives: objectives,
        estMinutes: Math.max(5, Number(estMinutes) || 30),
        visibility,
        isPublic: visibility === 'public' ? isPublic : false,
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
    } finally {
      setPendingActionKey(null);
    }
  }

  async function handleDuplicateToMine() {
    setPendingActionKey('duplicate-unit');
    try {
      const res = await duplicateUnitAction(unit.id);
      if (!res.ok) {
        toast({
          title: 'Gagal menduplikasi bab',
          description: res.error ?? APP_COPY.errors.unexpected,
          tone: 'error',
        });
        return;
      }
      toast({
        title: `Bab ${unit.code} diduplikasi ke ${res.code}`,
        description: 'Salinan dibuka sebagai Konsep Privat milik Anda.',
        tone: 'success',
      });
      router.push(`/guru/konten/unit/${res.id}`);
    } finally {
      setPendingActionKey(null);
    }
  }

  async function handleUnitStatus(
    nextStatus: ContentStatus,
    options?: { confirmVerification?: boolean; cascadeReadyActivities?: boolean },
  ) {
    setPendingActionKey(`unit-status:${nextStatus}`);
    setOptimisticUnitStatus({ baseStatus: unit.status, status: nextStatus });
    try {
      const res = await transitionUnitStatusAction(unit.id, nextStatus, options);
      setPublishTarget(null);
      if (!res.ok) {
        setOptimisticUnitStatus(null);
        toast({
          title: 'Gagal memperbarui status bab',
          description: res.error ?? APP_COPY.errors.unexpected,
          tone: 'error',
        });
        return;
      }
      const label = APP_COPY.contentCms.statusLabels[nextStatus];
      const cascaded = res.cascadedActivitiesCount ?? 0;
      const skippedQuiz = res.skippedQuizCount ?? 0;
      toast({
        title: `Status bab diubah menjadi ${label}`,
        description:
          nextStatus === 'published' && cascaded > 0
            ? `${cascaded} aktivitas siap ikut diterbitkan${
                skippedQuiz > 0 ? ` (${skippedQuiz} kuis kosong tetap Konsep)` : ''
              }.`
            : nextStatus === 'published' && skippedQuiz > 0
              ? `${skippedQuiz} kuis belum memiliki soal otomatis sehingga tetap berstatus Konsep.`
              : undefined,
        tone: 'success',
      });
      router.refresh();
    } finally {
      setPendingActionKey(null);
    }
  }

  async function handleCreateActivity(event: React.FormEvent) {
    event.preventDefault();
    setNewActError(null);
    setPendingActionKey('create-activity');
    try {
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
    } finally {
      setPendingActionKey(null);
    }
  }

  async function handleSaveDrawerActivity(event: React.FormEvent) {
    event.preventDefault();
    if (!liveEditingActivity) return;

    setPendingActionKey('save-drawer');
    try {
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
    } finally {
      setPendingActionKey(null);
    }
  }

  async function handleActivityStatus(
    activityId: string,
    nextStatus: ContentStatus,
    options?: { confirmVerification?: boolean },
  ) {
    setPendingActionKey(`act-status:${activityId}:${nextStatus}`);
    setOptimisticActStatuses((prev) => ({
      baseSignature: baseActStatusSignature,
      map: {
        ...(prev?.baseSignature === baseActStatusSignature ? prev.map : {}),
        [activityId]: nextStatus,
      },
    }));
    try {
      const res = await transitionActivityStatusAction(unit.id, activityId, nextStatus, options);
      if (!res.ok) {
        setOptimisticActStatuses(null);
        toast({
          title: 'Gagal mengubah status aktivitas',
          description: res.error ?? APP_COPY.errors.unexpected,
          tone: 'error',
        });
        return;
      }
      if (options?.confirmVerification) {
        setPublishTarget(null);
      }
      const label = APP_COPY.contentCms.statusLabels[nextStatus];
      toast({ title: `Status aktivitas diubah menjadi ${label}`, tone: 'success' });
      router.refresh();
    } finally {
      setPendingActionKey(null);
    }
  }

  async function handleBulkActivityStatus(
    nextStatus: ContentStatus,
    options?: { confirmVerification?: boolean },
  ) {
    if (selectedActivityIds.length === 0) return;
    setPendingActionKey(`bulk-act:${nextStatus}`);
    const batchOverrides: Record<string, ContentStatus> = {};
    for (const id of selectedActivityIds) {
      batchOverrides[id] = nextStatus;
    }
    setOptimisticActStatuses((prev) => ({
      baseSignature: baseActStatusSignature,
      map: {
        ...(prev?.baseSignature === baseActStatusSignature ? prev.map : {}),
        ...batchOverrides,
      },
    }));
    try {
      const res = await bulkTransitionActivitiesAction(
        unit.id,
        selectedActivityIds,
        nextStatus,
        options,
      );
      if (!res.ok) {
        setOptimisticActStatuses(null);
        toast({ title: 'Gagal mengubah status massal', description: res.error, tone: 'error' });
        return;
      }
      if (res.skippedCount > 0) {
        setOptimisticActStatuses(null);
      }
      if (options?.confirmVerification) {
        setPublishTarget(null);
      }
      const label = APP_COPY.contentCms.statusLabels[nextStatus];
      toast({
        title: `${res.updatedCount} aktivitas diubah ke ${label}`,
        description: formatBulkTransitionDescription(res.skippedCount, res.errors, 'aktivitas'),
        tone: res.updatedCount > 0 ? 'success' : 'warning',
      });
      setSelectedActivityIds([]);
      router.refresh();
    } finally {
      setPendingActionKey(null);
    }
  }

  function handleBulkPublishActivitiesClick() {
    const selectedActs = orderedActivities.filter((a) => selectedActivityIds.includes(a.id));
    const hasDraftEligible = selectedActs.some(
      (a) =>
        (activeActStatusMap[a.id] ?? a.status) === 'draft' &&
        (a.kind !== 'QUIZ' || a.automaticQuestions >= 1),
    );
    if (hasDraftEligible) {
      openPublishModal({ kind: 'bulk-activities', activityIds: selectedActivityIds });
      return;
    }
    void handleBulkActivityStatus('published');
  }

  async function handleDuplicateActivity(act: TeacherActivityItem) {
    setPendingActionKey(`act-dup:${act.id}`);
    try {
      const res = await duplicateActivityAction(unit.id, act.id);
      if (!res.ok) {
        toast({ title: 'Gagal menduplikasi aktivitas', description: res.error, tone: 'error' });
        return;
      }
      toast({ title: `Aktivitas "${act.title}" diduplikasi`, tone: 'success' });
      router.refresh();
    } finally {
      setPendingActionKey(null);
    }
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
      {/* Bilah navigasi & tab atas */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={backHref}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--surface-soft)]"
          >
            <ArrowLeft size={16} strokeWidth={1.8} aria-hidden="true" />
            <span>{backLabel}</span>
          </Link>

          <div
            role="tablist"
            aria-label="Bagian penyuntingan bab"
            className="inline-flex min-h-[44px] flex-wrap items-center gap-1 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-1"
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
                    'relative inline-flex min-h-[34px] items-center rounded-[9px] px-3.5 py-1 text-sm font-semibold transition-colors',
                    selected
                      ? 'text-[var(--on-forest)]'
                      : 'text-[var(--ink-muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--ink)]',
                  ].join(' ')}
                >
                  {selected && (
                    <m.span
                      layoutId="unit-editor-tabs"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-[9px] bg-[var(--forest)]"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {(canEdit || (effectiveUnitStatus === 'published' && unit.isPublic)) && (
          <div className="flex flex-wrap items-center gap-2">
            {canEdit && (
              <a
                href={`/api/ekspor/konten?format=xlsx&unitId=${unit.id}`}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--surface-soft)]"
              >
                <Download size={16} strokeWidth={1.8} aria-hidden="true" />
                <span>Ekspor Excel (.xlsx)</span>
              </a>
            )}

            {effectiveUnitStatus === 'published' && unit.isPublic && (
              <Link
                href={`/unit/${unit.code}`}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border border-[var(--forest)] bg-[var(--forest-soft)] px-3.5 text-sm font-semibold text-[var(--forest)]"
              >
                <Globe size={16} strokeWidth={1.8} aria-hidden="true" />
                <span>Halaman publik</span>
              </Link>
            )}
          </div>
        )}
      </div>

      {!canEdit ? (
        <StatusBanner tone="info" title="Mode baca saja">
          {APP_COPY.contentCms.readOnlyBanner}
        </StatusBanner>
      ) : canDuplicateUnit ? (
        <StatusBanner tone="info" title={APP_COPY.contentCms.visibility.otherTeacherReadOnlyTitle}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{APP_COPY.contentCms.visibility.otherTeacherReadOnlyDescription}</span>
            <Button
              type="button"
              size="sm"
              variant="primary"
              loading={pendingActionKey === 'duplicate-unit'}
              loadingText="Menduplikasi..."
              disabled={pendingActionKey !== null && pendingActionKey !== 'duplicate-unit'}
              onClick={() => void handleDuplicateToMine()}
            >
              <Copy size={15} strokeWidth={1.85} aria-hidden="true" />
              <span>{APP_COPY.contentCms.visibility.duplicateToMineAction}</span>
            </Button>
          </div>
        </StatusBanner>
      ) : null}

      {/* Bilah Status Bab */}
      <section
        aria-label="Status penerbitan bab"
        className="flex flex-wrap items-center justify-between gap-4 rounded-[18px] border border-[var(--line)] bg-[var(--surface)] px-5 py-4"
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <ContentStatusChip status={effectiveUnitStatus} />
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink-muted)]">
              {visibility === 'private' ? (
                <>
                  <Lock size={12} strokeWidth={1.85} aria-hidden="true" />
                  <span>{APP_COPY.contentCms.visibility.privateLabel}</span>
                </>
              ) : isPublic ? (
                <>
                  <Globe size={12} strokeWidth={1.85} aria-hidden="true" />
                  <span>{APP_COPY.contentCms.visibility.publicCatalogLabel}</span>
                </>
              ) : (
                <>
                  <Globe size={12} strokeWidth={1.85} aria-hidden="true" />
                  <span>{APP_COPY.contentCms.visibility.publicLabel}</span>
                </>
              )}
            </span>
            <span className="tabular-nums text-sm font-semibold text-[var(--ink-muted)]">
              {unit.code} · Kelas {unit.grade === 10 ? 'X' : unit.grade === 11 ? 'XI' : 'XII'} ·{' '}
              {unit.estMinutes} menit
            </span>
          </div>
          <p className="text-xs text-[var(--ink-muted)]">
            {APP_COPY.contentCms.visibility.createdByPrefix}{' '}
            <span className="font-semibold text-[var(--ink)]">
              {unit.createdByName || APP_COPY.contentCms.visibility.systemCreatorFallback}
            </span>
            {unit.verifiedAt
              ? ` · Diperiksa oleh ${unit.verifiedByName || 'Guru'} pada ${unit.verifiedAt.slice(0, 10)}`
              : ''}
          </p>
        </div>

        {unitCanEdit && (
          <div className="flex flex-wrap items-center gap-2">
            {effectiveUnitStatus === 'draft' && (
              <>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  loading={pendingActionKey === 'unit-status:published'}
                  disabled={
                    pendingActionKey !== null && pendingActionKey !== 'unit-status:published'
                  }
                  onClick={() => openPublishModal({ kind: 'unit' })}
                >
                  <Globe size={16} strokeWidth={1.8} aria-hidden="true" />
                  <span>{APP_COPY.contentCms.actions.verifyAndPublish}</span>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={pendingActionKey === 'unit-status:verified'}
                  disabled={
                    pendingActionKey !== null && pendingActionKey !== 'unit-status:verified'
                  }
                  onClick={() => void handleUnitStatus('verified')}
                >
                  <CheckCircle2 size={16} strokeWidth={1.8} aria-hidden="true" />
                  <span>{APP_COPY.contentCms.actions.verify}</span>
                </Button>
              </>
            )}

            {effectiveUnitStatus === 'verified' && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                loading={pendingActionKey === 'unit-status:published'}
                disabled={pendingActionKey !== null && pendingActionKey !== 'unit-status:published'}
                onClick={() => openPublishModal({ kind: 'unit' })}
              >
                <Globe size={16} strokeWidth={1.8} aria-hidden="true" />
                <span>{APP_COPY.contentCms.actions.publish}</span>
              </Button>
            )}

            {effectiveUnitStatus !== 'draft' && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={pendingActionKey === 'unit-status:draft'}
                disabled={pendingActionKey !== null && pendingActionKey !== 'unit-status:draft'}
                onClick={() => void handleUnitStatus('draft')}
              >
                <RotateCcw size={15} strokeWidth={1.8} aria-hidden="true" />
                <span>{APP_COPY.contentCms.actions.revertDraft}</span>
              </Button>
            )}
          </div>
        )}
      </section>

      {/* Tab 1: Aktivitas & Bank Soal */}
      {activeTab === 'activities' && (
        <section
          aria-labelledby="activities-heading"
          className="space-y-4 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2
                id="activities-heading"
                className="font-display text-lg font-bold text-[var(--ink)]"
              >
                Alur aktivitas dalam bab
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                {isReordering
                  ? 'Seret pegangan di kiri atau tekan tombol panah ↑ / ↓, lalu simpan urutan.'
                  : 'Klik aktivitas untuk menyunting materi atau mengelola butir soal.'}
              </p>
            </div>

            {unitCanEdit && !isReordering && (
              <div className="flex flex-wrap items-center gap-1.5">
                {orderedActivities.length > 1 && (
                  <IconButton
                    size="sm"
                    variant="secondary"
                    label="Urutkan aktivitas"
                    disabled={pendingActionKey !== null}
                    onClick={enterReorderMode}
                  >
                    <ArrowUpDown size={16} strokeWidth={1.85} aria-hidden="true" />
                  </IconButton>
                )}
                <IconButton
                  size="sm"
                  variant="primary"
                  label="Tambah aktivitas baru"
                  onClick={() => setNewModalOpen(true)}
                >
                  <Plus size={17} strokeWidth={2} aria-hidden="true" />
                </IconButton>
              </div>
            )}
          </div>

          {isReordering && (
            <div
              role="region"
              aria-label="Kontrol pengurutan aktivitas"
              className="animate-nala-pop-in flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--forest)] bg-[var(--forest-soft)] px-4 py-3"
            >
              <span className="text-xs font-bold text-[var(--forest)] sm:text-sm">
                Mode Urutkan Aktif · {displayedActivities.length} aktivitas
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  disabled={pendingActionKey === 'save-order'}
                  onClick={handleRequestCancelReorder}
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="xs"
                  loading={pendingActionKey === 'save-order'}
                  loadingText="Menyimpan..."
                  disabled={!hasOrderChanges}
                  onClick={handleSaveActivityOrder}
                >
                  Simpan urutan
                </Button>
              </div>
            </div>
          )}

          {/* Bilah Bulk Action Aktivitas */}
          {unitCanEdit && !isReordering && selectedActivityIds.length > 0 && (
            <div
              role="region"
              aria-label="Aksi massal aktivitas terpilih"
              className="animate-nala-pop-in flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--forest)] bg-[var(--forest-soft)] px-4 py-2.5"
            >
              <span className="tabular-nums text-sm font-bold text-[var(--forest)]">
                {selectedActivityIds.length} aktivitas dipilih
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  loading={pendingActionKey === 'bulk-act:verified'}
                  disabled={pendingActionKey !== null && pendingActionKey !== 'bulk-act:verified'}
                  onClick={() => handleBulkActivityStatus('verified')}
                >
                  <CheckCircle2 size={14} strokeWidth={1.8} aria-hidden="true" />
                  <span>Tandai diperiksa</span>
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="xs"
                  loading={pendingActionKey === 'bulk-act:published'}
                  disabled={pendingActionKey !== null && pendingActionKey !== 'bulk-act:published'}
                  onClick={handleBulkPublishActivitiesClick}
                >
                  <Globe size={14} strokeWidth={1.8} aria-hidden="true" />
                  <span>Terbitkan</span>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  loading={pendingActionKey === 'bulk-act:draft'}
                  disabled={pendingActionKey !== null && pendingActionKey !== 'bulk-act:draft'}
                  onClick={() => handleBulkActivityStatus('draft')}
                >
                  <RotateCcw size={14} strokeWidth={1.8} aria-hidden="true" />
                  <span>Ke Konsep</span>
                </Button>
                <Button
                  type="button"
                  variant="tertiary"
                  size="xs"
                  disabled={pendingActionKey !== null}
                  onClick={() => setSelectedActivityIds([])}
                >
                  Batal pilih
                </Button>
              </div>
            </div>
          )}

          {displayedActivities.length === 0 ? (
            <div className="rounded-[14px] border border-dashed border-[var(--line-strong)] bg-[var(--surface-soft)] p-6 text-center text-sm text-[var(--ink-muted)]">
              Belum ada aktivitas pada bab ini.
            </div>
          ) : (
            <div className="divide-y divide-[var(--line)] overflow-hidden rounded-[16px] border border-[var(--line)] bg-[var(--surface-soft)]/40">
              <div className="flex items-center justify-between gap-3 bg-[var(--surface-soft)] px-4 py-2.5 text-xs font-bold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
                <div className="flex items-center gap-2.5">
                  {unitCanEdit && !isReordering && (
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleSelectAllActivities}
                      aria-label="Pilih semua aktivitas"
                      title="Pilih semua aktivitas"
                      className="h-4 w-4 cursor-pointer rounded accent-[var(--forest)]"
                    />
                  )}
                  <span>Aktivitas</span>
                </div>
                <span className="hidden lg:inline">Aksi</span>
              </div>
              {displayedActivities.map((act, idx) => {
                const isSelected = drawerOpen && liveEditingActivity?.id === act.id;
                const isChecked = selectedActivityIds.includes(act.id);
                const actStatus = activeActStatusMap[act.id] ?? act.status;
                const quizNeedsAutoQuestion = act.kind === 'QUIZ' && act.automaticQuestions < 1;
                const levelShort = act.level ? MASTERY_LEVEL_META[act.level].shortLabel : null;
                const rowBusy = pendingActionKey?.includes(act.id) ?? false;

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
                      {unitCanEdit && isReordering && (
                        <div className="flex shrink-0 items-center gap-1 pt-0.5">
                          <button
                            {...getHandleProps(act.id, act.title)}
                            className="touch-none inline-flex h-11 w-11 shrink-0 cursor-grab items-center justify-center rounded-[10px] border border-[var(--line)] bg-[var(--surface-soft)] text-[var(--ink-muted)] hover:bg-[var(--forest-soft)] hover:text-[var(--forest)] active:cursor-grabbing"
                          >
                            <GripVertical size={18} strokeWidth={1.85} aria-hidden="true" />
                          </button>
                          <div className="flex flex-col gap-1">
                            <IconButton
                              size="xs"
                              variant="secondary"
                              label={`Naikkan urutan ${act.title}`}
                              disabled={idx === 0 || pendingActionKey !== null}
                              onClick={() => moveItem(act.id, 'up')}
                              className="h-7 min-h-[28px] w-7 min-w-[28px] rounded-[7px]"
                            >
                              <ArrowUp size={13} strokeWidth={2} aria-hidden="true" />
                            </IconButton>
                            <IconButton
                              size="xs"
                              variant="secondary"
                              label={`Turunkan urutan ${act.title}`}
                              disabled={
                                idx === displayedActivities.length - 1 || pendingActionKey !== null
                              }
                              onClick={() => moveItem(act.id, 'down')}
                              className="h-7 min-h-[28px] w-7 min-w-[28px] rounded-[7px]"
                            >
                              <ArrowDown size={13} strokeWidth={2} aria-hidden="true" />
                            </IconButton>
                          </div>
                        </div>
                      )}

                      {unitCanEdit && !isReordering && (
                        <div className="pt-1">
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
                            className="h-4 w-4 cursor-pointer rounded accent-[var(--forest)]"
                          />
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
                          <ContentStatusChip status={actStatus} />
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

                    {!isReordering && (
                      <div
                        className={
                          unitCanEdit
                            ? 'inline-grid shrink-0 grid-cols-6 items-center gap-1.5 self-start lg:self-center'
                            : 'inline-grid shrink-0 grid-cols-2 items-center gap-1.5 self-start lg:self-center'
                        }
                      >
                        <IconButton
                          size="xs"
                          variant="secondary"
                          label={
                            act.kind === 'QUIZ'
                              ? unitCanEdit
                                ? `Kelola soal ${act.title}`
                                : `Lihat soal ${act.title}`
                              : unitCanEdit
                                ? `Sunting ${act.title}`
                                : `Lihat ${act.title}`
                          }
                          onClick={() => openActivityDrawer(act)}
                        >
                          {unitCanEdit ? (
                            <Pencil size={14} strokeWidth={1.8} aria-hidden="true" />
                          ) : (
                            <Eye size={14} strokeWidth={1.8} aria-hidden="true" />
                          )}
                        </IconButton>

                        <IconButton
                          size="xs"
                          variant="secondary"
                          label={`Pratinjau ${act.title}`}
                          onClick={() => setPreviewActivity(act)}
                        >
                          <Eye size={14} strokeWidth={1.8} aria-hidden="true" />
                        </IconButton>

                        {unitCanEdit && (
                          <>
                            {actStatus === 'draft' ? (
                              <IconButton
                                size="xs"
                                variant="primary"
                                label={
                                  quizNeedsAutoQuestion
                                    ? 'Tambahkan minimal 1 soal otomatis dulu'
                                    : `Periksa & terbitkan ${act.title}`
                                }
                                loading={pendingActionKey === `act-status:${act.id}:published`}
                                disabled={
                                  quizNeedsAutoQuestion ||
                                  (rowBusy && pendingActionKey !== `act-status:${act.id}:published`)
                                }
                                onClick={() =>
                                  openPublishModal({ kind: 'activity', activity: act })
                                }
                              >
                                <Globe size={14} strokeWidth={1.85} aria-hidden="true" />
                              </IconButton>
                            ) : actStatus === 'verified' ? (
                              <IconButton
                                size="xs"
                                variant="primary"
                                label={
                                  quizNeedsAutoQuestion
                                    ? 'Tambahkan minimal 1 soal otomatis dulu'
                                    : `Terbitkan ${act.title}`
                                }
                                loading={pendingActionKey === `act-status:${act.id}:published`}
                                disabled={
                                  quizNeedsAutoQuestion ||
                                  (rowBusy && pendingActionKey !== `act-status:${act.id}:published`)
                                }
                                onClick={() => void handleActivityStatus(act.id, 'published')}
                              >
                                <Globe size={14} strokeWidth={1.85} aria-hidden="true" />
                              </IconButton>
                            ) : (
                              <span aria-hidden="true" className="h-9 w-9" />
                            )}

                            {actStatus === 'draft' ? (
                              <IconButton
                                size="xs"
                                variant="secondary"
                                label={
                                  quizNeedsAutoQuestion
                                    ? 'Tambahkan minimal 1 soal otomatis dulu'
                                    : `Tandai ${act.title} sudah diperiksa`
                                }
                                loading={pendingActionKey === `act-status:${act.id}:verified`}
                                disabled={
                                  quizNeedsAutoQuestion ||
                                  (rowBusy && pendingActionKey !== `act-status:${act.id}:verified`)
                                }
                                onClick={() => void handleActivityStatus(act.id, 'verified')}
                              >
                                <CheckCircle2
                                  size={14}
                                  strokeWidth={1.85}
                                  className="text-[var(--forest)]"
                                  aria-hidden="true"
                                />
                              </IconButton>
                            ) : (
                              <IconButton
                                size="xs"
                                variant="secondary"
                                label={`Kembalikan ${act.title} ke Konsep`}
                                loading={pendingActionKey === `act-status:${act.id}:draft`}
                                disabled={
                                  rowBusy && pendingActionKey !== `act-status:${act.id}:draft`
                                }
                                onClick={() => void handleActivityStatus(act.id, 'draft')}
                              >
                                <RotateCcw size={14} strokeWidth={1.85} aria-hidden="true" />
                              </IconButton>
                            )}

                            {act.kind !== 'QUIZ' ? (
                              <>
                                <IconButton
                                  size="xs"
                                  variant="secondary"
                                  label={`Duplikasi ${act.title}`}
                                  loading={pendingActionKey === `act-dup:${act.id}`}
                                  disabled={rowBusy && pendingActionKey !== `act-dup:${act.id}`}
                                  onClick={() => handleDuplicateActivity(act)}
                                >
                                  <Copy size={14} strokeWidth={1.8} aria-hidden="true" />
                                </IconButton>
                                <IconButton
                                  size="xs"
                                  variant="danger"
                                  label={`Hapus ${act.title}`}
                                  disabled={rowBusy}
                                  onClick={() => setActivityToDelete(act)}
                                >
                                  <Trash2 size={14} strokeWidth={1.8} aria-hidden="true" />
                                </IconButton>
                              </>
                            ) : (
                              <>
                                <span aria-hidden="true" className="h-9 w-9" />
                                <span aria-hidden="true" className="h-9 w-9" />
                              </>
                            )}
                          </>
                        )}
                      </div>
                    )}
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
              disabled={!unitCanEdit}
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
                disabled={!unitCanEdit}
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
              disabled={!unitCanEdit}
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
              disabled={!unitCanEdit}
              placeholder="Mis. 2026"
            />
          </div>

          <TextField
            id="edit-unit-title"
            label="Judul bab"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={!unitCanEdit}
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
                disabled={!unitCanEdit}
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
                disabled={!unitCanEdit}
                value={objectivesText}
                onChange={(e) => setObjectivesText(e.target.value)}
                placeholder="Siswa mampu menjelaskan sifat dasar eksponen..."
                className="w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--ink)]"
              />
            </div>
          </div>

          <div className="space-y-2.5 rounded-[14px] border border-[var(--line)] bg-[var(--surface-soft)]/50 p-4">
            <p className="text-sm font-semibold text-[var(--ink)]">Visibilitas bab</p>
            <div
              role="radiogroup"
              aria-label="Visibilitas bab"
              className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
            >
              {(
                [
                  {
                    key: 'private',
                    label: APP_COPY.contentCms.visibility.privateLabel,
                    desc: APP_COPY.contentCms.visibility.privateDescription,
                    Icon: Lock,
                  },
                  {
                    key: 'public',
                    label: APP_COPY.contentCms.visibility.publicLabel,
                    desc: APP_COPY.contentCms.visibility.publicDescription,
                    Icon: Globe,
                  },
                ] as const
              ).map(({ key, label, desc, Icon }) => {
                const selected = visibility === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={!unitCanEdit}
                    onClick={() => {
                      setVisibility(key);
                      if (key === 'private') setIsPublic(false);
                    }}
                    className={[
                      'flex flex-col items-start gap-1 rounded-[12px] border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-65',
                      selected
                        ? 'border-[var(--forest)] bg-[var(--forest-soft)]/60 text-[var(--ink)]'
                        : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]',
                    ].join(' ')}
                  >
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--ink)]">
                      <Icon size={14} strokeWidth={1.9} aria-hidden="true" />
                      <span>{label}</span>
                    </span>
                    <span className="text-xs leading-snug text-[var(--ink-muted)]">{desc}</span>
                  </button>
                );
              })}
            </div>

            {visibility === 'public' && (
              <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2.5 pt-1 text-sm font-medium text-[var(--ink)]">
                <input
                  type="checkbox"
                  disabled={!unitCanEdit}
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="h-4 w-4 rounded accent-[var(--forest)]"
                />
                <span>{APP_COPY.contentCms.visibility.showInPublicCatalogLabel}</span>
              </label>
            )}
          </div>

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
                    disabled={!unitCanEdit}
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

          {unitCanEdit && (
            <Button
              type="submit"
              loading={pendingActionKey === 'save-unit'}
              loadingText="Menyimpan..."
            >
              {APP_COPY.contentCms.actions.save}
            </Button>
          )}
        </form>
      )}

      {/* SideDrawer Editor Materi (TipTap + MathLive) atau Bank Soal */}
      <SideDrawer
        open={drawerOpen}
        onClose={() => void handleCloseActivityDrawer()}
        busy={autosaveState === 'saving' || pendingActionKey === 'save-drawer'}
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
            canEdit={unitCanEdit}
            onPreviewQuiz={() => setPreviewActivity(liveEditingActivity)}
          />
        ) : liveEditingActivity ? (
          <form onSubmit={handleSaveDrawerActivity} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <ContentStatusChip status={liveEditingActivity.status} />
                {unitCanEdit && autosaveState !== 'idle' && (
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
                disabled={!unitCanEdit}
                required
              />
              <TextField
                id="edit-act-subunit"
                label="Kode subbab (opsional)"
                value={actSubunit}
                onChange={(e) => setActSubunit(e.target.value)}
                disabled={!unitCanEdit}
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
                disabled={!unitCanEdit}
                required
              />
            </div>

            {liveEditingActivity.kind === 'VID' ? (
              <TextField
                id="edit-act-video-url"
                label="URL Video Pembelajaran (HTTPS)"
                value={actVideoUrl}
                onChange={(e) => setActVideoUrl(e.target.value)}
                disabled={!unitCanEdit}
                placeholder="https://..."
              />
            ) : (
              <LazyContentEditor
                key={`activity-editor-${liveEditingActivity.id}`}
                value={actContent}
                onChange={setActContent}
                disabled={!unitCanEdit}
                mode="activity"
                ariaLabel={`Penyunting isi ${liveEditingActivity.title}`}
              />
            )}

            {unitCanEdit && (
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={autosaveState === 'saving' || pendingActionKey === 'save-drawer'}
                  onClick={() => void handleCloseActivityDrawer()}
                >
                  Tutup
                </Button>
                <Button
                  type="submit"
                  loading={pendingActionKey === 'save-drawer'}
                  loadingText="Menyimpan..."
                >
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
        onClose={() => pendingActionKey !== 'create-activity' && setNewModalOpen(false)}
        title="Tambah Aktivitas Baru"
        description="Pilih jenis aktivitas pembelajaran untuk ditambahkan ke bab ini sebagai Konsep."
        size="md"
        busy={pendingActionKey === 'create-activity'}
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
              disabled={pendingActionKey === 'create-activity'}
            >
              Batal
            </Button>
            <Button
              type="submit"
              loading={pendingActionKey === 'create-activity'}
              loadingText="Menyimpan..."
            >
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

      {/* Modal Pintar Periksa & Terbitkan */}
      <Modal
        open={Boolean(publishTarget)}
        onClose={() => {
          if (pendingActionKey === null) setPublishTarget(null);
        }}
        title={
          publishTarget?.kind === 'unit'
            ? effectiveUnitStatus === 'draft'
              ? 'Periksa & Terbitkan Bab'
              : APP_COPY.contentCms.publishDialogTitle
            : publishTarget?.kind === 'activity'
              ? `Periksa & Terbitkan ${publishTarget.activity.title}`
              : 'Periksa & Terbitkan Aktivitas Terpilih'
        }
        description={
          publishTarget?.kind === 'unit'
            ? APP_COPY.contentCms.publishDialogDescription
            : 'Pastikan materi maupun kunci jawaban sudah benar sebelum tayang ke siswa.'
        }
        size="md"
        busy={
          pendingActionKey === 'unit-status:published' ||
          pendingActionKey === 'bulk-act:published' ||
          Boolean(pendingActionKey?.startsWith('act-status:'))
        }
      >
        {publishTarget &&
          (() => {
            const isUnit = publishTarget.kind === 'unit';
            const isActivity = publishTarget.kind === 'activity';
            const isBulk = publishTarget.kind === 'bulk-activities';

            const bulkActs = isBulk
              ? orderedActivities.filter((a) => publishTarget.activityIds.includes(a.id))
              : [];
            const bulkEligible = bulkActs.filter(
              (a) =>
                (activeActStatusMap[a.id] ?? a.status) !== 'published' &&
                (a.kind !== 'QUIZ' || a.automaticQuestions >= 1),
            );
            const bulkBlockedCount = bulkActs.filter(
              (a) => a.kind === 'QUIZ' && a.automaticQuestions < 1,
            ).length;

            const unitHasReadyDraft = readyUnpublishedActivities.some(
              (a) => (activeActStatusMap[a.id] ?? a.status) === 'draft',
            );
            const needsConfirmCheckbox = isUnit
              ? effectiveUnitStatus === 'draft' || (cascadeReadyActivities && unitHasReadyDraft)
              : true;

            const isSubmitting =
              pendingActionKey === 'unit-status:published' ||
              pendingActionKey === 'bulk-act:published' ||
              Boolean(pendingActionKey?.startsWith('act-status:'));

            return (
              <div className="space-y-4">
                {isUnit && (
                  <div className="space-y-2.5 rounded-[14px] border border-[var(--line)] bg-[var(--surface-soft)]/50 p-3.5 text-sm">
                    <p className="font-semibold text-[var(--ink)]">
                      {unit.code} · {unit.title}
                    </p>
                    {readyUnpublishedActivities.length > 0 && (
                      <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-sm text-[var(--ink)]">
                        <input
                          type="checkbox"
                          checked={cascadeReadyActivities}
                          onChange={(e) => setCascadeReadyActivities(e.target.checked)}
                          className="mt-1 h-4 w-4 rounded accent-[var(--forest)]"
                        />
                        <span>
                          Sekaligus terbitkan{' '}
                          <strong className="font-semibold">
                            {readyUnpublishedActivities.length} aktivitas yang sudah siap
                          </strong>{' '}
                          (beserta seluruh soal di dalamnya)
                        </span>
                      </label>
                    )}
                    {blockedQuizActivities.length > 0 && (
                      <p className="text-xs text-[var(--ink-muted)]">
                        Catatan: {blockedQuizActivities.length} kuis belum memiliki soal otomatis
                        sehingga akan tetap berstatus Konsep sampai soal ditambahkan.
                      </p>
                    )}
                  </div>
                )}

                {isActivity && (
                  <div className="space-y-1 rounded-[14px] border border-[var(--line)] bg-[var(--surface-soft)]/50 p-3.5 text-sm">
                    <p className="font-semibold text-[var(--ink)]">
                      {publishTarget.activity.title}
                    </p>
                    {publishTarget.activity.kind === 'QUIZ' && (
                      <p className="text-xs text-[var(--ink-muted)]">
                        Seluruh {publishTarget.activity.totalQuestions} soal di dalam latihan ini
                        akan otomatis ikut diterbitkan.
                      </p>
                    )}
                  </div>
                )}

                {isBulk && (
                  <div className="space-y-1 rounded-[14px] border border-[var(--line)] bg-[var(--surface-soft)]/50 p-3.5 text-sm">
                    <p className="font-semibold text-[var(--ink)]">
                      {bulkEligible.length} aktivitas siap akan diperiksa dan diterbitkan (beserta
                      soal di dalam kuis).
                    </p>
                    {bulkBlockedCount > 0 && (
                      <p className="text-xs text-[var(--ink-muted)]">
                        {bulkBlockedCount} kuis yang belum memiliki soal otomatis akan dilewati.
                      </p>
                    )}
                  </div>
                )}

                {needsConfirmCheckbox && (
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-[12px] border border-[var(--forest)]/30 bg-[var(--forest-soft)]/50 p-3 text-sm font-medium text-[var(--ink)]">
                    <input
                      type="checkbox"
                      checked={verifyChecked}
                      onChange={(e) => setVerifyChecked(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded accent-[var(--forest)]"
                    />
                    <span>
                      {isBulk
                        ? 'Saya sudah memeriksa kebenaran materi dan kunci jawaban pada aktivitas terpilih.'
                        : 'Saya sudah memeriksa kebenaran materi dan kunci jawaban.'}
                    </span>
                  </label>
                )}

                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={isSubmitting}
                    onClick={() => setPublishTarget(null)}
                  >
                    Batal
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    loading={isSubmitting}
                    loadingText="Menerbitkan..."
                    disabled={needsConfirmCheckbox && !verifyChecked}
                    onClick={() => {
                      if (isUnit) {
                        void handleUnitStatus('published', {
                          confirmVerification: true,
                          cascadeReadyActivities,
                        });
                      } else if (isActivity) {
                        void handleActivityStatus(publishTarget.activity.id, 'published', {
                          confirmVerification: true,
                        });
                      } else if (isBulk) {
                        void handleBulkActivityStatus('published', { confirmVerification: true });
                      }
                    }}
                  >
                    <Globe size={15} strokeWidth={1.85} aria-hidden="true" />
                    <span>
                      {needsConfirmCheckbox
                        ? APP_COPY.contentCms.actions.verifyAndPublish
                        : APP_COPY.contentCms.actions.publish}
                    </span>
                  </Button>
                </div>
              </div>
            );
          })()}
      </Modal>

      <ConfirmDialog
        open={Boolean(activityToDelete)}
        title={APP_COPY.contentCms.deleteActivityTitle}
        description={
          activityToDelete
            ? `Aktivitas "${activityToDelete.title}" akan dihapus dari bab ini.`
            : APP_COPY.contentCms.deleteActivityDescription
        }
        confirmLabel={APP_COPY.contentCms.actions.delete}
        onConfirm={handleConfirmDeleteActivity}
        onCancel={() => setActivityToDelete(null)}
      />

      <ConfirmDialog
        open={confirmCancelReorder}
        title="Batalkan perubahan urutan?"
        description="Urutan aktivitas belum disimpan dan akan dikembalikan ke posisi semula."
        confirmLabel="Batalkan perubahan"
        cancelLabel="Lanjut mengurutkan"
        destructive={true}
        onConfirm={exitReorderMode}
        onCancel={() => setConfirmCancelReorder(false)}
      />
    </div>
  );
}
