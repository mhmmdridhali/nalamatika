'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';
import { Download, Save, UserMinus } from 'lucide-react';
import { InviteCodeCard } from '@/components/teacher/invite-code-card';
import { StudentExportModal } from '@/components/teacher/student-export-modal';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast-provider';
import { updateProfileNameAction } from '@/lib/actions/auth';
import {
  removeMyStudentAction,
  rotateMyInviteCodeAction,
  toggleMyInviteEnabledAction,
} from '@/lib/actions/invite';
import { APP_COPY } from '@/lib/config/copy';
import { DEFAULT_TIMEZONE } from '@/lib/mastery/rules';
import { formatDateInTimeZone } from '@/lib/mastery/streak';
import type {
  TeacherActiveStudentItem,
  TeacherRemovedStudentItem,
  TeacherSettingsOverview,
} from '@/lib/server/invite-service';

export interface TeacherSettingsViewProps {
  teacherName: string;
  overview: TeacherSettingsOverview;
  timezone?: string;
}

export function TeacherSettingsView({
  teacherName,
  overview,
  timezone = DEFAULT_TIMEZONE,
}: TeacherSettingsViewProps) {
  const router = useRouter();
  const { toast, scheduleUndoableAction } = useToast();

  const [nameInput, setNameInput] = useState(teacherName);
  const [studentToRemove, setStudentToRemove] = useState<TeacherActiveStudentItem | null>(null);
  const [hiddenRemovedIds, setHiddenRemovedIds] = useState<string[]>([]);
  const [exportOpen, setExportOpen] = useState(false);

  const [isSavingName, startSaveName] = useTransition();

  const visibleActiveStudents = useMemo(
    () => overview.activeStudents.filter((s) => !hiddenRemovedIds.includes(s.id)),
    [overview.activeStudents, hiddenRemovedIds],
  );

  function handleSaveName(event: React.FormEvent) {
    event.preventDefault();
    startSaveName(async () => {
      const res = await updateProfileNameAction(nameInput);
      if (res.ok) {
        toast({ title: APP_COPY.profile.nameSaved, tone: 'success' });
        router.refresh();
      } else {
        toast({
          title: 'Gagal menyimpan nama',
          description: res.error ?? APP_COPY.errors.unexpected,
          tone: 'error',
        });
      }
    });
  }

  function handleConfirmRemove() {
    if (!studentToRemove) return;
    const target = studentToRemove;
    setStudentToRemove(null);
    setHiddenRemovedIds((prev) => [...prev, target.id]);

    scheduleUndoableAction({
      label: `${target.fullName} dikeluarkan dari kelas`,
      description: 'Tindakan akan disimpan dalam 5 detik.',
      onUndo: () => {
        setHiddenRemovedIds((prev) => prev.filter((id) => id !== target.id));
      },
      onCommit: async () => {
        const res = await removeMyStudentAction(target.id);
        if (!res.ok) {
          setHiddenRemovedIds((prev) => prev.filter((id) => id !== target.id));
          toast({
            title: 'Gagal mengeluarkan siswa',
            description: res.error ?? APP_COPY.errors.unexpected,
            tone: 'error',
          });
          return;
        }
        router.refresh();
      },
    });
  }

  const columns: DataTableColumn<TeacherActiveStudentItem>[] = useMemo(
    () => [
      {
        key: 'name',
        header: 'Nama siswa',
        sortable: true,
        sortValue: (row) => row.fullName,
        cell: (row) => <span className="font-semibold text-[var(--ink)]">{row.fullName}</span>,
      },
      {
        key: 'email',
        header: 'Email',
        sortable: true,
        sortValue: (row) => row.email,
        cell: (row) => <span className="text-[var(--ink-muted)]">{row.email}</span>,
      },
      {
        key: 'joined',
        header: 'Bergabung',
        sortable: true,
        sortValue: (row) => row.joinedAt,
        cell: (row) => (
          <span className="tabular-nums text-[var(--ink-muted)]">
            {formatDateInTimeZone(row.joinedAt, timezone)}
          </span>
        ),
      },
      {
        key: 'action',
        header: 'Tindakan',
        align: 'right',
        cell: (row) => (
          <Button
            type="button"
            variant="secondary"
            size="xs"
            onClick={() => setStudentToRemove(row)}
            className="text-[var(--bad)] hover:bg-[var(--bad-soft)]"
          >
            <UserMinus size={14} strokeWidth={1.8} aria-hidden="true" />
            <span>{APP_COPY.teacher.removeStudentAction}</span>
          </Button>
        ),
      },
    ],
    [timezone],
  );

  return (
    <div className="space-y-5">
      {/* Baris 1: Grid 50/50 Simetris (Kode Guru + Nama Tampilan Guru) */}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
        <div>
          {overview.settings ? (
            <InviteCodeCard
              inviteCode={overview.settings.inviteCode}
              inviteEnabled={overview.settings.inviteEnabled}
              codeRotatedAt={overview.settings.codeRotatedAt}
              timezone={timezone}
              onToggleEnabled={toggleMyInviteEnabledAction}
              onRotateCode={rotateMyInviteCodeAction}
            />
          ) : (
            <StatusBanner tone="info" title="Kode guru belum dibuat">
              Akun Anda belum memiliki baris pengaturan guru. Hubungi pengelola utama untuk
              mengaktifkan kode guru.
            </StatusBanner>
          )}
        </div>

        {/* Nama tampilan guru */}
        <section
          aria-labelledby="teacher-name-heading"
          className="flex h-full flex-col justify-between gap-3.5 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5"
        >
          <div className="space-y-1">
            <h2
              id="teacher-name-heading"
              className="font-display text-base font-bold text-[var(--ink)] sm:text-lg"
            >
              {APP_COPY.teacher.profileTitle}
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Nama ini ditampilkan pada header kelas siswa dan laporan PDF.
            </p>
          </div>

          <form
            onSubmit={handleSaveName}
            className="flex flex-col gap-2.5 sm:flex-row sm:items-end"
          >
            <div className="min-w-0 flex-1">
              <TextField
                id="teacher-display-name"
                name="fullName"
                type="text"
                required
                fieldSize="compact"
                label={APP_COPY.profile.nameLabel}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Nama tampilan guru"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={isSavingName}
              loadingText="Menyimpan..."
              className="shrink-0"
            >
              <Save size={15} strokeWidth={1.9} aria-hidden="true" />
              <span>{APP_COPY.teacher.saveName}</span>
            </Button>
          </form>
        </section>
      </div>

      {/* Baris 2: Strip Penuh Unduh Rekap Excel (.xlsx) */}
      <section
        aria-labelledby="export-students-heading"
        id="export-students-section"
        className="flex flex-col gap-3 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="space-y-0.5">
          <h2
            id="export-students-heading"
            className="font-display text-base font-bold text-[var(--ink)] sm:text-lg"
          >
            {APP_COPY.teacher.exportTitle}
          </h2>
          <p className="text-xs leading-relaxed text-[var(--ink-muted)] sm:text-sm">
            {APP_COPY.teacher.exportDescription}
          </p>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="xs"
          className="shrink-0"
          onClick={() => setExportOpen(true)}
        >
          <Download size={15} strokeWidth={1.85} aria-hidden="true" />
          <span>Unduh Excel</span>
        </Button>
      </section>

      {/* Daftar siswa aktif dalam DataTable (tanpa kartu berlapis ganda) */}
      <section aria-labelledby="active-students-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="active-students-heading"
            className="font-display text-lg font-bold text-[var(--ink)]"
          >
            {APP_COPY.teacher.activeStudentsTitle}
          </h2>
          <span className="tabular-nums rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1 text-xs font-bold text-[var(--ink)]">
            {visibleActiveStudents.length} {APP_COPY.admin.studentsCountSuffix}
          </span>
        </div>

        {visibleActiveStudents.length === 0 ? (
          <div className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5">
            <p className="text-sm text-[var(--ink-muted)]">
              {APP_COPY.teacher.activeStudentsEmpty}
            </p>
          </div>
        ) : (
          <DataTable
            data={visibleActiveStudents}
            columns={columns}
            rowKey={(row) => row.id}
            caption="Daftar siswa aktif di kelas guru"
            searchable={true}
            searchPlaceholder="Cari nama atau email siswa..."
            getSearchText={(row) => `${row.fullName} ${row.email}`}
            pageSize={10}
          />
        )}
      </section>

      {/* Riwayat siswa dikeluarkan */}
      <section
        aria-labelledby="removed-students-heading"
        className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5"
      >
        <h2
          id="removed-students-heading"
          className="font-display text-lg font-bold text-[var(--ink)]"
        >
          {APP_COPY.teacher.removedStudentsTitle}
        </h2>
        <p className="mt-1 text-xs text-[var(--ink-muted)] sm:text-sm">
          {APP_COPY.teacher.removedStudentsDescription}
        </p>

        {overview.removedStudents.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--ink-muted)]">
            {APP_COPY.teacher.removedStudentsEmpty}
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-[var(--line)]">
            {overview.removedStudents.map((item: TeacherRemovedStudentItem) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm first:pt-0 last:pb-0"
              >
                <span className="font-semibold text-[var(--ink)]">{item.fullName}</span>
                <span className="tabular-nums text-xs text-[var(--ink-muted)]">
                  Dikeluarkan: {formatDateInTimeZone(item.removedAt, timezone)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <StudentExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        students={visibleActiveStudents.map((s) => ({
          studentId: s.id,
          fullName: s.fullName,
        }))}
      />

      <ConfirmDialog
        open={Boolean(studentToRemove)}
        title={APP_COPY.teacher.removeDialogTitle}
        description={
          studentToRemove
            ? `Keluarkan ${studentToRemove.fullName} dari kelas? ${APP_COPY.teacher.removeDialogDescription}`
            : APP_COPY.teacher.removeDialogDescription
        }
        confirmLabel={APP_COPY.teacher.removeDialogConfirm}
        destructive={true}
        loading={false}
        onConfirm={handleConfirmRemove}
        onCancel={() => setStudentToRemove(null)}
      />
    </div>
  );
}
