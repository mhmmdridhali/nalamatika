'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useState } from 'react';
import { Download, Eye, Settings, Star } from 'lucide-react';
import { StudentDetailView, type DetailTabKey } from '@/components/teacher/student-detail-view';
import {
  StudentExportModal,
  type ExportStudentOption,
} from '@/components/teacher/student-export-modal';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { SideDrawer } from '@/components/ui/side-drawer';
import { StatusBanner } from '@/components/ui/status-banner';
import { getTeacherStudentDetailAction } from '@/lib/actions/teacher';
import { APP_COPY } from '@/lib/config/copy';
import { addCalendarDays, formatDateTimeInTimeZone } from '@/lib/mastery/streak';
import type {
  TeacherStudentDetailData,
  TeacherStudentListItem,
  TeacherStudentsListResult,
} from '@/lib/server/teacher-service';

type StudentQuickFilter = 'all' | 'pendingEssays' | 'inactive7d';

interface StudentsListViewProps {
  initialData: TeacherStudentsListResult;
  initialQuery?: string;
  initialDetail?: TeacherStudentDetailData | null;
  initialDetailTab?: DetailTabKey;
}

export function StudentsListView({
  initialData,
  initialQuery = '',
  initialDetail = null,
  initialDetailTab = 'ringkasan',
}: StudentsListViewProps) {
  const router = useRouter();
  const copy = APP_COPY.teacher.studentsList;

  const [query, setQuery] = useState(initialQuery);
  const [quickFilter, setQuickFilter] = useState<StudentQuickFilter>('all');
  const [exportOpen, setExportOpen] = useState(false);

  // State SideDrawer terpisah agar isi tetap terlihat saat slide-out
  const [drawerOpen, setDrawerOpen] = useState(Boolean(initialDetail));
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
    initialDetail?.student.id ?? null,
  );
  const [selectedStudentName, setSelectedStudentName] = useState<string>(
    initialDetail?.student.fullName ?? '',
  );
  const [drawerTab, setDrawerTab] = useState<DetailTabKey>(initialDetailTab);
  const [drawerDetail, setDrawerDetail] = useState<TeacherStudentDetailData | null>(initialDetail);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [drawerError, setDrawerError] = useState<string | null>(null);

  const sevenDaysAgoKey = useMemo(() => {
    const todayKey = initialData.students[0]?.streak.todayKey ?? '1970-01-01';
    return addCalendarDays(todayKey, -6);
  }, [initialData.students]);

  const isActiveLastSevenDays = useCallback(
    (student: TeacherStudentListItem) => {
      if (student.streak.studiedToday) return true;
      if (student.streak.currentWeekDays.some((d) => d.studied)) return true;
      if (student.lastActivityAt && student.lastActivityAt.slice(0, 10) >= sevenDaysAgoKey) {
        return true;
      }
      return false;
    },
    [sevenDaysAgoKey],
  );

  const filteredStudents = useMemo(() => {
    return initialData.students.filter((student) => {
      if (quickFilter === 'pendingEssays' && student.pendingEssaysCount < 1) return false;
      if (quickFilter === 'inactive7d' && isActiveLastSevenDays(student)) return false;
      return true;
    });
  }, [initialData.students, quickFilter, isActiveLastSevenDays]);

  const exportStudentOptions = useMemo<ExportStudentOption[]>(
    () =>
      initialData.students.map((s) => ({
        studentId: s.studentId,
        fullName: s.fullName,
        pendingEssaysCount: s.pendingEssaysCount,
        activeLastSevenDays: isActiveLastSevenDays(s),
      })),
    [initialData.students, isActiveLastSevenDays],
  );

  const openStudentDrawer = useCallback(
    async (studentId: string, studentName: string, tab: DetailTabKey = 'ringkasan') => {
      setSelectedStudentId(studentId);
      setSelectedStudentName(studentName);
      setDrawerTab(tab);
      setDrawerOpen(true);
      setDrawerError(null);

      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.set('detail', studentId);
        url.searchParams.set('tab', tab);
        window.history.replaceState(null, '', url.pathname + url.search);
      }

      if (drawerDetail?.student.id === studentId && !drawerError) {
        return;
      }

      setDrawerLoading(true);
      const res = await getTeacherStudentDetailAction(studentId);
      if (!res.ok) {
        setDrawerError(res.error);
        setDrawerDetail(null);
      } else {
        setDrawerDetail(res.data);
      }
      setDrawerLoading(false);
    },
    [drawerDetail?.student.id, drawerError],
  );

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('detail');
      url.searchParams.delete('tab');
      const qs = url.searchParams.toString();
      window.history.replaceState(null, '', qs ? `${url.pathname}?${qs}` : url.pathname);
    }
  }, []);

  const refreshActiveDrawer = useCallback(async () => {
    if (!selectedStudentId) return;
    const res = await getTeacherStudentDetailAction(selectedStudentId);
    if (res.ok) {
      setDrawerDetail(res.data);
    }
    router.refresh();
  }, [selectedStudentId, router]);

  const columns: DataTableColumn<TeacherStudentListItem>[] = useMemo(
    () => [
      {
        key: 'name',
        header: 'Siswa',
        sortable: true,
        sortValue: (row) => row.fullName,
        cell: (row) => (
          <div className="min-w-0 space-y-0.5">
            <p className="font-display text-sm font-bold text-[var(--ink)] sm:text-base">
              {row.fullName}
            </p>
            <p className="text-xs text-[var(--ink-muted)]">
              {row.lastActivityAt
                ? `Aktif: ${formatDateTimeInTimeZone(row.lastActivityAt, initialData.timezone)}`
                : 'Belum ada aktivitas kuis'}
            </p>
          </div>
        ),
      },
      {
        key: 'xp',
        header: 'Poin',
        sortable: true,
        sortValue: (row) => row.totalXp,
        cellClassName: 'whitespace-nowrap',
        cell: (row) => (
          <span
            aria-label={`${row.totalXp} poin`}
            className="tabular-nums inline-flex min-h-[28px] items-center gap-1 rounded-full border border-[var(--berry)]/45 bg-[var(--berry-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--ink)]"
          >
            <Star
              size={12}
              strokeWidth={2}
              aria-hidden="true"
              className="shrink-0 fill-[var(--berry)] text-[var(--berry)]"
            />
            <span>{row.totalXp}</span>
          </span>
        ),
      },
      {
        key: 'studyDays',
        header: 'Hari belajar',
        sortable: true,
        sortValue: (row) => row.streak.totalStudyDays,
        cellClassName: 'whitespace-nowrap',
        cell: (row) => (
          <div className="space-y-0.5">
            <span className="tabular-nums text-sm font-semibold text-[var(--ink)]">
              {row.streak.totalStudyDays} hari
            </span>
            {row.streak.currentStreak > 0 && (
              <span className="tabular-nums block text-[11px] text-[var(--ink-muted)]">
                {row.streak.currentStreak} hari beruntun
              </span>
            )}
          </div>
        ),
      },
      {
        key: 'mastery',
        header: 'Indikator',
        sortable: true,
        sortValue: (row) => row.achievedLevelsCount,
        cellClassName: 'whitespace-nowrap',
        cell: (row) => (
          <div className="space-y-0.5">
            <span className="tabular-nums text-sm font-bold text-[var(--ink)]">
              {row.achievedLevelsCount}/{row.totalPossibleLevels}
            </span>
            <span className="block text-[11px] text-[var(--ink-muted)]">tercapai</span>
          </div>
        ),
      },
      {
        key: 'essays',
        header: 'Penilaian uraian',
        sortable: true,
        sortValue: (row) => row.pendingEssaysCount,
        cellClassName: 'whitespace-nowrap',
        cell: (row) =>
          row.pendingEssaysCount > 0 ? (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                void openStudentDrawer(row.studentId, row.fullName, 'uraian');
              }}
              className="tabular-nums inline-flex min-h-[28px] items-center rounded-full bg-[var(--berry-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--berry)] transition-opacity hover:opacity-85"
            >
              {row.pendingEssaysCount} belum dinilai
            </button>
          ) : (
            <span className="text-xs text-[var(--ink-muted)]">Tidak ada</span>
          ),
      },
      {
        key: 'action',
        header: 'Aksi',
        align: 'right',
        cellClassName: 'whitespace-nowrap',
        cell: (row) => (
          <div className="flex justify-end" onClick={(event) => event.stopPropagation()}>
            <button
              type="button"
              onClick={() => void openStudentDrawer(row.studentId, row.fullName, 'ringkasan')}
              title={`Lihat detail ${row.fullName}`}
              aria-label={`Lihat detail ${row.fullName}`}
              className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-[9px] border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] transition-colors hover:border-[var(--forest)] hover:bg-[var(--forest-soft)] hover:text-[var(--forest)]"
            >
              <Eye size={16} strokeWidth={1.85} aria-hidden="true" />
            </button>
          </div>
        ),
      },
    ],
    [initialData.timezone, openStudentDrawer],
  );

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
      <DataTable
        data={filteredStudents}
        columns={columns}
        rowKey={(row) => row.studentId}
        caption="Tabel daftar siswa aktif bimbingan guru"
        searchable={true}
        searchPlaceholder={copy.searchPlaceholder}
        searchQuery={query}
        onSearchQueryChange={setQuery}
        getSearchText={(row) => row.fullName}
        pageSize={10}
        onRowClick={(row) => {
          void openStudentDrawer(row.studentId, row.fullName, 'ringkasan');
        }}
        filterSlot={
          <div
            className="inline-flex flex-wrap items-center gap-1 rounded-[11px] border border-[var(--line)] bg-[var(--surface-soft)] p-1"
            role="group"
            aria-label="Filter siswa"
          >
            {(
              [
                { key: 'all', label: `Semua (${initialData.students.length})` },
                { key: 'pendingEssays', label: 'Uraian menunggu' },
                { key: 'inactive7d', label: 'Belum aktif 7 hari' },
              ] as const
            ).map((opt) => {
              const active = quickFilter === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setQuickFilter(opt.key)}
                  aria-pressed={active}
                  className={[
                    'min-h-[30px] rounded-[8px] px-2.5 text-xs font-semibold transition-colors',
                    active
                      ? 'bg-[var(--forest)] text-[var(--on-forest)]'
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
            onClick={() => setExportOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[11px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)] hover:text-[var(--forest)] sm:text-sm"
          >
            <Download size={15} strokeWidth={1.85} aria-hidden="true" />
            <span>Ekspor Excel</span>
          </button>
        }
        emptyState={<StatusBanner tone="info">{copy.emptyFiltered}</StatusBanner>}
      />

      <SideDrawer
        open={drawerOpen}
        onClose={closeDrawer}
        title={drawerDetail?.student.fullName ?? selectedStudentName ?? 'Detail siswa'}
        subtitle="Pantau progres per bab, nilai uraian, beri arahan, atau buat laporan PDF."
        width="xl"
      >
        {drawerLoading && !drawerDetail ? (
          <div className="space-y-4">
            <div className="h-24 animate-pulse rounded-[16px] bg-[var(--surface-soft)]" />
            <div className="h-12 animate-pulse rounded-[14px] bg-[var(--surface-soft)]" />
            <div className="h-52 animate-pulse rounded-[16px] bg-[var(--surface-soft)]" />
          </div>
        ) : drawerError ? (
          <StatusBanner tone="bad">{drawerError}</StatusBanner>
        ) : drawerDetail ? (
          <StudentDetailView
            key={`${drawerDetail.student.id}-${drawerTab}`}
            detail={drawerDetail}
            initialTab={drawerTab}
            inDrawer={true}
            onDataChanged={refreshActiveDrawer}
          />
        ) : null}
      </SideDrawer>

      <StudentExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        students={exportStudentOptions}
      />
    </div>
  );
}
