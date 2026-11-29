'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useState, useTransition } from 'react';
import { ArrowRightLeft, ShieldAlert, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { useToast } from '@/components/ui/toast-provider';
import {
  removeOrAnonymizeStudentAction,
  transferStudentTeacherAction,
} from '@/lib/actions/admin-teachers';
import { APP_COPY } from '@/lib/config/copy';
import type {
  AdminManagedStudentItem,
  AdminStudentsPageData,
} from '@/lib/server/admin-students-service';

export interface AdminStudentsConsoleProps {
  data: AdminStudentsPageData;
  initialTeacherFilter?: string;
  initialStatusFilter?: 'all' | 'connected' | 'pending';
}

type StudentStatusFilter = 'all' | 'connected' | 'pending';

function formatDateId(iso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeZone: 'Asia/Makassar',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

function getStudentStatusRank(student: AdminManagedStudentItem): number {
  if (!student.isActive) return 0;
  if (student.role === 'pending') return 1;
  return 2;
}

export function AdminStudentsConsole({
  data,
  initialTeacherFilter = 'all',
  initialStatusFilter = 'all',
}: AdminStudentsConsoleProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [statusFilter, setStatusFilter] = useState<StudentStatusFilter>(initialStatusFilter);
  const [teacherFilter, setTeacherFilter] = useState<string>(initialTeacherFilter);

  const [studentToTransfer, setStudentToTransfer] = useState<AdminManagedStudentItem | null>(null);
  const [targetTeacherId, setTargetTeacherId] = useState('');

  const [studentToDelete, setStudentToDelete] = useState<AdminManagedStudentItem | null>(null);
  const [deleteMode, setDeleteMode] = useState<'anonymize' | 'delete'>('anonymize');
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteConfirmWord, setDeleteConfirmWord] = useState('');

  const [isPending, startTransition] = useTransition();

  const activeTeachers = useMemo(() => data.teachers.filter((t) => t.isActive), [data.teachers]);

  const connectedCount = useMemo(
    () =>
      data.students.filter((s) => s.role === 'student' && s.isActive && Boolean(s.teacherId))
        .length,
    [data.students],
  );
  const pendingCount = useMemo(
    () => data.students.filter((s) => s.role === 'pending' && s.isActive).length,
    [data.students],
  );

  const filteredStudents = useMemo(() => {
    return data.students.filter((student) => {
      if (statusFilter === 'connected') {
        if (!(student.role === 'student' && student.isActive && Boolean(student.teacherId))) {
          return false;
        }
      } else if (statusFilter === 'pending') {
        if (!(student.role === 'pending' && student.isActive)) {
          return false;
        }
      }

      if (teacherFilter === 'unassigned') {
        if (student.teacherId !== null) return false;
      } else if (teacherFilter !== 'all') {
        if (student.teacherId !== teacherFilter) return false;
      }

      return true;
    });
  }, [data.students, statusFilter, teacherFilter]);

  const openTransferDialog = useCallback(
    (student: AdminManagedStudentItem) => {
      const firstEligible = activeTeachers.find((t) => t.id !== student.teacherId);
      setTargetTeacherId(firstEligible?.id ?? '');
      setStudentToTransfer(student);
    },
    [activeTeachers],
  );

  function handleConfirmTransfer() {
    if (!studentToTransfer || !targetTeacherId) return;
    const student = studentToTransfer;

    startTransition(async () => {
      const res = await transferStudentTeacherAction({
        studentId: student.id,
        targetTeacherId,
      });
      setStudentToTransfer(null);
      if (res.ok) {
        const nextTeacher = activeTeachers.find((t) => t.id === targetTeacherId)?.fullName;
        toast({
          title: `${student.fullName} dipindahkan`,
          description: nextTeacher
            ? `Sekarang dibimbing oleh ${nextTeacher}.`
            : 'Berhasil dipindahkan ke guru baru.',
          tone: 'success',
        });
        router.refresh();
      } else {
        toast({
          title: 'Gagal memindahkan siswa',
          description: res.error ?? APP_COPY.errors.unexpected,
          tone: 'error',
        });
      }
    });
  }

  const openDeleteDialog = useCallback((student: AdminManagedStudentItem) => {
    setDeleteMode('anonymize');
    setDeleteReason('');
    setDeleteConfirmWord('');
    setStudentToDelete(student);
  }, []);

  function handleConfirmDeleteOrAnonymize() {
    if (!studentToDelete) return;
    const student = studentToDelete;

    startTransition(async () => {
      const res = await removeOrAnonymizeStudentAction({
        studentId: student.id,
        mode: deleteMode,
        reason: deleteReason,
        confirmWord: deleteConfirmWord.trim().toUpperCase(),
      });
      setStudentToDelete(null);
      if (res.ok) {
        toast({
          title:
            deleteMode === 'anonymize'
              ? `Akun ${student.fullName} dianonimisasi`
              : `Akun ${student.fullName} dihapus permanen`,
          description: 'Permintaan telah dicatat ke log audit sistem.',
          tone: 'success',
        });
        router.refresh();
      } else {
        toast({
          title: 'Gagal memproses penghapusan data',
          description: res.error ?? APP_COPY.errors.unexpected,
          tone: 'error',
        });
      }
    });
  }

  const deleteFormReady =
    deleteReason.trim().length >= 5 && deleteConfirmWord.trim().toUpperCase() === 'KONFIRMASI';

  const columns: DataTableColumn<AdminManagedStudentItem>[] = useMemo(
    () => [
      {
        key: 'name',
        header: 'Siswa',
        sortable: true,
        sortValue: (row) => row.fullName,
        cell: (row) => (
          <div className="min-w-0 space-y-0.5">
            <p className="font-display truncate text-sm font-bold text-[var(--ink)] sm:text-base">
              {row.fullName}
            </p>
            <p className="truncate text-xs text-[var(--ink-muted)]">{row.email}</p>
          </div>
        ),
      },
      {
        key: 'teacher',
        header: 'Guru pembimbing',
        sortable: true,
        sortValue: (row) => row.teacherName ?? 'zzz',
        cell: (row) =>
          row.teacherName ? (
            <span className="font-medium text-[var(--ink)]">{row.teacherName}</span>
          ) : (
            <span className="text-xs text-[var(--ink-muted)]">Belum terhubung</span>
          ),
      },
      {
        key: 'status',
        header: 'Status',
        sortable: true,
        sortValue: (row) => getStudentStatusRank(row),
        cellClassName: 'whitespace-nowrap',
        cell: (row) => {
          if (!row.isActive) {
            return (
              <span className="inline-flex min-h-[28px] items-center rounded-full border border-[var(--bad)]/40 bg-[var(--bad-soft)] px-2.5 text-xs font-semibold text-[var(--bad)]">
                Nonaktif
              </span>
            );
          }
          if (row.role === 'pending') {
            return (
              <span className="inline-flex min-h-[28px] items-center rounded-full border border-[var(--gold)]/45 bg-[var(--gold-soft)] px-2.5 text-xs font-semibold text-[var(--ink)]">
                Menunggu kode
              </span>
            );
          }
          return (
            <span className="inline-flex min-h-[28px] items-center rounded-full border border-[var(--ok)]/40 bg-[var(--ok-soft)] px-2.5 text-xs font-semibold text-[var(--ink)]">
              Siswa aktif
            </span>
          );
        },
      },
      {
        key: 'date',
        header: 'Terdaftar / Bergabung',
        sortable: true,
        sortValue: (row) => row.joinedAt ?? row.createdAt,
        cellClassName: 'whitespace-nowrap',
        cell: (row) => (
          <div className="space-y-0.5">
            <span className="tabular-nums text-xs font-semibold text-[var(--ink)]">
              {formatDateId(row.joinedAt ?? row.createdAt)}
            </span>
            <span className="block text-[11px] text-[var(--ink-muted)]">
              {row.joinedAt ? 'Bergabung ke guru' : 'Mendaftar akun'}
            </span>
          </div>
        ),
      },
      {
        key: 'actions',
        header: 'Aksi',
        align: 'right',
        cellClassName: 'whitespace-nowrap',
        cell: (row) => {
          const canTransfer =
            row.role === 'student' && row.isActive && activeTeachers.length >= 2 && !isPending;
          const transferReason =
            row.role !== 'student'
              ? 'Hanya siswa aktif yang dapat dipindahkan'
              : activeTeachers.length < 2
                ? 'Minimal perlu 2 guru aktif untuk memindahkan siswa'
                : APP_COPY.admin.transferAction;

          return (
            <div className="inline-flex items-center justify-end gap-1.5">
              <button
                type="button"
                disabled={!canTransfer}
                onClick={() => openTransferDialog(row)}
                title={transferReason}
                aria-label={`${APP_COPY.admin.transferAction} ${row.fullName}`}
                className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] transition-colors hover:bg-[var(--surface-soft)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowRightLeft size={15} strokeWidth={1.85} aria-hidden="true" />
              </button>

              <button
                type="button"
                disabled={isPending}
                onClick={() => openDeleteDialog(row)}
                title={APP_COPY.admin.deleteOrAnonymizeAction}
                aria-label={`${APP_COPY.admin.deleteOrAnonymizeAction} ${row.fullName}`}
                className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--bad)] transition-colors hover:bg-[var(--bad-soft)] disabled:opacity-50"
              >
                <Trash2 size={15} strokeWidth={1.85} aria-hidden="true" />
              </button>
            </div>
          );
        },
      },
    ],
    [activeTeachers.length, isPending, openDeleteDialog, openTransferDialog],
  );

  return (
    <div className="space-y-5">
      {/* Tabel CRUD Siswa Lintas Guru */}
      <DataTable
        data={filteredStudents}
        columns={columns}
        rowKey={(row) => row.id}
        searchPlaceholder="Cari nama atau email siswa..."
        getSearchText={(row) => `${row.fullName} ${row.email} ${row.teacherName ?? ''}`}
        pageSize={10}
        caption="Daftar akun siswa lintas guru"
        filterSlot={
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Filter status akun siswa"
              className="inline-flex min-h-[40px] flex-wrap items-center gap-0.5 rounded-[12px] border border-[var(--line)] bg-[var(--surface-soft)] p-1"
            >
              {(
                [
                  { key: 'all', label: `Semua (${data.students.length})` },
                  { key: 'connected', label: `Terhubung (${connectedCount})` },
                  { key: 'pending', label: `Menunggu kode (${pendingCount})` },
                ] as const
              ).map((opt) => {
                const active = statusFilter === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setStatusFilter(opt.key)}
                    aria-pressed={active}
                    className={[
                      'h-8 rounded-[9px] px-2.5 text-xs font-semibold whitespace-nowrap transition-colors',
                      active
                        ? 'bg-[var(--forest)] text-[var(--on-forest)] shadow-[var(--shadow-sm)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)]',
                    ].join(' ')}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <select
              aria-label="Filter guru pembimbing"
              value={teacherFilter}
              onChange={(e) => setTeacherFilter(e.target.value)}
              className="min-h-[40px] rounded-[11px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] sm:text-sm"
            >
              <option value="all">Semua guru</option>
              <option value="unassigned">Belum terhubung</option>
              {data.teachers.map((teacher) => (
                <option key={teacher.id} value={teacher.id}>
                  {teacher.fullName} ({teacher.activeStudentsCount})
                </option>
              ))}
            </select>
          </div>
        }
        emptyState={
          <div className="rounded-[20px] border border-dashed border-[var(--line-strong)] bg-[var(--surface)] px-6 py-10 text-center">
            <p className="font-display text-base font-bold text-[var(--ink)]">
              {APP_COPY.admin.studentsEmpty}
            </p>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              Coba ubah filter guru, status akun, atau kata kunci pencarian.
            </p>
          </div>
        }
      />

      {/* Dialog pindah siswa antar guru (FR-INV-5) */}
      <ConfirmDialog
        open={Boolean(studentToTransfer)}
        title={APP_COPY.admin.transferDialogTitle}
        description={
          studentToTransfer
            ? `Pindahkan ${studentToTransfer.fullName} dari ${studentToTransfer.teacherName ?? 'guru sebelumnya'} ke guru tujuan di bawah ini.`
            : ''
        }
        confirmLabel={APP_COPY.admin.transferConfirm}
        destructive={false}
        loading={isPending}
        confirmDisabled={!targetTeacherId}
        onConfirm={handleConfirmTransfer}
        onCancel={() => setStudentToTransfer(null)}
      >
        <div className="space-y-1.5">
          <label
            htmlFor="transfer-target-teacher"
            className="block text-xs font-semibold text-[var(--ink)]"
          >
            {APP_COPY.admin.transferTargetLabel}
          </label>
          <select
            id="transfer-target-teacher"
            value={targetTeacherId}
            onChange={(e) => setTargetTeacherId(e.target.value)}
            className="min-h-[40px] w-full rounded-[11px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)]"
          >
            {activeTeachers
              .filter((t) => t.id !== studentToTransfer?.teacherId)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.fullName} ({t.email})
                </option>
              ))}
          </select>
        </div>
      </ConfirmDialog>

      {/* Dialog konfirmasi merusak Hapus / Anonimisasi siswa (FR-SADM-5, D-11) */}
      <ConfirmDialog
        open={Boolean(studentToDelete)}
        title={APP_COPY.admin.deleteDialogTitle}
        description={
          studentToDelete
            ? `Target akun: ${studentToDelete.fullName} (${studentToDelete.email}). ${APP_COPY.admin.deleteDialogWarning}`
            : APP_COPY.admin.deleteDialogWarning
        }
        confirmLabel={APP_COPY.admin.deleteConfirmButton}
        destructive={true}
        loading={isPending}
        confirmDisabled={!deleteFormReady}
        onConfirm={handleConfirmDeleteOrAnonymize}
        onCancel={() => setStudentToDelete(null)}
      >
        <div className="space-y-3.5">
          <div className="rounded-[12px] border border-[var(--bad)]/50 bg-[var(--bad-soft)] p-3 text-xs text-[var(--ink)]">
            <p className="flex items-center gap-2 font-semibold">
              <ShieldAlert
                size={15}
                strokeWidth={1.85}
                aria-hidden="true"
                className="shrink-0 text-[var(--bad)]"
              />
              <span>Tindakan tidak dapat dibatalkan</span>
            </p>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-xs font-semibold text-[var(--ink)]">Pilih tindakan</legend>
            <label className="flex min-h-[40px] cursor-pointer items-start gap-2.5 rounded-[11px] border border-[var(--line)] bg-[var(--surface-soft)] p-2.5 text-xs text-[var(--ink)]">
              <input
                type="radio"
                name="delete-mode"
                value="anonymize"
                checked={deleteMode === 'anonymize'}
                onChange={() => setDeleteMode('anonymize')}
                className="mt-0.5 h-4 w-4 accent-[var(--forest)]"
              />
              <span>{APP_COPY.admin.deleteModeAnonymize}</span>
            </label>
            <label className="flex min-h-[40px] cursor-pointer items-start gap-2.5 rounded-[11px] border border-[var(--line)] bg-[var(--surface-soft)] p-2.5 text-xs text-[var(--ink)]">
              <input
                type="radio"
                name="delete-mode"
                value="delete"
                checked={deleteMode === 'delete'}
                onChange={() => setDeleteMode('delete')}
                className="mt-0.5 h-4 w-4 accent-[var(--bad)]"
              />
              <span>{APP_COPY.admin.deleteModePermanent}</span>
            </label>
          </fieldset>

          <div className="space-y-1">
            <label
              htmlFor="delete-reason-input"
              className="block text-xs font-semibold text-[var(--ink)]"
            >
              {APP_COPY.admin.deleteReasonLabel}
            </label>
            <input
              id="delete-reason-input"
              type="text"
              required
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
              placeholder={APP_COPY.admin.deleteReasonPlaceholder}
              className="min-h-[40px] w-full rounded-[11px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="delete-confirm-word"
              className="block text-xs font-semibold text-[var(--ink)]"
            >
              {APP_COPY.admin.deleteConfirmWordLabel}
            </label>
            <input
              id="delete-confirm-word"
              type="text"
              required
              value={deleteConfirmWord}
              onChange={(e) => setDeleteConfirmWord(e.target.value)}
              placeholder="KONFIRMASI"
              className="min-h-[40px] w-full rounded-[11px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm font-semibold text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
            />
          </div>
        </div>
      </ConfirmDialog>
    </div>
  );
}
