'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useState, useTransition } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Eye,
  KeyRound,
  Pencil,
  RefreshCw,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { SideDrawer } from '@/components/ui/side-drawer';
import { useToast } from '@/components/ui/toast-provider';
import {
  adminRotateTeacherCodeAction,
  createTeacherAccountAction,
  promoteUserToTeacherAction,
  updateTeacherAccountAction,
} from '@/lib/actions/admin-teachers';
import { APP_COPY } from '@/lib/config/copy';
import { formatInviteCode } from '@/lib/invite/code';
import type {
  AdminTeacherItem,
  AdminTeachersDashboardData,
} from '@/lib/server/admin-users-service';

export interface AdminTeachersConsoleProps {
  data: AdminTeachersDashboardData;
}

type TeacherFilterMode = 'all' | 'active' | 'canEdit' | 'inactive';

function formatDateTimeId(iso: string | null): string {
  if (!iso) return 'Belum pernah diganti';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Makassar',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 16);
  }
}

function generateTempPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  const array = new Uint8Array(10);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(array);
  } else {
    for (let i = 0; i < array.length; i++) {
      array[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(array, (byte) => chars[byte % chars.length]).join('');
}

export function AdminTeachersConsole({ data }: AdminTeachersConsoleProps) {
  const router = useRouter();
  const { toast } = useToast();

  const isFirstTeacher = data.teachers.length === 0;
  const activeTeachers = useMemo(() => data.teachers.filter((t) => t.isActive), [data.teachers]);
  const editableTeachersCount = useMemo(
    () => data.teachers.filter((t) => t.canEditContent).length,
    [data.teachers],
  );

  const [filterMode, setFilterMode] = useState<TeacherFilterMode>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // State SideDrawer Tambah Guru (tertutup secara default)
  const [addDrawerOpen, setAddDrawerOpen] = useState(false);
  const [addTab, setAddTab] = useState<'promote' | 'create'>(
    data.pendingUsers.length > 0 ? 'promote' : 'create',
  );
  const [selectedPendingId, setSelectedPendingId] = useState(data.pendingUsers[0]?.id ?? '');
  const [promoteCanEdit, setPromoteCanEdit] = useState(isFirstTeacher);

  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [createCanEdit, setCreateCanEdit] = useState(isFirstTeacher);

  const [createdCredentials, setCreatedCredentials] = useState<{
    email: string;
    fullName: string;
    inviteCode: string;
    temporaryPassword: string;
  } | null>(null);

  // State SideDrawer Detail Guru (dipisah agar animasi slide-out mulus)
  const [detailDrawerOpen, setDetailDrawerOpen] = useState(false);
  const [detailTeacherId, setDetailTeacherId] = useState<string | null>(null);
  const [detailTeacherSnapshot, setDetailTeacherSnapshot] = useState<AdminTeacherItem | null>(null);

  // Dialog konfirmasi rotasi kode & nonaktifkan guru
  const [teacherToRotate, setTeacherToRotate] = useState<AdminTeacherItem | null>(null);
  const [teacherToDeactivate, setTeacherToDeactivate] = useState<AdminTeacherItem | null>(null);

  const [isPending, startTransition] = useTransition();

  const detailTeacher = useMemo(() => {
    if (!detailTeacherId) return detailTeacherSnapshot;
    return data.teachers.find((t) => t.id === detailTeacherId) ?? detailTeacherSnapshot;
  }, [data.teachers, detailTeacherId, detailTeacherSnapshot]);

  const filteredTeachers = useMemo(() => {
    switch (filterMode) {
      case 'active':
        return data.teachers.filter((t) => t.isActive);
      case 'canEdit':
        return data.teachers.filter((t) => t.canEditContent);
      case 'inactive':
        return data.teachers.filter((t) => !t.isActive);
      default:
        return data.teachers;
    }
  }, [data.teachers, filterMode]);

  const handleCopyText = useCallback(
    async (text: string, label: string, rowId?: string) => {
      try {
        await navigator.clipboard.writeText(text);
        if (rowId) {
          setCopiedId(rowId);
          window.setTimeout(() => setCopiedId(null), 1600);
        }
        toast({
          title: `${label} disalin`,
          tone: 'success',
        });
      } catch {
        toast({
          title: `Gagal menyalin ${label.toLowerCase()}`,
          description: 'Silakan salin secara manual.',
          tone: 'error',
        });
      }
    },
    [toast],
  );

  function openAddDrawer() {
    setAddTab(data.pendingUsers.length > 0 ? 'promote' : 'create');
    setSelectedPendingId((prev) => prev || (data.pendingUsers[0]?.id ?? ''));
    setPromoteCanEdit(isFirstTeacher);
    setCreateCanEdit(isFirstTeacher);
    setAddDrawerOpen(true);
  }

  function openDetailDrawer(teacher: AdminTeacherItem) {
    setDetailTeacherId(teacher.id);
    setDetailTeacherSnapshot(teacher);
    setDetailDrawerOpen(true);
  }

  function handlePromoteSubmit(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const res = await promoteUserToTeacherAction({
        userId: selectedPendingId,
        canEditContent: promoteCanEdit,
      });
      if (res.ok) {
        setAddDrawerOpen(false);
        setCreatedCredentials(null);
        toast({
          title: 'Akun dijadikan guru',
          description: `Kode guru: ${formatInviteCode(res.inviteCode)}`,
          tone: 'success',
        });
        router.refresh();
      } else {
        toast({
          title: 'Gagal mempromosikan akun',
          description: res.error,
          tone: 'error',
        });
      }
    });
  }

  function handleCreateSubmit(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const res = await createTeacherAccountAction({
        email: newEmail,
        fullName: newName,
        temporaryPassword: newPassword,
        canEditContent: createCanEdit,
      });

      if (res.ok) {
        setCreatedCredentials({
          email: res.email,
          fullName: res.fullName,
          inviteCode: res.inviteCode,
          temporaryPassword: res.temporaryPassword,
        });
        setNewEmail('');
        setNewName('');
        setNewPassword('');
        setAddDrawerOpen(false);
        toast({
          title: APP_COPY.admin.tempCredentialsTitle,
          description: `Kode ${formatInviteCode(res.inviteCode)} siap dibagikan ke ${res.fullName}.`,
          tone: 'success',
        });
        router.refresh();
      } else {
        toast({
          title: 'Gagal membuat akun guru',
          description: res.error,
          tone: 'error',
        });
      }
    });
  }

  const handleToggleTeacherEdit = useCallback(
    (teacher: AdminTeacherItem) => {
      startTransition(async () => {
        const res = await updateTeacherAccountAction({
          teacherId: teacher.id,
          canEditContent: !teacher.canEditContent,
        });
        if (res.ok) {
          toast({
            title: !teacher.canEditContent
              ? `Izin edit konten diaktifkan untuk ${teacher.fullName}`
              : `Izin edit konten dicabut dari ${teacher.fullName}`,
            tone: 'success',
          });
          router.refresh();
        } else {
          toast({
            title: 'Gagal memperbarui izin konten',
            description: res.error ?? APP_COPY.errors.unexpected,
            tone: 'error',
          });
        }
      });
    },
    [router, toast],
  );

  const handleActivateTeacher = useCallback(
    (teacher: AdminTeacherItem) => {
      startTransition(async () => {
        const res = await updateTeacherAccountAction({
          teacherId: teacher.id,
          isActive: true,
        });
        if (res.ok) {
          toast({
            title: `Akun ${teacher.fullName} diaktifkan kembali`,
            tone: 'success',
          });
          router.refresh();
        } else {
          toast({
            title: 'Gagal mengaktifkan akun',
            description: res.error ?? APP_COPY.errors.unexpected,
            tone: 'error',
          });
        }
      });
    },
    [router, toast],
  );

  function handleConfirmDeactivateTeacher() {
    if (!teacherToDeactivate) return;
    const target = teacherToDeactivate;
    startTransition(async () => {
      const res = await updateTeacherAccountAction({
        teacherId: target.id,
        isActive: false,
      });
      setTeacherToDeactivate(null);
      if (res.ok) {
        toast({
          title: `Akun ${target.fullName} dinonaktifkan`,
          tone: 'success',
        });
        router.refresh();
      } else {
        toast({
          title: 'Gagal menonaktifkan akun',
          description: res.error ?? APP_COPY.errors.unexpected,
          tone: 'error',
        });
      }
    });
  }

  function handleConfirmRotateTeacher() {
    if (!teacherToRotate) return;
    const target = teacherToRotate;
    startTransition(async () => {
      const res = await adminRotateTeacherCodeAction(target.id);
      setTeacherToRotate(null);
      if (res.ok && res.inviteCode) {
        toast({
          title: `Kode guru ${target.fullName} diganti`,
          description: `Kode baru: ${formatInviteCode(res.inviteCode)}`,
          tone: 'success',
        });
        router.refresh();
      } else {
        toast({
          title: 'Gagal mengganti kode guru',
          description: res.error ?? APP_COPY.errors.unexpected,
          tone: 'error',
        });
      }
    });
  }

  const columns: DataTableColumn<AdminTeacherItem>[] = useMemo(
    () => [
      {
        key: 'name',
        header: 'Guru',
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
        key: 'inviteCode',
        header: 'Kode guru',
        sortable: true,
        sortValue: (row) => row.inviteCode ?? '',
        cellClassName: 'whitespace-nowrap',
        cell: (row) =>
          row.inviteCode ? (
            <div className="inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
              <span className="tabular-nums inline-flex min-h-[28px] items-center rounded-[8px] border border-[var(--line)] bg-[var(--surface-soft)] px-2.5 text-xs font-bold tracking-[0.04em] text-[var(--ink)]">
                {formatInviteCode(row.inviteCode)}
              </span>
              <button
                type="button"
                onClick={() => handleCopyText(row.inviteCode!, 'Kode guru', row.id)}
                title="Salin kode guru"
                aria-label={`Salin kode guru ${row.fullName}`}
                className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-[8px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--surface-soft)] hover:text-[var(--ink)]"
              >
                {copiedId === row.id ? (
                  <Check
                    size={14}
                    strokeWidth={2.1}
                    className="text-[var(--ok)]"
                    aria-hidden="true"
                  />
                ) : (
                  <Copy size={14} strokeWidth={1.85} aria-hidden="true" />
                )}
              </button>
            </div>
          ) : (
            <span className="text-xs text-[var(--ink-muted)]">—</span>
          ),
      },
      {
        key: 'students',
        header: 'Siswa',
        sortable: true,
        sortValue: (row) => row.activeStudentsCount,
        cellClassName: 'whitespace-nowrap',
        cell: (row) => (
          <span className="tabular-nums inline-flex min-h-[28px] items-center rounded-full border border-[var(--line)] bg-[var(--surface-soft)] px-2.5 text-xs font-semibold text-[var(--ink)]">
            {row.activeStudentsCount} siswa
          </span>
        ),
      },
      {
        key: 'canEdit',
        header: 'Izin konten',
        sortable: true,
        sortValue: (row) => (row.canEditContent ? 1 : 0),
        cellClassName: 'whitespace-nowrap',
        cell: (row) => (
          <span
            className={[
              'inline-flex min-h-[28px] items-center rounded-full border px-2.5 text-xs font-semibold',
              row.canEditContent
                ? 'border-[var(--forest)]/35 bg-[var(--forest-soft)] text-[var(--forest)]'
                : 'border-[var(--line)] bg-[var(--surface-soft)] text-[var(--ink-muted)]',
            ].join(' ')}
          >
            {row.canEditContent ? 'Edit konten' : 'Baca saja'}
          </span>
        ),
      },
      {
        key: 'status',
        header: 'Status',
        sortable: true,
        sortValue: (row) => (row.isActive ? 1 : 0),
        cellClassName: 'whitespace-nowrap',
        cell: (row) => (
          <span
            className={[
              'inline-flex min-h-[28px] items-center gap-1 rounded-full border px-2.5 text-xs font-semibold',
              row.isActive
                ? 'border-[var(--ok)]/40 bg-[var(--ok-soft)] text-[var(--ink)]'
                : 'border-[var(--bad)]/40 bg-[var(--bad-soft)] text-[var(--bad)]',
            ].join(' ')}
          >
            {row.isActive ? APP_COPY.admin.statusActive : APP_COPY.admin.statusInactive}
          </span>
        ),
      },
      {
        key: 'actions',
        header: 'Aksi',
        align: 'right',
        cellClassName: 'whitespace-nowrap',
        cell: (row) => (
          <div
            className="inline-flex items-center justify-end gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => openDetailDrawer(row)}
              title="Detail guru"
              aria-label={`Detail guru ${row.fullName}`}
              className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] transition-colors hover:bg-[var(--surface-soft)]"
            >
              <Eye size={15} strokeWidth={1.85} aria-hidden="true" />
            </button>

            {row.inviteCode && (
              <button
                type="button"
                disabled={isPending}
                onClick={() => setTeacherToRotate(row)}
                title={APP_COPY.admin.rotateTeacherCode}
                aria-label={`${APP_COPY.admin.rotateTeacherCode} ${row.fullName}`}
                className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] transition-colors hover:bg-[var(--surface-soft)] disabled:opacity-50"
              >
                <RefreshCw size={15} strokeWidth={1.85} aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              disabled={isPending}
              onClick={() => handleToggleTeacherEdit(row)}
              title={
                row.canEditContent
                  ? APP_COPY.admin.toggleEditDisable
                  : APP_COPY.admin.toggleEditEnable
              }
              aria-label={
                row.canEditContent
                  ? `${APP_COPY.admin.toggleEditDisable} untuk ${row.fullName}`
                  : `${APP_COPY.admin.toggleEditEnable} untuk ${row.fullName}`
              }
              className={[
                'inline-flex h-[34px] w-[34px] items-center justify-center rounded-[10px] border transition-colors disabled:opacity-50',
                row.canEditContent
                  ? 'border-[var(--forest)]/40 bg-[var(--forest-soft)] text-[var(--forest)] hover:bg-[var(--forest-soft)]'
                  : 'border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink-muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--ink)]',
              ].join(' ')}
            >
              <Pencil size={15} strokeWidth={1.85} aria-hidden="true" />
            </button>

            <button
              type="button"
              disabled={isPending}
              onClick={() =>
                row.isActive ? setTeacherToDeactivate(row) : handleActivateTeacher(row)
              }
              title={
                row.isActive ? APP_COPY.admin.deactivateTeacher : APP_COPY.admin.activateTeacher
              }
              aria-label={
                row.isActive
                  ? `${APP_COPY.admin.deactivateTeacher} ${row.fullName}`
                  : `${APP_COPY.admin.activateTeacher} ${row.fullName}`
              }
              className={[
                'inline-flex h-[34px] w-[34px] items-center justify-center rounded-[10px] border transition-colors disabled:opacity-50',
                row.isActive
                  ? 'border-[var(--line-strong)] bg-[var(--surface)] text-[var(--bad)] hover:bg-[var(--bad-soft)]'
                  : 'border-[var(--ok)]/40 bg-[var(--ok-soft)] text-[var(--forest)] hover:opacity-90',
              ].join(' ')}
            >
              {row.isActive ? (
                <UserX size={15} strokeWidth={1.85} aria-hidden="true" />
              ) : (
                <UserCheck size={15} strokeWidth={1.85} aria-hidden="true" />
              )}
            </button>
          </div>
        ),
      },
    ],
    [copiedId, handleActivateTeacher, handleCopyText, handleToggleTeacherEdit, isPending],
  );

  return (
    <div className="space-y-5">
      {/* Kartu kredensial sementara setelah membuat akun guru baru */}
      {createdCredentials && (
        <section
          aria-live="polite"
          className="animate-nala-pop-in rounded-[16px] border border-[var(--ok)] bg-[var(--ok-soft)] p-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="font-display text-base font-bold text-[var(--ink)]">
                {APP_COPY.admin.tempCredentialsTitle}
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                {APP_COPY.admin.tempCredentialsNote}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  handleCopyText(
                    `Akun Guru Nalamatika\nNama: ${createdCredentials.fullName}\nEmail: ${createdCredentials.email}\nSandi sementara: ${createdCredentials.temporaryPassword}\nKode guru: ${createdCredentials.inviteCode}`,
                    'Kredensial guru',
                  )
                }
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--surface-soft)]"
              >
                <Copy size={14} strokeWidth={1.85} aria-hidden="true" />
                <span>Salin kredensial</span>
              </button>
              <button
                type="button"
                onClick={() => setCreatedCredentials(null)}
                aria-label="Tutup ringkasan kredensial"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--ink-muted)] hover:bg-[var(--surface)] hover:text-[var(--ink)]"
              >
                <X size={15} strokeWidth={1.9} aria-hidden="true" />
              </button>
            </div>
          </div>

          <dl className="mt-3 grid grid-cols-1 gap-2.5 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-[11px] font-medium text-[var(--ink-muted)]">Nama</dt>
              <dd className="font-semibold text-[var(--ink)]">{createdCredentials.fullName}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium text-[var(--ink-muted)]">Email</dt>
              <dd className="font-semibold text-[var(--ink)]">{createdCredentials.email}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium text-[var(--ink-muted)]">
                Kata sandi sementara
              </dt>
              <dd className="tabular-nums font-bold text-[var(--ink)]">
                {createdCredentials.temporaryPassword}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium text-[var(--ink-muted)]">Kode guru</dt>
              <dd className="tabular-nums font-bold text-[var(--forest)]">
                {formatInviteCode(createdCredentials.inviteCode)}
              </dd>
            </div>
          </dl>
        </section>
      )}

      {/* Tabel CRUD Daftar Guru */}
      <DataTable
        data={filteredTeachers}
        columns={columns}
        rowKey={(row) => row.id}
        searchPlaceholder="Cari nama, email, atau kode guru..."
        getSearchText={(row) => `${row.fullName} ${row.email} ${row.inviteCode ?? ''}`}
        pageSize={10}
        onRowClick={(row) => openDetailDrawer(row)}
        caption="Daftar akun guru terdaftar"
        filterSlot={
          <div
            role="group"
            aria-label="Filter status guru"
            className="inline-flex min-h-[40px] flex-wrap items-center gap-0.5 rounded-[12px] border border-[var(--line)] bg-[var(--surface-soft)] p-1"
          >
            {(
              [
                { key: 'all', label: `Semua (${data.teachers.length})` },
                { key: 'active', label: `Aktif (${activeTeachers.length})` },
                { key: 'canEdit', label: `Edit konten (${editableTeachersCount})` },
                {
                  key: 'inactive',
                  label: `Nonaktif (${data.teachers.length - activeTeachers.length})`,
                },
              ] as const
            ).map((opt) => {
              const active = filterMode === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setFilterMode(opt.key)}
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
        }
        toolbarActions={
          <button
            type="button"
            onClick={openAddDrawer}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[11px] bg-[var(--forest)] px-3.5 text-sm font-semibold text-[var(--on-forest)] shadow-[var(--shadow-sm)] transition-colors hover:bg-[var(--forest-press)]"
          >
            <UserPlus size={16} strokeWidth={1.9} aria-hidden="true" />
            <span>{APP_COPY.admin.addTeacherTitle}</span>
          </button>
        }
        emptyState={
          <div className="rounded-[20px] border border-dashed border-[var(--line-strong)] bg-[var(--surface)] px-6 py-10 text-center">
            <p className="font-display text-base font-bold text-[var(--ink)]">
              {data.teachers.length === 0 ? APP_COPY.admin.teachersEmpty : 'Tidak ada guru cocok'}
            </p>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              {data.teachers.length === 0
                ? 'Tambahkan akun guru pertama melalui tombol Tambah guru di kanan atas.'
                : 'Coba ubah filter status atau kata kunci pencarian.'}
            </p>
          </div>
        }
      />

      {/* SideDrawer Tambah Guru (default tertutup) */}
      <SideDrawer
        open={addDrawerOpen}
        onClose={() => !isPending && setAddDrawerOpen(false)}
        title={APP_COPY.admin.addTeacherTitle}
        subtitle="Promosikan akun yang menunggu kode atau buat akun guru baru secara langsung."
        width="md"
      >
        <div className="space-y-4">
          {/* Tab switcher compact */}
          <div
            role="tablist"
            aria-label="Metode tambah guru"
            className="grid h-[38px] grid-cols-2 gap-1 rounded-[12px] border border-[var(--line)] bg-[var(--surface-soft)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={addTab === 'promote'}
              onClick={() => setAddTab('promote')}
              className={[
                'rounded-[9px] px-2.5 text-xs font-semibold transition-colors',
                addTab === 'promote'
                  ? 'bg-[var(--forest)] text-[var(--on-forest)] shadow-[var(--shadow-sm)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]',
              ].join(' ')}
            >
              {APP_COPY.admin.tabPromote}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={addTab === 'create'}
              onClick={() => setAddTab('create')}
              className={[
                'rounded-[9px] px-2.5 text-xs font-semibold transition-colors',
                addTab === 'create'
                  ? 'bg-[var(--forest)] text-[var(--on-forest)] shadow-[var(--shadow-sm)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]',
              ].join(' ')}
            >
              {APP_COPY.admin.tabCreate}
            </button>
          </div>

          <p className="rounded-[12px] border border-[var(--forest)]/25 bg-[var(--forest-soft)] px-3.5 py-2.5 text-xs leading-[1.5] text-[var(--ink)]">
            {isFirstTeacher ? APP_COPY.admin.firstTeacherHint : APP_COPY.admin.nextTeacherHint}
          </p>

          {addTab === 'promote' ? (
            <form onSubmit={handlePromoteSubmit} className="space-y-4">
              <p className="text-xs leading-[1.55] text-[var(--ink-muted)]">
                {APP_COPY.admin.promoteHelp}
              </p>

              {data.pendingUsers.length === 0 ? (
                <div className="rounded-[14px] border border-dashed border-[var(--line-strong)] bg-[var(--surface-soft)] p-4 text-center">
                  <p className="text-sm font-semibold text-[var(--ink)]">
                    Belum ada akun menunggu kode
                  </p>
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">
                    {APP_COPY.admin.promoteEmpty}
                  </p>
                  <button
                    type="button"
                    onClick={() => setAddTab('create')}
                    className="mt-3 inline-flex min-h-[34px] items-center rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--forest)] hover:bg-[var(--forest-soft)]"
                  >
                    Beralih ke Buat akun baru →
                  </button>
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="pending-user-select"
                      className="block text-xs font-semibold text-[var(--ink)]"
                    >
                      Akun terdaftar (menunggu kode)
                    </label>
                    <select
                      id="pending-user-select"
                      value={selectedPendingId}
                      onChange={(e) => setSelectedPendingId(e.target.value)}
                      className="min-h-[40px] w-full rounded-[11px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)]"
                    >
                      {data.pendingUsers.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.fullName} ({u.email})
                        </option>
                      ))}
                    </select>
                  </div>

                  <label className="flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-[12px] border border-[var(--line)] bg-[var(--surface-soft)] px-3 py-2 text-xs font-medium text-[var(--ink)]">
                    <input
                      type="checkbox"
                      checked={promoteCanEdit}
                      onChange={(e) => setPromoteCanEdit(e.target.checked)}
                      className="h-4 w-4 rounded accent-[var(--forest)]"
                    />
                    <span>{APP_COPY.admin.canEditContentLabel}</span>
                  </label>

                  <div className="flex justify-end gap-2 pt-1">
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={isPending}
                      onClick={() => setAddDrawerOpen(false)}
                      className="min-h-[40px]"
                    >
                      Batal
                    </Button>
                    <Button
                      type="submit"
                      variant="primary"
                      loading={isPending}
                      className="min-h-[40px]"
                    >
                      {APP_COPY.admin.promoteSubmit}
                    </Button>
                  </div>
                </>
              )}
            </form>
          ) : (
            <form onSubmit={handleCreateSubmit} className="space-y-3.5">
              <p className="text-xs leading-[1.55] text-[var(--ink-muted)]">
                {APP_COPY.admin.createHelp}
              </p>

              <div className="space-y-1">
                <label
                  htmlFor="new-teacher-name"
                  className="block text-xs font-semibold text-[var(--ink)]"
                >
                  {APP_COPY.admin.createNameLabel}
                </label>
                <input
                  id="new-teacher-name"
                  name="fullName"
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Bapak / Ibu Guru"
                  className="min-h-[40px] w-full rounded-[11px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="new-teacher-email"
                  className="block text-xs font-semibold text-[var(--ink)]"
                >
                  {APP_COPY.admin.createEmailLabel}
                </label>
                <input
                  id="new-teacher-email"
                  name="email"
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="guru@contoh.sch.id"
                  className="min-h-[40px] w-full rounded-[11px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="new-teacher-password"
                  className="block text-xs font-semibold text-[var(--ink)]"
                >
                  {APP_COPY.admin.createPasswordLabel}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="new-teacher-password"
                    name="temporaryPassword"
                    type="text"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimal 8 karakter"
                    className="min-h-[40px] flex-1 rounded-[11px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
                  />
                  <button
                    type="button"
                    onClick={() => setNewPassword(generateTempPassword())}
                    title="Buat sandi acak"
                    aria-label="Buat kata sandi sementara acak"
                    className="inline-flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-[11px] border border-[var(--line-strong)] bg-[var(--surface-soft)] text-[var(--ink)] hover:bg-[var(--surface)]"
                  >
                    <KeyRound size={16} strokeWidth={1.85} aria-hidden="true" />
                  </button>
                </div>
                <p className="text-[11px] text-[var(--ink-muted)]">
                  {APP_COPY.admin.createPasswordHelp}
                </p>
              </div>

              <label className="flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-[12px] border border-[var(--line)] bg-[var(--surface-soft)] px-3 py-2 text-xs font-medium text-[var(--ink)]">
                <input
                  type="checkbox"
                  checked={createCanEdit}
                  onChange={(e) => setCreateCanEdit(e.target.checked)}
                  className="h-4 w-4 rounded accent-[var(--forest)]"
                />
                <span>{APP_COPY.admin.canEditContentLabel}</span>
              </label>

              <div className="flex justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={isPending}
                  onClick={() => setAddDrawerOpen(false)}
                  className="min-h-[40px]"
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  loading={isPending}
                  className="min-h-[40px]"
                >
                  {APP_COPY.admin.createSubmit}
                </Button>
              </div>
            </form>
          )}
        </div>
      </SideDrawer>

      {/* SideDrawer Detail Guru */}
      <SideDrawer
        open={detailDrawerOpen}
        onClose={() => setDetailDrawerOpen(false)}
        title={detailTeacher?.fullName ?? 'Detail guru'}
        subtitle={detailTeacher?.email}
        width="md"
      >
        {detailTeacher && (
          <div className="space-y-4">
            {/* Status ringkas */}
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={[
                  'inline-flex min-h-[28px] items-center rounded-full border px-2.5 text-xs font-semibold',
                  detailTeacher.isActive
                    ? 'border-[var(--ok)]/40 bg-[var(--ok-soft)] text-[var(--ink)]'
                    : 'border-[var(--bad)]/40 bg-[var(--bad-soft)] text-[var(--bad)]',
                ].join(' ')}
              >
                {detailTeacher.isActive
                  ? APP_COPY.admin.statusActive
                  : APP_COPY.admin.statusInactive}
              </span>
              <span
                className={[
                  'inline-flex min-h-[28px] items-center rounded-full border px-2.5 text-xs font-semibold',
                  detailTeacher.canEditContent
                    ? 'border-[var(--forest)]/35 bg-[var(--forest-soft)] text-[var(--forest)]'
                    : 'border-[var(--line)] bg-[var(--surface-soft)] text-[var(--ink-muted)]',
                ].join(' ')}
              >
                {detailTeacher.canEditContent
                  ? APP_COPY.admin.canEditBadge
                  : APP_COPY.admin.viewOnlyBadge}
              </span>
            </div>

            {/* Kartu Kode Guru */}
            <div className="rounded-[16px] border border-[var(--line)] bg-[var(--surface-soft)] p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[var(--ink-muted)]">Kode undangan kelas</p>
                <span className="text-[11px] font-medium text-[var(--ink-muted)]">
                  {detailTeacher.inviteEnabled ? 'Kode dibuka' : 'Kode ditutup guru'}
                </span>
              </div>

              <div className="mt-2.5 flex min-h-[46px] items-center justify-between gap-2 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2">
                <span className="font-display tabular-nums text-lg font-bold tracking-[0.06em] text-[var(--ink)]">
                  {detailTeacher.inviteCode ? formatInviteCode(detailTeacher.inviteCode) : '—'}
                </span>

                {detailTeacher.inviteCode && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(detailTeacher.inviteCode!, 'Kode guru', detailTeacher.id)
                      }
                      title="Salin kode guru"
                      aria-label="Salin kode guru"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--line)] bg-[var(--surface-soft)] text-[var(--ink)] hover:bg-[var(--surface)]"
                    >
                      {copiedId === detailTeacher.id ? (
                        <Check
                          size={15}
                          strokeWidth={2.1}
                          className="text-[var(--ok)]"
                          aria-hidden="true"
                        />
                      ) : (
                        <Copy size={15} strokeWidth={1.85} aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => setTeacherToRotate(detailTeacher)}
                      title={APP_COPY.admin.rotateTeacherCode}
                      aria-label={APP_COPY.admin.rotateTeacherCode}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--line)] bg-[var(--surface-soft)] text-[var(--ink)] hover:bg-[var(--surface)] disabled:opacity-50"
                    >
                      <RefreshCw size={15} strokeWidth={1.85} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              <p className="mt-2 text-[11px] text-[var(--ink-muted)]">
                Rotasi terakhir: {formatDateTimeId(detailTeacher.codeRotatedAt)}
              </p>
            </div>

            {/* Siswa & Tautan */}
            <div className="flex items-center justify-between gap-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4">
              <div>
                <p className="text-xs font-medium text-[var(--ink-muted)]">Siswa aktif dibimbing</p>
                <p className="font-display tabular-nums mt-0.5 text-xl font-bold text-[var(--ink)]">
                  {detailTeacher.activeStudentsCount} siswa
                </p>
              </div>
              <Link
                href={`/admin/siswa?guru=${detailTeacher.id}`}
                onClick={() => setDetailDrawerOpen(false)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface-soft)] px-3 text-xs font-semibold text-[var(--forest)] hover:bg-[var(--forest-soft)]"
              >
                <span>Lihat {detailTeacher.activeStudentsCount} siswa</span>
                <ArrowRight size={14} strokeWidth={1.9} aria-hidden="true" />
              </Link>
            </div>

            {/* Kontrol Izin & Status */}
            <div className="space-y-2.5 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
                Kontrol akses
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleToggleTeacherEdit(detailTeacher)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface-soft)] px-3 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--surface)] disabled:opacity-50"
                >
                  <Pencil size={14} strokeWidth={1.85} aria-hidden="true" />
                  <span>
                    {detailTeacher.canEditContent
                      ? APP_COPY.admin.toggleEditDisable
                      : APP_COPY.admin.toggleEditEnable}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    detailTeacher.isActive
                      ? setTeacherToDeactivate(detailTeacher)
                      : handleActivateTeacher(detailTeacher)
                  }
                  className={[
                    'inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] border px-3 text-xs font-semibold disabled:opacity-50',
                    detailTeacher.isActive
                      ? 'border-[var(--bad)]/40 bg-[var(--bad-soft)] text-[var(--bad)] hover:opacity-90'
                      : 'border-[var(--ok)]/40 bg-[var(--ok-soft)] text-[var(--forest)] hover:opacity-90',
                  ].join(' ')}
                >
                  {detailTeacher.isActive ? (
                    <UserX size={14} strokeWidth={1.85} aria-hidden="true" />
                  ) : (
                    <UserCheck size={14} strokeWidth={1.85} aria-hidden="true" />
                  )}
                  <span>
                    {detailTeacher.isActive
                      ? APP_COPY.admin.deactivateTeacher
                      : APP_COPY.admin.activateTeacher}
                  </span>
                </button>
              </div>
              <p className="text-[11px] text-[var(--ink-muted)]">
                Terdaftar sejak {formatDateTimeId(detailTeacher.createdAt)}.
              </p>
            </div>
          </div>
        )}
      </SideDrawer>

      {/* Dialog konfirmasi ganti kode guru */}
      <ConfirmDialog
        open={Boolean(teacherToRotate)}
        title={APP_COPY.teacher.codeCard.rotateTitle}
        description={
          teacherToRotate
            ? `Ganti kode guru untuk ${teacherToRotate.fullName}? ${APP_COPY.teacher.codeCard.rotateDescription}`
            : APP_COPY.teacher.codeCard.rotateDescription
        }
        confirmLabel={APP_COPY.teacher.codeCard.rotateConfirm}
        destructive={true}
        loading={isPending}
        onConfirm={handleConfirmRotateTeacher}
        onCancel={() => setTeacherToRotate(null)}
      />

      {/* Dialog konfirmasi nonaktifkan akun guru */}
      <ConfirmDialog
        open={Boolean(teacherToDeactivate)}
        title="Nonaktifkan akun guru?"
        description={
          teacherToDeactivate
            ? `Guru ${teacherToDeactivate.fullName} tidak akan dapat masuk ke dashboard sampai diaktifkan kembali. Data siswa dan kurikulum tetap aman.`
            : ''
        }
        confirmLabel={APP_COPY.admin.deactivateTeacher}
        destructive={true}
        loading={isPending}
        onConfirm={handleConfirmDeactivateTeacher}
        onCancel={() => setTeacherToDeactivate(null)}
      />
    </div>
  );
}
