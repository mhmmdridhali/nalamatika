'use client';

import { useMemo, useState, useTransition } from 'react';
import {
  ArrowRightLeft,
  CheckCircle2,
  Copy,
  RefreshCw,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import {
  adminRotateTeacherCodeAction,
  createTeacherAccountAction,
  promoteUserToTeacherAction,
  removeOrAnonymizeStudentAction,
  transferStudentTeacherAction,
  updateTeacherAccountAction,
} from '@/lib/actions/admin-teachers';
import { APP_COPY } from '@/lib/config/copy';
import { formatInviteCode } from '@/lib/invite/code';
import type {
  AdminStudentItem,
  AdminTeacherItem,
  AdminTeachersDashboardData,
} from '@/lib/server/admin-users-service';

export interface AdminTeachersConsoleProps {
  data: AdminTeachersDashboardData;
}

function formatDateTimeId(iso: string): string {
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

export function AdminTeachersConsole({ data }: AdminTeachersConsoleProps) {
  const isFirstTeacher = data.teachers.length === 0;
  const activeTeachers = useMemo(() => data.teachers.filter((t) => t.isActive), [data.teachers]);

  // Tab tambah guru
  const [addTab, setAddTab] = useState<'promote' | 'create'>(
    data.pendingUsers.length > 0 ? 'promote' : 'create',
  );
  const [selectedPendingId, setSelectedPendingId] = useState(data.pendingUsers[0]?.id ?? '');
  const [promoteCanEdit, setPromoteCanEdit] = useState(isFirstTeacher);

  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [createCanEdit, setCreateCanEdit] = useState(isFirstTeacher);

  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [createdCredentials, setCreatedCredentials] = useState<{
    email: string;
    fullName: string;
    inviteCode: string;
    temporaryPassword: string;
  } | null>(null);

  // Dialog ganti kode guru
  const [teacherToRotate, setTeacherToRotate] = useState<AdminTeacherItem | null>(null);

  // Filter & dialog siswa
  const [studentQuery, setStudentQuery] = useState('');
  const [studentToTransfer, setStudentToTransfer] = useState<AdminStudentItem | null>(null);
  const [targetTeacherId, setTargetTeacherId] = useState('');

  const [studentToDelete, setStudentToDelete] = useState<AdminStudentItem | null>(null);
  const [deleteMode, setDeleteMode] = useState<'anonymize' | 'delete'>('anonymize');
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteConfirmWord, setDeleteConfirmWord] = useState('');

  const [isPending, startTransition] = useTransition();

  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    if (!q) return data.students;
    return data.students.filter(
      (s) => s.fullName.toLowerCase().includes(q) || s.email.toLowerCase().includes(q),
    );
  }, [data.students, studentQuery]);

  function handlePromoteSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFeedback(null);
    setCreatedCredentials(null);

    startTransition(async () => {
      const res = await promoteUserToTeacherAction({
        userId: selectedPendingId,
        canEditContent: promoteCanEdit,
      });
      if (res.ok) {
        setFeedback({
          ok: true,
          text: `Akun berhasil dijadikan guru dengan kode ${formatInviteCode(res.inviteCode)}.`,
        });
      } else {
        setFeedback({ ok: false, text: res.error });
      }
    });
  }

  function handleCreateSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFeedback(null);
    setCreatedCredentials(null);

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
      } else {
        setFeedback({ ok: false, text: res.error });
      }
    });
  }

  function handleToggleTeacherEdit(teacher: AdminTeacherItem) {
    setFeedback(null);
    startTransition(async () => {
      const res = await updateTeacherAccountAction({
        teacherId: teacher.id,
        canEditContent: !teacher.canEditContent,
      });
      if (res.ok) {
        setFeedback({
          ok: true,
          text: `Izin edit konten untuk ${teacher.fullName} diperbarui.`,
        });
      } else {
        setFeedback({ ok: false, text: res.error ?? APP_COPY.errors.unexpected });
      }
    });
  }

  function handleToggleTeacherActive(teacher: AdminTeacherItem) {
    setFeedback(null);
    startTransition(async () => {
      const res = await updateTeacherAccountAction({
        teacherId: teacher.id,
        isActive: !teacher.isActive,
      });
      if (res.ok) {
        setFeedback({
          ok: true,
          text: teacher.isActive
            ? `Akun ${teacher.fullName} dinonaktifkan.`
            : `Akun ${teacher.fullName} diaktifkan kembali.`,
        });
      } else {
        setFeedback({ ok: false, text: res.error ?? APP_COPY.errors.unexpected });
      }
    });
  }

  function handleConfirmRotateTeacher() {
    if (!teacherToRotate) return;
    const target = teacherToRotate;
    setFeedback(null);

    startTransition(async () => {
      const res = await adminRotateTeacherCodeAction(target.id);
      setTeacherToRotate(null);
      if (res.ok && res.inviteCode) {
        setFeedback({
          ok: true,
          text: `Kode guru ${target.fullName} diganti menjadi ${formatInviteCode(res.inviteCode)}.`,
        });
      } else {
        setFeedback({ ok: false, text: res.error ?? APP_COPY.errors.unexpected });
      }
    });
  }

  function openTransferDialog(student: AdminStudentItem) {
    const firstEligible = activeTeachers.find((t) => t.id !== student.teacherId);
    setTargetTeacherId(firstEligible?.id ?? '');
    setStudentToTransfer(student);
  }

  function handleConfirmTransfer() {
    if (!studentToTransfer || !targetTeacherId) return;
    const student = studentToTransfer;
    setFeedback(null);

    startTransition(async () => {
      const res = await transferStudentTeacherAction({
        studentId: student.id,
        targetTeacherId,
      });
      setStudentToTransfer(null);
      if (res.ok) {
        setFeedback({
          ok: true,
          text: `${student.fullName} berhasil dipindahkan ke guru baru.`,
        });
      } else {
        setFeedback({ ok: false, text: res.error ?? APP_COPY.errors.unexpected });
      }
    });
  }

  function openDeleteDialog(student: AdminStudentItem) {
    setDeleteMode('anonymize');
    setDeleteReason('');
    setDeleteConfirmWord('');
    setStudentToDelete(student);
  }

  function handleConfirmDeleteOrAnonymize() {
    if (!studentToDelete) return;
    const student = studentToDelete;
    setFeedback(null);

    startTransition(async () => {
      const res = await removeOrAnonymizeStudentAction({
        studentId: student.id,
        mode: deleteMode,
        reason: deleteReason,
        confirmWord: deleteConfirmWord.trim().toUpperCase(),
      });
      setStudentToDelete(null);
      if (res.ok) {
        setFeedback({
          ok: true,
          text:
            deleteMode === 'anonymize'
              ? `Akun ${student.fullName} telah dianonimisasi dan dicatat di log audit.`
              : `Akun ${student.fullName} telah dihapus permanen dan dicatat di log audit.`,
        });
      } else {
        setFeedback({ ok: false, text: res.error ?? APP_COPY.errors.unexpected });
      }
    });
  }

  async function handleCopyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setFeedback({ ok: true, text: `${label} disalin.` });
    } catch {
      setFeedback({ ok: false, text: `Gagal menyalin ${label}.` });
    }
  }

  const deleteFormReady =
    deleteReason.trim().length >= 5 && deleteConfirmWord.trim().toUpperCase() === 'KONFIRMASI';

  return (
    <div className="space-y-6">
      {feedback && <StatusBanner tone={feedback.ok ? 'ok' : 'bad'}>{feedback.text}</StatusBanner>}

      {createdCredentials && (
        <StatusBanner tone="ok" title={APP_COPY.admin.tempCredentialsTitle}>
          <p className="text-sm">{APP_COPY.admin.tempCredentialsNote}</p>
          <dl className="mt-2 grid grid-cols-1 gap-2 rounded-[10px] border border-[var(--line)] bg-[var(--surface)] p-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-[var(--ink-muted)]">Nama</dt>
              <dd className="font-semibold text-[var(--ink)]">{createdCredentials.fullName}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ink-muted)]">Email</dt>
              <dd className="font-semibold text-[var(--ink)]">{createdCredentials.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ink-muted)]">Kata sandi sementara</dt>
              <dd className="tabular-nums font-semibold text-[var(--ink)]">
                {createdCredentials.temporaryPassword}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ink-muted)]">Kode guru</dt>
              <dd className="tabular-nums font-semibold text-[var(--ink)]">
                {formatInviteCode(createdCredentials.inviteCode)}
              </dd>
            </div>
          </dl>
          <div className="mt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() =>
                handleCopyText(
                  `Akun Guru Nalamatika\nEmail: ${createdCredentials.email}\nSandi sementara: ${createdCredentials.temporaryPassword}\nKode guru: ${createdCredentials.inviteCode}`,
                  'Kredensial guru',
                )
              }
            >
              <Copy size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Salin kredensial</span>
            </Button>
          </div>
        </StatusBanner>
      )}

      {/* Bagian 1: Tambah guru */}
      <section
        aria-labelledby="admin-add-teacher-heading"
        className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2
            id="admin-add-teacher-heading"
            className="flex items-center gap-2 font-display text-xl font-bold text-[var(--ink)]"
          >
            <UserPlus size={20} strokeWidth={1.75} aria-hidden="true" />
            <span>{APP_COPY.admin.addTeacherTitle}</span>
          </h2>

          <div
            role="tablist"
            aria-label="Metode tambah guru"
            className="grid grid-cols-2 gap-1 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={addTab === 'promote'}
              onClick={() => setAddTab('promote')}
              className={[
                'min-h-[44px] rounded-[10px] px-3 text-sm font-semibold',
                addTab === 'promote'
                  ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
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
                'min-h-[44px] rounded-[10px] px-3 text-sm font-semibold',
                addTab === 'create'
                  ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]',
              ].join(' ')}
            >
              {APP_COPY.admin.tabCreate}
            </button>
          </div>
        </div>

        <p className="mt-3 rounded-[12px] border border-[var(--line)] bg-[var(--forest-soft)] px-4 py-2.5 text-sm text-[var(--ink)]">
          {isFirstTeacher ? APP_COPY.admin.firstTeacherHint : APP_COPY.admin.nextTeacherHint}
        </p>

        {addTab === 'promote' ? (
          <form onSubmit={handlePromoteSubmit} className="mt-4 max-w-[520px] space-y-4">
            <p className="text-sm text-[var(--ink-muted)]">{APP_COPY.admin.promoteHelp}</p>

            {data.pendingUsers.length === 0 ? (
              <p className="rounded-[12px] border border-[var(--line)] bg-[var(--paper)] px-4 py-3 text-sm text-[var(--ink-muted)]">
                {APP_COPY.admin.promoteEmpty}
              </p>
            ) : (
              <>
                <div className="space-y-1.5">
                  <label
                    htmlFor="pending-user-select"
                    className="block text-sm font-semibold text-[var(--ink)]"
                  >
                    Akun terdaftar (menunggu kode)
                  </label>
                  <select
                    id="pending-user-select"
                    value={selectedPendingId}
                    onChange={(e) => setSelectedPendingId(e.target.value)}
                    className="min-h-[48px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-base text-[var(--ink)]"
                  >
                    {data.pendingUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.fullName} ({u.email})
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] px-3.5 py-2 text-sm text-[var(--ink)]">
                  <input
                    type="checkbox"
                    checked={promoteCanEdit}
                    onChange={(e) => setPromoteCanEdit(e.target.checked)}
                    className="h-5 w-5 rounded"
                  />
                  <span>{APP_COPY.admin.canEditContentLabel}</span>
                </label>

                <Button type="submit" variant="primary" loading={isPending}>
                  {APP_COPY.admin.promoteSubmit}
                </Button>
              </>
            )}
          </form>
        ) : (
          <form onSubmit={handleCreateSubmit} className="mt-4 max-w-[520px] space-y-4">
            <p className="text-sm text-[var(--ink-muted)]">{APP_COPY.admin.createHelp}</p>

            <TextField
              id="new-teacher-name"
              name="fullName"
              label={APP_COPY.admin.createNameLabel}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              required
              placeholder="Bapak / Ibu Guru"
            />

            <TextField
              id="new-teacher-email"
              name="email"
              type="email"
              label={APP_COPY.admin.createEmailLabel}
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              required
              placeholder="guru@contoh.sch.id"
            />

            <TextField
              id="new-teacher-password"
              name="temporaryPassword"
              type="text"
              label={APP_COPY.admin.createPasswordLabel}
              helperText={APP_COPY.admin.createPasswordHelp}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              placeholder="Minimal 8 karakter"
            />

            <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] px-3.5 py-2 text-sm text-[var(--ink)]">
              <input
                type="checkbox"
                checked={createCanEdit}
                onChange={(e) => setCreateCanEdit(e.target.checked)}
                className="h-5 w-5 rounded"
              />
              <span>{APP_COPY.admin.canEditContentLabel}</span>
            </label>

            <Button type="submit" variant="primary" loading={isPending}>
              {APP_COPY.admin.createSubmit}
            </Button>
          </form>
        )}
      </section>

      {/* Bagian 2: Daftar guru */}
      <section
        aria-labelledby="admin-teachers-list-heading"
        className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
      >
        <h2
          id="admin-teachers-list-heading"
          className="font-display text-xl font-bold text-[var(--ink)]"
        >
          {APP_COPY.admin.teachersListTitle}
        </h2>

        {data.teachers.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--ink-muted)]">{APP_COPY.admin.teachersEmpty}</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {data.teachers.map((teacher) => (
              <li
                key={teacher.id}
                className="flex flex-col gap-4 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-base font-bold text-[var(--ink)]">{teacher.fullName}</p>
                      <span
                        className={[
                          'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                          teacher.isActive
                            ? 'border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ink)]'
                            : 'border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--ink)]',
                        ].join(' ')}
                      >
                        {teacher.isActive ? (
                          <CheckCircle2
                            size={14}
                            strokeWidth={1.75}
                            aria-hidden="true"
                            className="text-[var(--ok)]"
                          />
                        ) : (
                          <UserX
                            size={14}
                            strokeWidth={1.75}
                            aria-hidden="true"
                            className="text-[var(--bad)]"
                          />
                        )}
                        <span>
                          {teacher.isActive
                            ? APP_COPY.admin.statusActive
                            : APP_COPY.admin.statusInactive}
                        </span>
                      </span>
                      <span className="rounded-full border border-[var(--line)] bg-[var(--surface)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink)]">
                        {teacher.canEditContent
                          ? APP_COPY.admin.canEditBadge
                          : APP_COPY.admin.viewOnlyBadge}
                      </span>
                    </div>
                    <p className="mt-0.5 text-sm text-[var(--ink-muted)]">{teacher.email}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="tabular-nums rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-sm font-bold text-[var(--ink)]">
                      {teacher.inviteCode ? formatInviteCode(teacher.inviteCode) : '—'}
                    </span>
                    <span className="tabular-nums text-sm font-medium text-[var(--ink-muted)]">
                      {teacher.activeStudentsCount} {APP_COPY.admin.studentsCountSuffix}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {teacher.inviteCode && (
                    <>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => handleCopyText(teacher.inviteCode!, 'Kode guru')}
                      >
                        <Copy size={16} strokeWidth={1.75} aria-hidden="true" />
                        <span>Salin kode</span>
                      </Button>

                      <Button
                        type="button"
                        variant="secondary"
                        disabled={isPending}
                        onClick={() => setTeacherToRotate(teacher)}
                      >
                        <RefreshCw size={16} strokeWidth={1.75} aria-hidden="true" />
                        <span>{APP_COPY.admin.rotateTeacherCode}</span>
                      </Button>
                    </>
                  )}

                  <Button
                    type="button"
                    variant="secondary"
                    disabled={isPending}
                    onClick={() => handleToggleTeacherEdit(teacher)}
                  >
                    <span>
                      {teacher.canEditContent
                        ? APP_COPY.admin.toggleEditDisable
                        : APP_COPY.admin.toggleEditEnable}
                    </span>
                  </Button>

                  <Button
                    type="button"
                    variant="secondary"
                    disabled={isPending}
                    onClick={() => handleToggleTeacherActive(teacher)}
                  >
                    {teacher.isActive ? (
                      <UserX size={16} strokeWidth={1.75} aria-hidden="true" />
                    ) : (
                      <UserCheck size={16} strokeWidth={1.75} aria-hidden="true" />
                    )}
                    <span>
                      {teacher.isActive
                        ? APP_COPY.admin.deactivateTeacher
                        : APP_COPY.admin.activateTeacher}
                    </span>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Bagian 3: Manajemen siswa (Pindah guru & Hapus/Anonimisasi) */}
      <section
        aria-labelledby="admin-students-heading"
        className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
      >
        <h2
          id="admin-students-heading"
          className="font-display text-xl font-bold text-[var(--ink)]"
        >
          {APP_COPY.admin.studentsTitle}
        </h2>

        <div className="mt-4 max-w-[420px]">
          <TextField
            id="admin-student-search"
            label={APP_COPY.admin.studentsSearchLabel}
            value={studentQuery}
            onChange={(e) => setStudentQuery(e.target.value)}
            placeholder="Ketik nama atau email..."
          />
        </div>

        {filteredStudents.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--ink-muted)]">{APP_COPY.admin.studentsEmpty}</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {filteredStudents.map((student) => (
              <li
                key={student.id}
                className="flex flex-col gap-3 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-semibold text-[var(--ink)]">{student.fullName}</p>
                  <p className="text-sm text-[var(--ink-muted)]">{student.email}</p>
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">
                    Guru saat ini:{' '}
                    <strong className="text-[var(--ink)]">
                      {student.teacherName ?? 'Belum terhubung'}
                    </strong>
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={isPending || activeTeachers.length < 2}
                    onClick={() => openTransferDialog(student)}
                  >
                    <ArrowRightLeft size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span>{APP_COPY.admin.transferAction}</span>
                  </Button>

                  <Button
                    type="button"
                    variant="secondary"
                    disabled={isPending}
                    onClick={() => openDeleteDialog(student)}
                  >
                    <Trash2
                      size={16}
                      strokeWidth={1.75}
                      aria-hidden="true"
                      className="text-[var(--bad)]"
                    />
                    <span>{APP_COPY.admin.deleteOrAnonymizeAction}</span>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Bagian 4: Log audit terbaru */}
      <section
        aria-labelledby="admin-audit-heading"
        className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
      >
        <h2 id="admin-audit-heading" className="font-display text-xl font-bold text-[var(--ink)]">
          {APP_COPY.admin.auditTitle}
        </h2>

        {data.recentAudit.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--ink-muted)]">{APP_COPY.admin.auditEmpty}</p>
        ) : (
          <ul className="mt-4 divide-y divide-[var(--line)] rounded-[12px] border border-[var(--line)] bg-[var(--paper)]">
            {data.recentAudit.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
              >
                <span className="font-semibold text-[var(--ink)]">
                  {entry.action}{' '}
                  <span className="font-normal text-[var(--ink-muted)]">({entry.entity})</span>
                </span>
                <span className="tabular-nums text-xs text-[var(--ink-muted)]">
                  {formatDateTimeId(entry.createdAt)} WITA
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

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
            className="block text-sm font-semibold text-[var(--ink)]"
          >
            {APP_COPY.admin.transferTargetLabel}
          </label>
          <select
            id="transfer-target-teacher"
            value={targetTeacherId}
            onChange={(e) => setTargetTeacherId(e.target.value)}
            className="min-h-[48px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-base text-[var(--ink)]"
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
        <div className="space-y-4">
          <div className="rounded-[12px] border border-[var(--bad)] bg-[var(--bad-soft)] p-3 text-sm text-[var(--ink)]">
            <p className="flex items-center gap-2 font-semibold">
              <ShieldAlert
                size={16}
                strokeWidth={1.75}
                aria-hidden="true"
                className="text-[var(--bad)]"
              />
              <span>Tindakan tidak dapat dibatalkan</span>
            </p>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-[var(--ink)]">Pilih tindakan</legend>
            <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-3 text-sm">
              <input
                type="radio"
                name="delete-mode"
                value="anonymize"
                checked={deleteMode === 'anonymize'}
                onChange={() => setDeleteMode('anonymize')}
                className="mt-0.5 h-4 w-4"
              />
              <span>{APP_COPY.admin.deleteModeAnonymize}</span>
            </label>
            <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-3 text-sm">
              <input
                type="radio"
                name="delete-mode"
                value="delete"
                checked={deleteMode === 'delete'}
                onChange={() => setDeleteMode('delete')}
                className="mt-0.5 h-4 w-4"
              />
              <span>{APP_COPY.admin.deleteModePermanent}</span>
            </label>
          </fieldset>

          <TextField
            id="delete-reason-input"
            label={APP_COPY.admin.deleteReasonLabel}
            value={deleteReason}
            onChange={(e) => setDeleteReason(e.target.value)}
            placeholder={APP_COPY.admin.deleteReasonPlaceholder}
            required
          />

          <TextField
            id="delete-confirm-word"
            label={APP_COPY.admin.deleteConfirmWordLabel}
            value={deleteConfirmWord}
            onChange={(e) => setDeleteConfirmWord(e.target.value)}
            placeholder="KONFIRMASI"
            required
          />
        </div>
      </ConfirmDialog>
    </div>
  );
}
