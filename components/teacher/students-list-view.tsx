'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ArrowRight, Download, Flame, Search, Settings, X } from 'lucide-react';
import { XpBadge } from '@/components/student/study-badges';
import { MasteryIndicatorsRow } from '@/components/ui/mastery-indicators';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import { APP_COPY } from '@/lib/config/copy';
import { formatDateTimeInTimeZone } from '@/lib/mastery/streak';
import type { TeacherStudentsListResult } from '@/lib/server/teacher-service';

interface StudentsListViewProps {
  initialData: TeacherStudentsListResult;
  initialQuery?: string;
}

function StudentGradeBadge() {
  return (
    <span className="rounded-full border border-[var(--line)] bg-[var(--paper)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink-muted)]">
      Siswa
    </span>
  );
}

export function StudentsListView({ initialData, initialQuery = '' }: StudentsListViewProps) {
  const [query, setQuery] = useState(initialQuery);
  const copy = APP_COPY.teacher.studentsList;

  const filteredStudents = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return initialData.students;
    return initialData.students.filter((s) => s.fullName.toLowerCase().includes(trimmed));
  }, [initialData.students, query]);

  if (initialData.totalActiveCount === 0) {
    return (
      <div className="space-y-4">
        <StatusBanner tone="info" title={copy.emptyTitle}>
          {copy.emptyDescription}
        </StatusBanner>
        <div>
          <Link
            href="/guru/pengaturan"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[14px] bg-[var(--forest)] px-4 py-2.5 text-sm font-semibold text-[var(--on-forest)] transition-colors hover:bg-[var(--forest-press)]"
          >
            <Settings size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{APP_COPY.teacher.openSettings}</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full sm:max-w-md">
          <TextField
            id="teacher-student-search"
            label={copy.searchLabel}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={copy.searchPlaceholder}
            trailingAction={
              query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label={copy.clearSearch}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] text-[var(--ink-muted)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
                >
                  <X size={18} strokeWidth={1.75} aria-hidden="true" />
                </button>
              ) : (
                <span className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-[var(--ink-muted)]">
                  <Search size={18} strokeWidth={1.75} aria-hidden="true" />
                </span>
              )
            }
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 text-sm text-[var(--ink-muted)]">
          <span>
            Menampilkan <strong className="text-[var(--ink)]">{filteredStudents.length}</strong>{' '}
            dari <strong className="text-[var(--ink)]">{initialData.totalActiveCount}</strong> siswa
            aktif
          </span>
          <a
            href="/api/ekspor/siswa?format=xlsx"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2 text-sm font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--paper)]"
          >
            <Download size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Unduh rekap XLSX</span>
          </a>
          <Link
            href="/guru/pengaturan"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2 text-sm font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--paper)]"
          >
            <Settings size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>{APP_COPY.teacher.dashboard.openSettingsShort}</span>
          </Link>
        </div>
      </div>

      {filteredStudents.length === 0 ? (
        <StatusBanner tone="info">{copy.emptyFiltered}</StatusBanner>
      ) : (
        <div className="space-y-3">
          {filteredStudents.map((student) => (
            <article
              key={student.studentId}
              className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--line-strong)] sm:p-5"
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/guru/siswa/${student.studentId}`}
                      className="inline-flex min-h-[44px] items-center font-display text-xl font-bold text-[var(--ink)] underline-offset-4 hover:text-[var(--forest)] hover:underline"
                    >
                      {student.fullName}
                    </Link>
                    <StudentGradeBadge />
                    {student.pendingEssaysCount > 0 ? (
                      <Link
                        href={`/guru/siswa/${student.studentId}?tab=uraian`}
                        className="inline-flex min-h-[44px] items-center rounded-full bg-[var(--berry-soft)] px-3 py-1 text-xs font-semibold text-[var(--berry)] hover:opacity-90"
                      >
                        {student.pendingEssaysCount} uraian menunggu
                      </Link>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-sm text-[var(--ink-muted)]">
                    <XpBadge totalXp={student.totalXp} />
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--paper)] px-3 py-1 text-xs font-semibold text-[var(--ink)]">
                      <Flame
                        size={14}
                        strokeWidth={1.75}
                        className="text-[var(--forest)]"
                        aria-hidden="true"
                      />
                      <span>
                        {student.streak.totalStudyDays} hari belajar
                        {student.streak.currentStreak > 0
                          ? ` (${student.streak.currentStreak} beruntun)`
                          : ''}
                      </span>
                    </span>
                    <span className="text-xs font-medium text-[var(--ink-muted)]">
                      Indikator tercapai: {student.achievedLevelsCount}/
                      {student.totalPossibleLevels}
                    </span>
                    {student.lastActivityAt ? (
                      <span className="text-xs text-[var(--ink-muted)]">
                        Aktivitas terakhir:{' '}
                        {formatDateTimeInTimeZone(student.lastActivityAt, initialData.timezone)}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between lg:justify-end">
                  <div className="flex flex-wrap items-center gap-3">
                    {student.highlightUnits.map((unit) => (
                      <div
                        key={unit.unitId}
                        className="flex items-center gap-2 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] px-2.5 py-1.5"
                      >
                        <span className="text-xs font-bold text-[var(--ink)]">{unit.unitCode}</span>
                        <MasteryIndicatorsRow indicators={unit.indicators} variant="mini" />
                      </div>
                    ))}
                  </div>

                  <Link
                    href={`/guru/siswa/${student.studentId}`}
                    className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-[12px] bg-[var(--forest)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--forest-deep)]"
                  >
                    <span>{copy.detailAction}</span>
                    <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
