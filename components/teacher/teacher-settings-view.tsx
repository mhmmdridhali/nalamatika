'use client';

import { useState, useTransition } from 'react';
import { Download, UserMinus } from 'lucide-react';
import { InviteCodeCard } from '@/components/teacher/invite-code-card';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import { updateProfileNameAction } from '@/lib/actions/auth';
import {
  removeMyStudentAction,
  rotateMyInviteCodeAction,
  toggleMyInviteEnabledAction,
} from '@/lib/actions/invite';
import { APP_COPY } from '@/lib/config/copy';
import type {
  TeacherActiveStudentItem,
  TeacherRemovedStudentItem,
  TeacherSettingsOverview,
} from '@/lib/server/invite-service';

export interface TeacherSettingsViewProps {
  teacherName: string;
  overview: TeacherSettingsOverview;
}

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

export function TeacherSettingsView({ teacherName, overview }: TeacherSettingsViewProps) {
  const [nameInput, setNameInput] = useState(teacherName);
  const [nameFeedback, setNameFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [studentFeedback, setStudentFeedback] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const [studentToRemove, setStudentToRemove] = useState<TeacherActiveStudentItem | null>(null);

  const [isSavingName, startSaveName] = useTransition();
  const [isRemoving, startRemove] = useTransition();

  function handleSaveName(event: React.FormEvent) {
    event.preventDefault();
    setNameFeedback(null);
    startSaveName(async () => {
      const res = await updateProfileNameAction(nameInput);
      if (res.ok) {
        setNameFeedback({ ok: true, text: APP_COPY.profile.nameSaved });
      } else {
        setNameFeedback({ ok: false, text: res.error ?? APP_COPY.errors.unexpected });
      }
    });
  }

  function handleConfirmRemove() {
    if (!studentToRemove) return;
    setStudentFeedback(null);
    const target = studentToRemove;
    startRemove(async () => {
      const res = await removeMyStudentAction(target.id);
      setStudentToRemove(null);
      if (res.ok) {
        setStudentFeedback({
          ok: true,
          text: `${target.fullName} dikeluarkan dari daftar siswa aktif.`,
        });
      } else {
        setStudentFeedback({ ok: false, text: res.error ?? APP_COPY.errors.unexpected });
      }
    });
  }

  return (
    <div className="space-y-6">
      {overview.settings ? (
        <InviteCodeCard
          inviteCode={overview.settings.inviteCode}
          inviteEnabled={overview.settings.inviteEnabled}
          codeRotatedAt={overview.settings.codeRotatedAt}
          onToggleEnabled={toggleMyInviteEnabledAction}
          onRotateCode={rotateMyInviteCodeAction}
        />
      ) : (
        <StatusBanner tone="info" title="Kode guru belum dibuat">
          Akun Anda belum memiliki baris pengaturan guru. Buat atau aktifkan kode guru melalui panel{' '}
          <strong>Kelola guru dan siswa</strong>.
        </StatusBanner>
      )}

      {/* Nama tampilan guru */}
      <section
        aria-labelledby="teacher-name-heading"
        className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
      >
        <h2 id="teacher-name-heading" className="font-display text-xl font-bold text-[var(--ink)]">
          {APP_COPY.teacher.profileTitle}
        </h2>

        <form onSubmit={handleSaveName} className="mt-4 max-w-[440px] space-y-4">
          {nameFeedback && (
            <StatusBanner tone={nameFeedback.ok ? 'ok' : 'bad'}>{nameFeedback.text}</StatusBanner>
          )}

          <TextField
            id="teacher-display-name"
            name="fullName"
            label={APP_COPY.profile.nameLabel}
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            required
          />

          <Button type="submit" variant="primary" loading={isSavingName}>
            {APP_COPY.teacher.saveName}
          </Button>
        </form>
      </section>

      {/* Daftar siswa aktif (kartu di HP, tabel di layar lebar — Design.md bagian 5) */}
      <section
        aria-labelledby="active-students-heading"
        className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="active-students-heading"
            className="font-display text-xl font-bold text-[var(--ink)]"
          >
            {APP_COPY.teacher.activeStudentsTitle}
          </h2>
          <span className="tabular-nums rounded-full border border-[var(--line)] bg-[var(--paper)] px-3 py-1 text-sm font-semibold text-[var(--ink)]">
            {overview.activeStudents.length} {APP_COPY.admin.studentsCountSuffix}
          </span>
        </div>

        {studentFeedback && (
          <div className="mt-4">
            <StatusBanner tone={studentFeedback.ok ? 'ok' : 'bad'}>
              {studentFeedback.text}
            </StatusBanner>
          </div>
        )}

        {overview.activeStudents.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--ink-muted)]">
            {APP_COPY.teacher.activeStudentsEmpty}
          </p>
        ) : (
          <>
            {/* Daftar kartu untuk HP */}
            <ul className="mt-4 space-y-3 md:hidden">
              {overview.activeStudents.map((student) => (
                <li
                  key={student.id}
                  className="flex flex-col gap-3 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-4"
                >
                  <div>
                    <p className="font-semibold text-[var(--ink)]">{student.fullName}</p>
                    <p className="text-sm text-[var(--ink-muted)]">{student.email}</p>
                    <p className="mt-1 tabular-nums text-xs text-[var(--ink-muted)]">
                      Bergabung: {formatDateId(student.joinedAt)}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setStudentToRemove(student)}
                    className="w-full"
                  >
                    <UserMinus size={18} strokeWidth={1.75} aria-hidden="true" />
                    <span>{APP_COPY.teacher.removeStudentAction}</span>
                  </Button>
                </li>
              ))}
            </ul>

            {/* Tabel untuk tablet/desktop */}
            <div className="mt-4 hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--line)] text-[var(--ink-muted)]">
                    <th className="py-2.5 pr-4 font-semibold">Nama siswa</th>
                    <th className="py-2.5 pr-4 font-semibold">Email</th>
                    <th className="py-2.5 pr-4 font-semibold">Bergabung</th>
                    <th className="py-2.5 text-right font-semibold">Tindakan</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.activeStudents.map((student) => (
                    <tr key={student.id} className="border-b border-[var(--line)] last:border-b-0">
                      <td className="py-3 pr-4 font-semibold text-[var(--ink)]">
                        {student.fullName}
                      </td>
                      <td className="py-3 pr-4 text-[var(--ink-muted)]">{student.email}</td>
                      <td className="py-3 pr-4 tabular-nums text-[var(--ink-muted)]">
                        {formatDateId(student.joinedAt)}
                      </td>
                      <td className="py-3 text-right">
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => setStudentToRemove(student)}
                        >
                          <UserMinus size={16} strokeWidth={1.75} aria-hidden="true" />
                          <span>{APP_COPY.teacher.removeStudentAction}</span>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Daftar siswa dikeluarkan (FR-INV-4) */}
      <section
        aria-labelledby="removed-students-heading"
        className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
      >
        <h2
          id="removed-students-heading"
          className="font-display text-xl font-bold text-[var(--ink)]"
        >
          {APP_COPY.teacher.removedStudentsTitle}
        </h2>
        <p className="mt-1 text-sm text-[var(--ink-muted)]">
          {APP_COPY.teacher.removedStudentsDescription}
        </p>

        {overview.removedStudents.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--ink-muted)]">
            {APP_COPY.teacher.removedStudentsEmpty}
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-[var(--line)] rounded-[12px] border border-[var(--line)] bg-[var(--paper)]">
            {overview.removedStudents.map((item: TeacherRemovedStudentItem) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
              >
                <span className="font-semibold text-[var(--ink)]">{item.fullName}</span>
                <span className="tabular-nums text-[var(--ink-muted)]">
                  Dikeluarkan: {formatDateId(item.removedAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Unduh data siswa (FR-IMP-4) */}
      <section
        aria-labelledby="export-students-heading"
        id="export-students-section"
        className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
      >
        <h2
          id="export-students-heading"
          className="font-display text-xl font-bold text-[var(--ink)]"
        >
          {APP_COPY.teacher.exportTitle}
        </h2>
        <p className="mt-1 text-sm text-[var(--ink-muted)]">{APP_COPY.teacher.exportDescription}</p>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <a
            href="/api/ekspor/siswa?format=xlsx"
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[12px] border border-[var(--forest)] bg-[var(--forest)] px-4 text-sm font-semibold text-[var(--on-forest)] hover:opacity-95"
          >
            <Download size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>Unduh XLSX</span>
          </a>
          <a
            href="/api/ekspor/siswa?format=csv"
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
          >
            <Download size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>Unduh CSV</span>
          </a>
        </div>
      </section>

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
        loading={isRemoving}
        onConfirm={handleConfirmRemove}
        onCancel={() => setStudentToRemove(null)}
      />
    </div>
  );
}
