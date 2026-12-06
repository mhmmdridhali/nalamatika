'use client';

import Link from 'next/link';
import { useCallback, useMemo, useState, useTransition } from 'react';
import { m } from 'framer-motion';
import { ArrowRight, Check, Play, RotateCcw, Search, Sparkles, Target, X } from 'lucide-react';
import { NalaMascot, type NalaMood } from '@/components/brand/nala-mascot';
import { SpeechBubble } from '@/components/brand/speech-bubble';
import { EmptyAxisState } from '@/components/public/empty-axis-state';
import { StudentUnitDetailContent } from '@/components/student/student-unit-detail';
import { StudyDaysStrip, XpBadge } from '@/components/student/study-badges';
import { Button } from '@/components/ui/button';
import { MasteryIndicatorsRow } from '@/components/ui/mastery-indicators';
import { SideDrawer } from '@/components/ui/side-drawer';
import { StatusBanner } from '@/components/ui/status-banner';
import { getStudentUnitDetailAction } from '@/lib/actions/session';
import { APP_COPY } from '@/lib/config/copy';
import { type StudyStreakSummary } from '@/lib/mastery';
import type { StudentRecommendationItem } from '@/lib/server/progress-service';
import type { StudentRemediationBadge } from '@/lib/server/remediation-service';
import type {
  StudentActiveAttemptBanner,
  StudentUnitDetail,
  StudentUnitListItem,
} from '@/lib/server/student-learning-service';

export interface LearningMapViewProps {
  displayName: string;
  teacherName: string | null;
  totalXp: number;
  streak: StudyStreakSummary;
  recommendations: StudentRecommendationItem[];
  activeAttempt: StudentActiveAttemptBanner | null;
  remediationBadge?: StudentRemediationBadge;
  units: StudentUnitListItem[];
  initialBabCode?: string | null;
  initialUnitDetail?: StudentUnitDetail | null;
}

type GradeFilter = 'all' | 10 | 11 | 12;

const GRADE_OPTIONS: ReadonlyArray<{ value: GradeFilter; label: string }> = [
  { value: 'all', label: APP_COPY.student.gradeFilterAll },
  { value: 10, label: 'X' },
  { value: 11, label: 'XI' },
  { value: 12, label: 'XII' },
];

const GRADE_SECTION_META: Record<10 | 11 | 12, { label: string; title: string; goal: string }> = {
  10: {
    label: 'Kelas X',
    title: 'Fondasi Aljabar & Fungsi',
    goal: 'Menguasai konsep dasar, sifat operasi, dan persamaan awal untuk kelas lanjutan.',
  },
  11: {
    label: 'Kelas XI',
    title: 'Pemodelan, Geometri & Analisis',
    goal: 'Menghubungkan aljabar dengan grafik, trigonometri, dan pemodelan masalah nyata.',
  },
  12: {
    label: 'Kelas XII',
    title: 'Kalkulus, Peluang & Persiapan Lanjut',
    goal: 'Memperdalam penalaran tingkat lanjut dan analisis lintas topik.',
  },
};

// Kurva S Desktop (>= 640px)
const DESKTOP_OFFSETS = [24, 38, 52, 22, -30, -50, -22] as const;
const DESKTOP_SVG_HALF = 120;

// Kurva S Mobile (< 640px): selalu menjauh dari tengah agar ruang teks di sisi seberang lega
const MOBILE_OFFSETS = [40, 50, 40, -40, -50, -40] as const;
const MOBILE_SVG_HALF = 76;

function getDesktopOffsetPx(index: number): number {
  return DESKTOP_OFFSETS[index % DESKTOP_OFFSETS.length] ?? 24;
}

function getMobileOffsetPx(index: number): number {
  return MOBILE_OFFSETS[index % MOBILE_OFFSETS.length] ?? 40;
}

function getUnitProgressSummary(
  unit: StudentUnitListItem,
): 'achieved' | 'in_progress' | 'not_started' {
  const achievedCount = unit.indicators.filter((i) => i.progressStatus === 'achieved').length;
  if (achievedCount === unit.indicators.length && achievedCount > 0) return 'achieved';
  if (unit.indicators.some((i) => i.progressStatus !== 'not_started')) return 'in_progress';
  return 'not_started';
}

function syncBabQueryParam(code: string | null) {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (code) {
    url.searchParams.set('bab', code);
  } else {
    url.searchParams.delete('bab');
  }
  window.history.replaceState(null, '', url.pathname + url.search + url.hash);
}

export function LearningMapView({
  displayName,
  teacherName,
  totalXp,
  streak,
  recommendations,
  activeAttempt,
  remediationBadge = {
    unresolvedCount: 0,
    resolvedCount: 0,
    hasActiveSession: false,
    topUnitCode: null,
    topUnitTitle: null,
  },
  units,
  initialBabCode = null,
  initialUnitDetail = null,
}: LearningMapViewProps) {
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredUnitId, setHoveredUnitId] = useState<string | null>(null);

  // Pisahkan `drawerOpen` dan `selectedCode` agar konten Drawer tetap utuh selama animasi slide-out
  const [drawerOpen, setDrawerOpen] = useState<boolean>(Boolean(initialBabCode));
  const [selectedCode, setSelectedCode] = useState<string | null>(initialBabCode);
  const [detailCache, setDetailCache] = useState<Record<string, StudentUnitDetail>>(() => {
    if (initialUnitDetail) {
      return { [initialUnitDetail.code.toUpperCase()]: initialUnitDetail };
    }
    return {};
  });
  const [drawerError, setDrawerError] = useState<string | null>(
    initialBabCode && !initialUnitDetail ? APP_COPY.student.unitNotFoundDescription : null,
  );
  const [isLoadingDetail, startLoadDetail] = useTransition();

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredUnits = useMemo(() => {
    return units.filter((unit) => {
      if (gradeFilter !== 'all' && unit.grade !== gradeFilter) return false;
      if (!normalizedQuery) return true;
      return (
        unit.code.toLowerCase().includes(normalizedQuery) ||
        unit.title.toLowerCase().includes(normalizedQuery) ||
        unit.summary.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [units, gradeFilter, normalizedQuery]);

  // Tentukan 1 bab prioritas aktif untuk diberi double-ring halo & tag MULAI/LANJUT
  const activeUnitId = useMemo(() => {
    const rec = filteredUnits.find(
      (u) => u.isRecommended && getUnitProgressSummary(u) !== 'achieved',
    );
    if (rec) return rec.id;
    const inProg = filteredUnits.find((u) => getUnitProgressSummary(u) === 'in_progress');
    if (inProg) return inProg.id;
    const notStarted = filteredUnits.find((u) => getUnitProgressSummary(u) === 'not_started');
    return notStarted?.id ?? null;
  }, [filteredUnits]);

  const gradeGroups = useMemo(() => {
    const grades: Array<10 | 11 | 12> = [10, 11, 12];
    return grades
      .map((grade) => ({
        grade,
        items: filteredUnits.filter((unit) => unit.grade === grade),
      }))
      .filter((group) => group.items.length > 0);
  }, [filteredUnits]);

  const allAchieved =
    units.length > 0 && units.every((unit) => getUnitProgressSummary(unit) === 'achieved');

  const nalaMood: NalaMood = allAchieved
    ? 'excited'
    : streak.currentStreak > 0
      ? 'happy'
      : 'standing';

  const nalaMessage = activeAttempt
    ? 'Masih ada sesi yang terbuka. Yuk lanjutkan.'
    : recommendations.length > 0
      ? 'Gurumu memberi rekomendasi bab prioritas hari ini.'
      : allAchieved
        ? 'Semua bab sudah tuntas. Keren sekali!'
        : 'Klik simpul di jalur belajar untuk melihat langkahnya.';

  const openUnitDrawer = useCallback(
    (rawCode: string) => {
      const normalizedKey = rawCode.trim().toUpperCase();
      setSelectedCode(rawCode);
      setDrawerOpen(true);
      setDrawerError(null);
      syncBabQueryParam(rawCode);

      if (detailCache[normalizedKey]) {
        return;
      }

      startLoadDetail(async () => {
        const res = await getStudentUnitDetailAction(rawCode);
        if (!res.ok) {
          setDrawerError(res.error);
          return;
        }
        setDetailCache((prev) => ({
          ...prev,
          [res.data.code.toUpperCase()]: res.data,
          [normalizedKey]: res.data,
        }));
      });
    },
    [detailCache],
  );

  const closeUnitDrawer = useCallback(() => {
    setDrawerOpen(false);
    setDrawerError(null);
    syncBabQueryParam(null);
  }, []);

  const selectedUnitSummary = useMemo(() => {
    if (!selectedCode) return null;
    return units.find((u) => u.code.toUpperCase() === selectedCode.toUpperCase()) ?? null;
  }, [selectedCode, units]);

  const activeDrawerDetail = selectedCode
    ? (detailCache[selectedCode.toUpperCase()] ?? null)
    : null;

  const drawerTitle = activeDrawerDetail
    ? `${activeDrawerDetail.code} · ${activeDrawerDetail.title}`
    : selectedUnitSummary
      ? `${selectedUnitSummary.code} · ${selectedUnitSummary.title}`
      : selectedCode
        ? `Bab ${selectedCode}`
        : 'Detail Bab';

  const drawerSubtitle = activeDrawerDetail
    ? `Kelas ${activeDrawerDetail.grade === 10 ? 'X' : activeDrawerDetail.grade === 11 ? 'XI' : 'XII'} · ${activeDrawerDetail.estMinutes} menit`
    : selectedUnitSummary
      ? `Kelas ${selectedUnitSummary.grade === 10 ? 'X' : selectedUnitSummary.grade === 11 ? 'XI' : 'XII'} · ${selectedUnitSummary.estMinutes} menit`
      : undefined;

  const drawerNextStep = activeDrawerDetail?.nextActivityId
    ? activeDrawerDetail.activities.find(
        (a) => a.id === activeDrawerDetail.nextActivityId && !a.locked,
      )
    : undefined;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header sapaan hangat + Maskot Nala desktop */}
      <header className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--shadow-sm)] sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2.5 sm:space-y-3">
            <div className="space-y-1">
              <h1 className="font-display text-[26px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[34px]">
                {APP_COPY.student.greetingPrefix} {displayName}
              </h1>
              <p className="text-xs text-[var(--ink-muted)] sm:text-sm">
                {APP_COPY.student.teacherLabel}{' '}
                <strong className="text-[var(--ink)]">
                  {teacherName ?? APP_COPY.student.noTeacherLabel}
                </strong>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <XpBadge totalXp={totalXp} />
              <StudyDaysStrip streak={streak} variant="compact" />
            </div>
          </div>

          <div className="hidden shrink-0 items-center gap-3 lg:flex">
            <NalaMascot mood={nalaMood} size={76} animated className="shrink-0" />
            <SpeechBubble tail="left" tone="soft" className="max-w-[260px]">
              <p className="text-sm font-medium text-[var(--ink)]">{nalaMessage}</p>
            </SpeechBubble>
          </div>
        </div>
      </header>

      {/* Strip prioritas ringkas sejajar kiri-kanan (hemat ruang di desktop & mobile) */}
      {(activeAttempt ||
        recommendations.length > 0 ||
        remediationBadge.unresolvedCount > 0 ||
        remediationBadge.hasActiveSession) &&
        (() => {
          const primaryRec = recommendations[0] ?? null;
          const extraRecs = recommendations.slice(1);
          const showRemediation =
            remediationBadge.unresolvedCount > 0 || remediationBadge.hasActiveSession;
          const cardCount =
            (activeAttempt ? 1 : 0) + (primaryRec ? 1 : 0) + (showRemediation ? 1 : 0);
          return (
            <div className="space-y-2">
              <div
                className={
                  cardCount >= 3
                    ? 'grid grid-cols-1 gap-2.5 lg:grid-cols-3'
                    : cardCount === 2
                      ? 'grid grid-cols-1 gap-2.5 md:grid-cols-2'
                      : 'grid grid-cols-1'
                }
              >
                {activeAttempt && (
                  <section
                    aria-label={APP_COPY.student.resumeBannerTitle}
                    className="flex min-w-0 items-center justify-between gap-2.5 rounded-[14px] border border-[var(--forest)]/60 bg-[var(--forest-soft)] px-3.5 py-2.5 sm:px-4"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 shrink-0 rounded-full bg-[var(--forest)]"
                      />
                      <p className="line-clamp-2 text-xs font-semibold text-[var(--ink)] sm:text-sm">
                        <span className="text-[var(--forest)]">Sedang berjalan: </span>
                        {activeAttempt.unitCode} · {activeAttempt.activityTitle}
                      </p>
                    </div>

                    <Link
                      href={`/belajar/${activeAttempt.unitCode}/${activeAttempt.activityId}`}
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-[10px] bg-[var(--forest)] px-3 text-xs font-bold text-[var(--on-forest)] transition-transform hover:brightness-95 active:scale-[0.98]"
                    >
                      <span>Lanjut</span>
                      <ArrowRight size={13} strokeWidth={2.2} aria-hidden="true" />
                    </Link>
                  </section>
                )}

                {primaryRec && (
                  <section
                    aria-label={APP_COPY.student.recommendedBannerTitle}
                    className="flex min-w-0 items-center justify-between gap-2.5 rounded-[14px] border border-[var(--berry)]/60 bg-[var(--berry-soft)] px-3.5 py-2.5 sm:px-4"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Sparkles
                        size={14}
                        strokeWidth={2.2}
                        aria-hidden="true"
                        className="shrink-0 text-[var(--berry)]"
                      />
                      <p
                        title={primaryRec.note ?? undefined}
                        className="line-clamp-2 text-xs font-semibold text-[var(--ink)] sm:text-sm"
                      >
                        <span className="text-[var(--berry)]">Saran guru: </span>
                        {primaryRec.unitCode} · {primaryRec.unitTitle}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => openUnitDrawer(primaryRec.unitCode)}
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-[10px] border border-[var(--berry)]/60 bg-[var(--surface)] px-3 text-xs font-bold text-[var(--ink)] transition-colors hover:bg-[var(--paper)] active:scale-[0.98]"
                    >
                      <span>{APP_COPY.student.recommendedAction}</span>
                      <ArrowRight size={13} strokeWidth={2.2} aria-hidden="true" />
                    </button>
                  </section>
                )}

                {showRemediation && (
                  <section
                    aria-label={APP_COPY.remediation.title}
                    className="flex min-w-0 items-center justify-between gap-2.5 rounded-[14px] border border-[var(--gold-press)]/60 bg-[var(--gold-soft)] px-3.5 py-2.5 sm:px-4"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <RotateCcw
                        size={15}
                        strokeWidth={2.1}
                        aria-hidden="true"
                        className="shrink-0 text-[var(--ink)]"
                      />
                      <p className="line-clamp-2 text-xs font-semibold text-[var(--ink)] sm:text-sm">
                        {remediationBadge.hasActiveSession
                          ? 'Lanjutkan latihan remedial'
                          : `${remediationBadge.unresolvedCount} soal sempat keliru`}
                      </p>
                    </div>

                    <Link
                      href="/belajar/remedial"
                      aria-label={APP_COPY.remediation.mapBannerAction}
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-bold text-[var(--ink)] transition-colors hover:bg-[var(--paper)] active:scale-[0.98]"
                    >
                      <span className="sm:hidden">Latih</span>
                      <span className="hidden sm:inline">
                        {APP_COPY.remediation.mapBannerAction}
                      </span>
                      <ArrowRight size={13} strokeWidth={2.2} aria-hidden="true" />
                    </Link>
                  </section>
                )}
              </div>

              {extraRecs.length > 0 && (
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {extraRecs.map((rec) => (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => openUnitDrawer(rec.unitCode)}
                      title={rec.note ?? undefined}
                      className="inline-flex min-h-[44px] max-w-full items-center gap-1.5 rounded-full border border-[var(--berry)]/50 bg-[var(--berry-soft)] px-3 py-1 text-xs font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--berry)]/15 active:scale-[0.98]"
                    >
                      <Sparkles
                        size={11}
                        strokeWidth={2.2}
                        aria-hidden="true"
                        className="shrink-0 text-[var(--berry)]"
                      />
                      <span className="truncate">
                        Saran guru: {rec.unitCode} · {rec.unitTitle}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })()}

      {units.length === 0 ? (
        <EmptyAxisState
          title={APP_COPY.student.emptyMapTitle}
          description={APP_COPY.student.emptyMapDescription}
          actionHref="/profil"
          actionLabel="Lihat profil akun"
        />
      ) : (
        <section aria-labelledby="learning-map-heading" className="space-y-5">
          {/* Toolbar Filter Kelas Instan & Cari Bab */}
          <div className="flex flex-col gap-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-3.5 shadow-[var(--shadow-sm)] sm:p-4 lg:flex-row lg:items-center lg:justify-between">
            <h2
              id="learning-map-heading"
              className="font-display text-lg font-bold text-[var(--ink)] sm:text-xl"
            >
              Peta belajar{' '}
              <span className="tabular-nums text-sm font-semibold text-[var(--ink-muted)]">
                ({filteredUnits.length} bab)
              </span>
            </h2>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div
                role="group"
                aria-label="Filter kelas"
                className="inline-flex rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-1"
              >
                {GRADE_OPTIONS.map((opt) => {
                  const active = gradeFilter === opt.value;
                  return (
                    <button
                      key={String(opt.value)}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setGradeFilter(opt.value)}
                      className={[
                        'relative min-h-[44px] flex-1 whitespace-nowrap rounded-[9px] px-2 text-xs font-semibold transition-colors sm:flex-none sm:px-3 sm:text-sm',
                        active
                          ? 'text-[var(--on-forest)]'
                          : 'text-[var(--ink-muted)] hover:text-[var(--ink)]',
                      ].join(' ')}
                    >
                      {active && (
                        <m.span
                          layoutId="student-grade-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-[9px] bg-[var(--forest)]"
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-[1]">
                        {opt.value === 'all' ? opt.label : `Kelas ${opt.label}`}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="relative min-w-[210px]">
                <Search
                  size={16}
                  strokeWidth={1.85}
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--ink-muted)]"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari judul atau kode bab..."
                  aria-label="Cari bab belajar"
                  className="min-h-[44px] w-full rounded-[12px] border border-[var(--line)] bg-[var(--paper)] pr-11 pl-9 text-base text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus-visible:border-[var(--forest)] focus-visible:ring-2 focus-visible:ring-[var(--forest)]/25 sm:text-sm"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Hapus pencarian"
                    className="absolute top-1/2 right-0 inline-flex h-11 w-11 min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center rounded-[10px] text-[var(--ink-muted)] hover:bg-[var(--surface)] hover:text-[var(--ink)]"
                  >
                    <X size={15} strokeWidth={2} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {filteredUnits.length === 0 ? (
            <div className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-6 text-center sm:p-8">
              <p className="font-display text-lg font-bold text-[var(--ink)]">
                {searchQuery.trim()
                  ? `Bab "${searchQuery.trim()}" tidak ditemukan`
                  : APP_COPY.student.emptyFilterTitle}
              </p>
              <p className="mt-1 text-sm text-[var(--ink-muted)]">
                {APP_COPY.student.emptyFilterDescription}
              </p>
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => {
                    setGradeFilter('all');
                    setSearchQuery('');
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
                >
                  Tampilkan semua bab
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-8">
              {gradeGroups.map((group) => {
                const sectionMeta = GRADE_SECTION_META[group.grade];
                const completedCount = group.items.filter(
                  (u) => getUnitProgressSummary(u) === 'achieved',
                ).length;
                const progressPct = Math.round(
                  (completedCount / Math.max(1, group.items.length)) * 100,
                );

                return (
                  <section
                    key={group.grade}
                    className="overflow-hidden rounded-[24px] border border-[var(--line)] bg-[var(--surface)]/92 p-4 shadow-[var(--shadow-sm)] sm:p-8"
                  >
                    {/* Header Bab ala BelajarInggris */}
                    <div className="space-y-3.5 border-b border-[var(--line)] pb-5 sm:space-y-4 sm:pb-6">
                      <div className="flex flex-wrap items-start justify-between gap-2.5">
                        <div className="space-y-1">
                          <p className="font-display text-xs font-bold tracking-wider text-[var(--forest)] uppercase">
                            {sectionMeta.label}
                          </p>
                          <h3 className="font-display text-xl font-bold text-[var(--ink)] sm:text-2xl">
                            {sectionMeta.title}
                          </h3>
                          <p className="inline-flex items-center gap-1.5 text-xs text-[var(--ink-muted)] sm:text-sm">
                            <Target
                              size={14}
                              strokeWidth={1.9}
                              aria-hidden="true"
                              className="shrink-0 text-[var(--berry)]"
                            />
                            <span>{sectionMeta.goal}</span>
                          </p>
                        </div>

                        <span className="tabular-nums text-xs font-semibold text-[var(--ink-muted)] sm:text-sm">
                          {completedCount}/{group.items.length} selesai
                        </span>
                      </div>

                      <div
                        role="progressbar"
                        aria-label={`Kemajuan ${sectionMeta.label}`}
                        aria-valuenow={progressPct}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--line)]"
                      >
                        <div
                          className="h-full rounded-full bg-[var(--forest)] transition-[width] duration-300"
                          style={{ width: `${Math.max(4, progressPct)}%` }}
                        />
                      </div>
                    </div>

                    {/* Jalur kurva S bertitik terpusat (seragam di Mobile & Desktop) */}
                    <ol className="mx-auto max-w-[700px] pt-7 pb-3 sm:pt-8 sm:pb-4">
                      {group.items.map((unit, idx) => {
                        const state = getUnitProgressSummary(unit);
                        const isLast = idx === group.items.length - 1;
                        const isActiveNode = unit.id === activeUnitId;
                        const isHovered = hoveredUnitId === unit.id;
                        const isDrawerSelected =
                          drawerOpen && selectedCode?.toUpperCase() === unit.code.toUpperCase();

                        const desktopOffset = getDesktopOffsetPx(idx);
                        const nextDesktopOffset = getDesktopOffsetPx(idx + 1);
                        const desktopLabelOnLeft = desktopOffset >= 0;

                        const mobileOffset = getMobileOffsetPx(idx);
                        const nextMobileOffset = getMobileOffsetPx(idx + 1);
                        const mobileLabelOnLeft = mobileOffset >= 0;

                        const dx1 = DESKTOP_SVG_HALF + desktopOffset;
                        const dx2 = DESKTOP_SVG_HALF + nextDesktopOffset;

                        const mx1 = MOBILE_SVG_HALF + mobileOffset;
                        const mx2 = MOBILE_SVG_HALF + nextMobileOffset;

                        const desktopNodeContent =
                          state === 'achieved' && !isActiveNode ? (
                            <span className="flex h-[60px] w-[60px] items-center justify-center rounded-full bg-[var(--forest)] text-[var(--on-forest)]">
                              <Check size={24} strokeWidth={2.75} aria-hidden="true" />
                            </span>
                          ) : isActiveNode ? (
                            <span className="flex h-[62px] w-[62px] items-center justify-center rounded-full bg-[var(--forest)] text-[var(--on-forest)] shadow-[0_6px_18px_rgba(47,111,87,0.28)]">
                              <Play
                                size={24}
                                fill="currentColor"
                                aria-hidden="true"
                                className="translate-x-[1.5px]"
                              />
                            </span>
                          ) : state === 'in_progress' ? (
                            <span className="font-display tabular-nums flex h-[60px] w-[60px] items-center justify-center rounded-full bg-[var(--forest-soft)] text-lg font-extrabold text-[var(--forest)]">
                              {idx + 1}
                            </span>
                          ) : (
                            <span className="font-display tabular-nums flex h-[60px] w-[60px] items-center justify-center rounded-full text-lg font-bold text-[var(--ink-muted)]">
                              {idx + 1}
                            </span>
                          );

                        const mobileNodeContent =
                          state === 'achieved' && !isActiveNode ? (
                            <span className="flex h-[46px] w-[46px] items-center justify-center rounded-full bg-[var(--forest)] text-[var(--on-forest)]">
                              <Check size={20} strokeWidth={2.75} aria-hidden="true" />
                            </span>
                          ) : isActiveNode ? (
                            <span className="flex h-[48px] w-[48px] items-center justify-center rounded-full bg-[var(--forest)] text-[var(--on-forest)] shadow-[0_5px_14px_rgba(47,111,87,0.28)]">
                              <Play
                                size={19}
                                fill="currentColor"
                                aria-hidden="true"
                                className="translate-x-[1.5px]"
                              />
                            </span>
                          ) : state === 'in_progress' ? (
                            <span className="font-display tabular-nums flex h-[46px] w-[46px] items-center justify-center rounded-full bg-[var(--forest-soft)] text-base font-extrabold text-[var(--forest)]">
                              {idx + 1}
                            </span>
                          ) : (
                            <span className="font-display tabular-nums flex h-[46px] w-[46px] items-center justify-center rounded-full text-base font-bold text-[var(--ink-muted)]">
                              {idx + 1}
                            </span>
                          );

                        const nodeRingClass = isActiveNode
                          ? 'rounded-full border-2 border-[var(--forest)] bg-[var(--surface)] p-[3px] sm:p-[4px]'
                          : unit.isRecommended
                            ? 'rounded-full border-2 border-[var(--berry)] bg-[var(--surface)] p-[3px] sm:p-[4px]'
                            : state === 'achieved'
                              ? 'rounded-full border-2 border-[var(--forest)]/35 bg-[var(--surface)] p-[3px] sm:p-[4px]'
                              : state === 'in_progress'
                                ? 'rounded-full border-2 border-[var(--forest)] bg-[var(--surface)] p-[3px]'
                                : 'rounded-full border-2 border-dashed border-[var(--line-strong)] bg-[var(--surface)] p-[2px]';

                        return (
                          <li key={unit.id} className={isActiveNode ? 'pt-9 sm:pt-10' : undefined}>
                            {/* Tampilan Desktop/Tablet (>= 640px) */}
                            <div className="hidden flex-col items-center sm:flex">
                              <div
                                style={{ transform: `translateX(${desktopOffset}px)` }}
                                className="relative flex items-center justify-center transition-transform duration-200"
                              >
                                {isActiveNode && (
                                  <span
                                    aria-hidden="true"
                                    className="animate-nala-hop pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 rounded-full bg-[var(--forest)] px-3 py-1 text-[11px] font-extrabold tracking-wider whitespace-nowrap text-[var(--on-forest)] shadow-[var(--shadow-sm)]"
                                  >
                                    {state === 'in_progress' ? 'LANJUT' : 'MULAI'}
                                    <span className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 bg-[var(--forest)]" />
                                  </span>
                                )}

                                <button
                                  type="button"
                                  onClick={() => openUnitDrawer(unit.code)}
                                  onMouseEnter={() => setHoveredUnitId(unit.id)}
                                  onMouseLeave={() => setHoveredUnitId(null)}
                                  onFocus={() => setHoveredUnitId(unit.id)}
                                  onBlur={() => setHoveredUnitId(null)}
                                  className={[
                                    'group absolute top-1/2 w-[215px] -translate-y-1/2 cursor-pointer rounded-[14px] px-3 py-2 transition-colors focus-visible:ring-2 focus-visible:ring-[var(--forest)] md:w-[248px]',
                                    desktopLabelOnLeft
                                      ? 'right-full mr-4 text-right'
                                      : 'left-full ml-4 text-left',
                                    isDrawerSelected || isHovered
                                      ? 'bg-[var(--paper)]'
                                      : 'hover:bg-[var(--paper)]/80',
                                  ].join(' ')}
                                >
                                  <div
                                    className={[
                                      'flex flex-wrap items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase',
                                      desktopLabelOnLeft ? 'justify-end' : 'justify-start',
                                    ].join(' ')}
                                  >
                                    <span className="text-[var(--forest)]">Bab {unit.code}</span>
                                    <span className="text-[var(--ink-muted)]">
                                      · {unit.estMinutes} mnt
                                    </span>
                                    {unit.isRecommended && (
                                      <Sparkles
                                        size={12}
                                        strokeWidth={2.2}
                                        aria-label={APP_COPY.student.recommendedBadge}
                                        className="text-[var(--berry)]"
                                      />
                                    )}
                                  </div>
                                  <p className="font-display mt-0.5 text-base leading-snug font-bold text-[var(--ink)] group-hover:text-[var(--forest)]">
                                    {unit.title}
                                  </p>
                                  <div
                                    className={[
                                      'mt-1.5 flex',
                                      desktopLabelOnLeft ? 'justify-end' : 'justify-start',
                                    ].join(' ')}
                                  >
                                    <MasteryIndicatorsRow
                                      indicators={unit.indicators}
                                      variant="mini"
                                    />
                                  </div>
                                </button>

                                <button
                                  type="button"
                                  tabIndex={-1}
                                  aria-hidden="true"
                                  onClick={() => openUnitDrawer(unit.code)}
                                  onMouseEnter={() => setHoveredUnitId(unit.id)}
                                  onMouseLeave={() => setHoveredUnitId(null)}
                                  className={[
                                    'relative z-10 inline-flex cursor-pointer items-center justify-center transition-transform duration-150 active:scale-95',
                                    nodeRingClass,
                                    isHovered || isDrawerSelected ? 'scale-105' : '',
                                  ].join(' ')}
                                >
                                  {desktopNodeContent}
                                </button>
                              </div>

                              {!isLast && (
                                <svg
                                  width={DESKTOP_SVG_HALF * 2}
                                  height="56"
                                  viewBox={`0 0 ${DESKTOP_SVG_HALF * 2} 56`}
                                  aria-hidden="true"
                                  className="-my-1 block shrink-0 overflow-visible"
                                  fill="none"
                                >
                                  <path
                                    d={`M ${dx1} 4 C ${dx1} 28, ${dx2} 28, ${dx2} 52`}
                                    stroke={
                                      state === 'achieved' || isHovered
                                        ? 'var(--forest)'
                                        : 'var(--line-strong)'
                                    }
                                    strokeWidth="4"
                                    strokeDasharray="1 10"
                                    strokeLinecap="round"
                                  />
                                </svg>
                              )}
                            </div>

                            {/* Tampilan Mobile (< 640px): Kurva S terpusat ala BelajarInggris */}
                            <div className="flex flex-col items-center sm:hidden">
                              <div
                                style={{ transform: `translateX(${mobileOffset}px)` }}
                                className="relative flex items-center justify-center"
                              >
                                {isActiveNode && (
                                  <span
                                    aria-hidden="true"
                                    className="animate-nala-hop pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 rounded-full bg-[var(--forest)] px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider whitespace-nowrap text-[var(--on-forest)] shadow-[var(--shadow-sm)]"
                                  >
                                    {state === 'in_progress' ? 'LANJUT' : 'MULAI'}
                                    <span className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 bg-[var(--forest)]" />
                                  </span>
                                )}

                                <button
                                  type="button"
                                  onClick={() => openUnitDrawer(unit.code)}
                                  className={[
                                    'absolute top-1/2 w-[128px] -translate-y-1/2 cursor-pointer rounded-[12px] px-2 py-1.5 transition-colors min-[400px]:w-[144px] focus-visible:ring-2 focus-visible:ring-[var(--forest)] active:bg-[var(--paper)]',
                                    mobileLabelOnLeft
                                      ? 'right-full mr-2.5 text-right'
                                      : 'left-full ml-2.5 text-left',
                                    isDrawerSelected ? 'bg-[var(--paper)]' : '',
                                  ].join(' ')}
                                >
                                  <div
                                    className={[
                                      'flex flex-wrap items-center gap-1 text-[10px] font-bold tracking-wider uppercase',
                                      mobileLabelOnLeft ? 'justify-end' : 'justify-start',
                                    ].join(' ')}
                                  >
                                    <span className="text-[var(--forest)]">Bab {unit.code}</span>
                                    {unit.isRecommended && (
                                      <Sparkles
                                        size={11}
                                        strokeWidth={2.2}
                                        aria-label={APP_COPY.student.recommendedBadge}
                                        className="text-[var(--berry)]"
                                      />
                                    )}
                                  </div>
                                  <p className="font-display mt-0.5 line-clamp-2 text-sm leading-snug font-bold text-[var(--ink)]">
                                    {unit.title}
                                  </p>
                                  <div
                                    className={[
                                      'mt-1 flex',
                                      mobileLabelOnLeft ? 'justify-end' : 'justify-start',
                                    ].join(' ')}
                                  >
                                    <MasteryIndicatorsRow
                                      indicators={unit.indicators}
                                      variant="mini"
                                    />
                                  </div>
                                </button>

                                <button
                                  type="button"
                                  tabIndex={-1}
                                  aria-hidden="true"
                                  onClick={() => openUnitDrawer(unit.code)}
                                  className={[
                                    'relative z-10 inline-flex cursor-pointer items-center justify-center active:scale-95',
                                    nodeRingClass,
                                  ].join(' ')}
                                >
                                  {mobileNodeContent}
                                </button>
                              </div>

                              {!isLast && (
                                <svg
                                  width={MOBILE_SVG_HALF * 2}
                                  height="48"
                                  viewBox={`0 0 ${MOBILE_SVG_HALF * 2} 48`}
                                  aria-hidden="true"
                                  className="-my-0.5 block shrink-0 overflow-visible"
                                  fill="none"
                                >
                                  <path
                                    d={`M ${mx1} 4 C ${mx1} 24, ${mx2} 24, ${mx2} 44`}
                                    stroke={
                                      state === 'achieved' ? 'var(--forest)' : 'var(--line-strong)'
                                    }
                                    strokeWidth="3.5"
                                    strokeDasharray="1 9"
                                    strokeLinecap="round"
                                  />
                                </svg>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  </section>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Side Drawer (Desktop slide-in/out kanan) / Bottom Sheet (Mobile naik/turun) */}
      <SideDrawer
        open={drawerOpen && Boolean(selectedCode)}
        onClose={closeUnitDrawer}
        title={drawerTitle}
        subtitle={drawerSubtitle}
        width="xl"
        footer={
          activeDrawerDetail && drawerNextStep ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--ink-muted)]">Langkah berikutnya</p>
                <p className="truncate font-display text-sm font-bold text-[var(--ink)]">
                  {drawerNextStep.title}
                </p>
              </div>
              <Link
                href={`/belajar/${activeDrawerDetail.code}/${drawerNextStep.id}`}
                prefetch={false}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-[12px] border border-transparent border-b-2 border-b-[var(--forest-press)] bg-[var(--forest)] px-5 py-2 text-sm font-semibold text-[var(--on-forest)] hover:brightness-95 active:translate-y-[1px]"
              >
                <span>
                  {drawerNextStep.hasInProgressAttempt
                    ? APP_COPY.student.unitDetail.continueAction
                    : APP_COPY.student.unitDetail.startAction}
                </span>
                <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>
          ) : undefined
        }
      >
        {isLoadingDetail && !activeDrawerDetail ? (
          <div className="space-y-4" aria-busy="true" aria-label="Memuat detail bab">
            <div className="h-10 w-52 animate-pulse rounded-[12px] bg-[var(--paper)]" />
            <div className="h-64 animate-pulse rounded-[18px] bg-[var(--paper)]" />
          </div>
        ) : drawerError ? (
          <div className="space-y-4">
            <StatusBanner tone="bad">{drawerError}</StatusBanner>
            {selectedCode && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => openUnitDrawer(selectedCode)}
              >
                Coba muat ulang
              </Button>
            )}
          </div>
        ) : activeDrawerDetail ? (
          <StudentUnitDetailContent
            key={activeDrawerDetail.id}
            unit={activeDrawerDetail}
            inDrawer
            onSelectUnitCode={openUnitDrawer}
          />
        ) : null}
      </SideDrawer>
    </div>
  );
}
