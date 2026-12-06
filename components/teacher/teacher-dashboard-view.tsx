'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useRef, useState } from 'react';
import { m, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  FileText,
  FileUp,
  KeyRound,
  Settings,
  TrendingUp,
  Users,
} from 'lucide-react';
import { StudentDetailView, type DetailTabKey } from '@/components/teacher/student-detail-view';
import { SideDrawer } from '@/components/ui/side-drawer';
import { StatusBanner } from '@/components/ui/status-banner';
import { useToast } from '@/components/ui/toast-provider';
import { getTeacherStudentDetailAction } from '@/lib/actions/teacher';
import { APP_COPY } from '@/lib/config/copy';
import { formatInviteCode } from '@/lib/invite/code';
import { MASTERY_LEVEL_META } from '@/lib/mastery/rules';
import { formatDateInTimeZone, formatDateTimeInTimeZone } from '@/lib/mastery/streak';
import type { TeacherDashboardData, TeacherStudentDetailData } from '@/lib/server/teacher-service';

export interface TeacherDashboardViewProps {
  dashboard: TeacherDashboardData;
}

export function TeacherDashboardView({ dashboard }: TeacherDashboardViewProps) {
  const router = useRouter();
  const { toast } = useToast();
  const shouldReduceMotion = useReducedMotion();
  const copy = APP_COPY.teacher.dashboard;

  const [copiedCode, setCopiedCode] = useState(false);
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(
    Math.max(0, dashboard.dailyActivity7d.length - 1),
  );

  // State SideDrawer terpisah agar isi tetap tampil selama animasi slide-out
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerStudentId, setDrawerStudentId] = useState<string | null>(null);
  const [drawerStudentName, setDrawerStudentName] = useState<string>('');
  const [drawerTab, setDrawerTab] = useState<DetailTabKey>('ringkasan');
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [drawerError, setDrawerError] = useState<string | null>(null);
  const [drawerDetail, setDrawerDetail] = useState<TeacherStudentDetailData | null>(null);
  const requestSeqRef = useRef(0);

  const maxDailySessions = Math.max(
    1,
    ...dashboard.dailyActivity7d.map((pt) => Math.max(pt.activeStudents, pt.finishedSessions)),
  );
  const focusedDay =
    dashboard.dailyActivity7d[selectedDayIndex] ?? dashboard.dailyActivity7d.at(-1);

  const weeklyActivePct =
    dashboard.activeStudentsCount > 0
      ? Math.round((dashboard.activeThisWeekCount / dashboard.activeStudentsCount) * 100)
      : 0;

  async function handleCopyCode() {
    if (!dashboard.inviteCode) return;
    try {
      await navigator.clipboard.writeText(dashboard.inviteCode);
      setCopiedCode(true);
      toast({
        title: 'Kode guru disalin',
        description: `Kode ${formatInviteCode(dashboard.inviteCode)} siap dibagikan ke siswa.`,
        tone: 'success',
      });
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      toast({
        title: 'Gagal menyalin kode otomatis',
        description: 'Silakan salin kode secara manual.',
        tone: 'error',
      });
    }
  }

  const openStudentDrawer = useCallback(
    async (studentId: string, studentName: string, initialTab: DetailTabKey) => {
      const seq = ++requestSeqRef.current;
      setDrawerStudentId(studentId);
      setDrawerStudentName(studentName);
      setDrawerTab(initialTab);
      setDrawerOpen(true);
      setDrawerLoading(true);
      setDrawerError(null);
      setDrawerDetail((prev) => (prev?.student.id === studentId ? prev : null));

      const res = await getTeacherStudentDetailAction(studentId);
      if (seq !== requestSeqRef.current) return;
      if (!res.ok) {
        setDrawerError(res.error);
        setDrawerDetail(null);
      } else {
        setDrawerDetail(res.data);
      }
      setDrawerLoading(false);
    },
    [],
  );

  const refreshActiveDrawer = useCallback(async () => {
    if (!drawerStudentId) return;
    const seq = ++requestSeqRef.current;
    const res = await getTeacherStudentDetailAction(drawerStudentId);
    if (seq !== requestSeqRef.current) return;
    if (res.ok) {
      setDrawerDetail(res.data);
    }
    router.refresh();
  }, [drawerStudentId, router]);

  const kpiCards = [
    {
      key: 'active-students',
      label: copy.statActiveStudents,
      value: dashboard.activeStudentsCount,
      hint: dashboard.activeStudentsCount > 0 ? 'Lihat daftar siswa →' : 'Bagikan kode kelas',
      href: '/guru/siswa',
      valueClass: 'text-[var(--ink)]',
      iconBg: 'bg-[var(--forest-soft)] text-[var(--forest)]',
      Icon: Users,
    },
    {
      key: 'active-week',
      label: copy.statActiveWeek,
      value: dashboard.activeThisWeekCount,
      hint:
        dashboard.activeStudentsCount > 0
          ? `${weeklyActivePct}% aktif pekan ini`
          : 'Belum ada siswa',
      href: '/guru/siswa',
      valueClass: 'text-[var(--forest)]',
      iconBg: 'bg-[var(--ok-soft)] text-[var(--ok)]',
      Icon: TrendingUp,
    },
    {
      key: 'pending-essays',
      label: copy.statPendingEssays,
      value: dashboard.pendingEssaysCount,
      hint: dashboard.pendingEssaysCount > 0 ? 'Perlu dinilai segera →' : 'Semua sudah dinilai',
      href: '#pending-essays-heading',
      valueClass: dashboard.pendingEssaysCount > 0 ? 'text-[var(--berry)]' : 'text-[var(--ink)]',
      iconBg: 'bg-[var(--berry-soft)] text-[var(--berry)]',
      Icon: FileText,
    },
    {
      key: 'inactive-students',
      label: copy.statInactiveSevenDays,
      value: dashboard.inactiveSevenDaysCount,
      hint: dashboard.inactiveSevenDaysCount > 0 ? 'Perlu tindak lanjut →' : 'Semua siswa rutin',
      href: '#inactive-students-heading',
      valueClass:
        dashboard.inactiveSevenDaysCount > 0 ? 'text-[var(--lvl-2-fg)]' : 'text-[var(--ink)]',
      iconBg: 'bg-[var(--gold-soft)] text-[var(--lvl-2-fg)]',
      Icon: Clock3,
    },
  ] as const;

  const enterTransition = (delay = 0) =>
    shouldReduceMotion
      ? { duration: 0.01 }
      : { type: 'tween' as const, duration: 0.24, delay, ease: [0.16, 1, 0.3, 1] as const };

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-display text-[28px] leading-[1.15] font-bold text-[var(--ink)] sm:text-[32px]">
            {copy.title}
          </h1>
          <p className="text-sm text-[var(--ink-muted)] sm:text-base">{copy.subtitle}</p>
        </div>

        <Link
          href="/guru/siswa"
          className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-[12px] border-b-2 border-b-[var(--forest-press)] bg-[var(--forest)] px-4 text-sm font-semibold text-[var(--on-forest)] transition-all hover:brightness-95 active:translate-y-[1px]"
        >
          <Users size={16} strokeWidth={1.9} aria-hidden="true" />
          <span>Kelola siswa</span>
        </Link>
      </header>

      {/* 4 KPI Interaktif */}
      <section aria-label="Ringkasan kelas" className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {kpiCards.map((card, idx) => {
          const Icon = card.Icon;
          return (
            <m.div
              key={card.key}
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={enterTransition(idx * 0.04)}
            >
              <Link
                href={card.href}
                className="group flex h-full flex-col justify-between rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--forest)]/45 hover:shadow-[var(--shadow-sm)] sm:p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-[0.05em] text-[var(--ink-muted)]">
                    {card.label}
                  </p>
                  <span
                    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] transition-transform duration-200 group-hover:scale-105 ${card.iconBg}`}
                  >
                    <Icon size={16} strokeWidth={1.9} aria-hidden="true" />
                  </span>
                </div>
                <div className="mt-3 space-y-0.5">
                  <p
                    className={`font-display tabular-nums text-3xl leading-none font-bold ${card.valueClass}`}
                  >
                    {card.value}
                  </p>
                  <p className="text-xs font-medium text-[var(--ink-muted)] group-hover:text-[var(--forest)]">
                    {card.hint}
                  </p>
                </div>
              </Link>
            </m.div>
          );
        })}
      </section>

      {/* Bento Grid 50/50 Sejajar: Grafik Aktivitas 7 Hari + Kode Guru & Aksi Cepat */}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
        <m.section
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={enterTransition(0.14)}
          aria-labelledby="daily-activity-heading"
          className="flex flex-col justify-between gap-4 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-2.5 sm:flex-nowrap">
            <div className="min-w-0">
              <h2
                id="daily-activity-heading"
                className="inline-flex items-center gap-2 font-display text-lg font-bold text-[var(--ink)]"
              >
                <BarChart3
                  size={18}
                  strokeWidth={1.85}
                  className="shrink-0 text-[var(--forest)]"
                  aria-hidden="true"
                />
                <span>Aktivitas belajar 7 hari</span>
              </h2>
              <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                Klik atau arahkan kursor ke hari untuk melihat rinciannya.
              </p>
            </div>

            {focusedDay && (
              <div
                aria-live="polite"
                aria-atomic="true"
                className="shrink-0 rounded-[10px] border border-[var(--line)] bg-[var(--surface-soft)] px-2.5 py-1 text-xs whitespace-nowrap"
              >
                <span className="font-bold text-[var(--ink)]">
                  {focusedDay.label}, {focusedDay.shortDate}:
                </span>{' '}
                <span className="tabular-nums font-semibold text-[var(--forest)]">
                  {focusedDay.activeStudents} siswa
                </span>{' '}
                ·{' '}
                <span className="tabular-nums text-[var(--ink-muted)]">
                  {focusedDay.finishedSessions} sesi
                </span>
              </div>
            )}
          </div>

          <div>
            <div
              role="group"
              aria-label="Diagram batang aktivitas belajar 7 hari terakhir"
              className="grid grid-cols-7 items-end gap-1.5 sm:gap-2"
            >
              {dashboard.dailyActivity7d.map((point, idx) => {
                const studentHeight = Math.round((point.activeStudents / maxDailySessions) * 100);
                const sessionHeight = Math.round((point.finishedSessions / maxDailySessions) * 100);
                const isFocused = idx === selectedDayIndex;
                return (
                  <button
                    key={point.dateKey}
                    type="button"
                    aria-pressed={isFocused}
                    aria-label={`${point.label} (${point.shortDate}): ${point.activeStudents} siswa aktif, ${point.finishedSessions} sesi selesai`}
                    onMouseEnter={() => setSelectedDayIndex(idx)}
                    onFocus={() => setSelectedDayIndex(idx)}
                    onClick={() => setSelectedDayIndex(idx)}
                    className={[
                      'group flex flex-col items-center rounded-[12px] p-1.5 transition-colors',
                      isFocused
                        ? 'bg-[var(--forest-soft)]/55 ring-1 ring-[var(--forest)]/25'
                        : 'hover:bg-[var(--surface-soft)]/70',
                    ].join(' ')}
                  >
                    <div className="flex h-24 w-full items-end justify-center gap-1 sm:h-28">
                      {point.activeStudents > 0 ? (
                        <m.span
                          aria-hidden="true"
                          initial={shouldReduceMotion ? { scaleY: 1 } : { scaleY: 0 }}
                          animate={{ scaleY: 1 }}
                          transition={enterTransition(0.18 + idx * 0.03)}
                          style={{
                            height: `${Math.max(14, studentHeight)}%`,
                            transformOrigin: 'bottom',
                          }}
                          className="w-2.5 rounded-t-[6px] bg-[var(--forest)] sm:w-3"
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="h-[3px] w-2.5 rounded-full bg-[var(--line-strong)]/40 sm:w-3"
                        />
                      )}
                      {point.finishedSessions > 0 ? (
                        <m.span
                          aria-hidden="true"
                          initial={shouldReduceMotion ? { scaleY: 1 } : { scaleY: 0 }}
                          animate={{ scaleY: 1 }}
                          transition={enterTransition(0.2 + idx * 0.03)}
                          style={{
                            height: `${Math.max(14, sessionHeight)}%`,
                            transformOrigin: 'bottom',
                          }}
                          className="w-2.5 rounded-t-[6px] bg-[var(--gold)] sm:w-3"
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="h-[3px] w-2.5 rounded-full bg-[var(--line-strong)]/40 sm:w-3"
                        />
                      )}
                    </div>
                    <span className="mt-2 text-[11px] font-bold text-[var(--ink)]">
                      {point.label}
                    </span>
                    <span
                      aria-hidden="true"
                      className="tabular-nums text-[10px] text-[var(--ink-muted)]"
                    >
                      {point.activeStudents}/{point.finishedSessions}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-[var(--line)] pt-2.5 text-xs text-[var(--ink-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--forest)]" aria-hidden="true" />
                <span>Siswa aktif</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--gold)]" aria-hidden="true" />
                <span>Sesi selesai</span>
              </span>
            </div>
          </div>
        </m.section>

        <m.section
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={enterTransition(0.18)}
          aria-labelledby="quick-access-heading"
          className="flex flex-col gap-4 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5"
        >
          {/* Kode Guru Ringkas */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-[var(--forest-soft)] text-[var(--forest)]">
                  <KeyRound size={16} strokeWidth={1.9} aria-hidden="true" />
                </span>
                <h2
                  id="quick-access-heading"
                  className="font-display text-base font-bold text-[var(--ink)]"
                >
                  {APP_COPY.teacher.codeCard.title}
                </h2>
              </div>

              <span
                className={[
                  'rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                  dashboard.inviteEnabled
                    ? 'bg-[var(--ok-soft)] text-[var(--ok)]'
                    : 'bg-[var(--bad-soft)] text-[var(--bad)]',
                ].join(' ')}
              >
                {dashboard.inviteEnabled
                  ? APP_COPY.teacher.codeCard.statusActive
                  : APP_COPY.teacher.codeCard.statusClosed}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[13px] border border-[var(--line)] bg-[var(--surface-soft)] px-3.5 py-2.5">
              <p className="font-mono tabular-nums text-lg font-extrabold tracking-[0.14em] text-[var(--ink)]">
                {dashboard.inviteCode ? formatInviteCode(dashboard.inviteCode) : 'Belum dibuat'}
              </p>

              <div className="flex items-center gap-1.5">
                {dashboard.inviteCode && (
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex h-8 items-center gap-1.5 rounded-[9px] border border-[var(--forest)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--forest)] transition-colors hover:bg-[var(--forest)] hover:text-[var(--on-forest)]"
                  >
                    {copiedCode ? (
                      <Check size={14} strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <Copy size={14} strokeWidth={1.85} aria-hidden="true" />
                    )}
                    <span>{copiedCode ? 'Tersalin' : 'Salin'}</span>
                  </button>
                )}
                <Link
                  href="/guru/pengaturan"
                  aria-label="Kelola kode guru di pengaturan"
                  title="Kelola kode guru"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-soft)] hover:text-[var(--ink)]"
                >
                  <Settings size={14} strokeWidth={1.85} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>

          {/* Aksi Cepat Guru */}
          <div className="space-y-2 border-t border-[var(--line)] pt-3">
            <p className="text-xs font-bold uppercase tracking-[0.05em] text-[var(--ink-muted)]">
              Aksi cepat
            </p>
            <div className="divide-y divide-[var(--line)] rounded-[13px] border border-[var(--line)] bg-[var(--surface-soft)]/50">
              <Link
                href="/guru/konten"
                className="flex min-h-[40px] items-center justify-between gap-2 px-3.5 py-2 text-xs font-semibold text-[var(--ink)] transition-colors first:rounded-t-[13px] hover:bg-[var(--forest-soft)]/50 hover:text-[var(--forest)] sm:text-sm"
              >
                <span className="inline-flex items-center gap-2">
                  <BookOpen size={15} strokeWidth={1.85} aria-hidden="true" />
                  <span>Kelola Bab &amp; Materi</span>
                </span>
                <ArrowRight size={14} strokeWidth={1.85} aria-hidden="true" />
              </Link>
              <Link
                href="/guru/konten?impor=1"
                className="flex min-h-[40px] items-center justify-between gap-2 px-3.5 py-2 text-xs font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)]/50 hover:text-[var(--forest)] sm:text-sm"
              >
                <span className="inline-flex items-center gap-2">
                  <FileUp size={15} strokeWidth={1.85} aria-hidden="true" />
                  <span>Impor Excel &amp; AI Kit</span>
                </span>
                <ArrowRight size={14} strokeWidth={1.85} aria-hidden="true" />
              </Link>
              <Link
                href="/guru/siswa"
                className="flex min-h-[40px] items-center justify-between gap-2 px-3.5 py-2 text-xs font-semibold text-[var(--ink)] transition-colors last:rounded-b-[13px] hover:bg-[var(--forest-soft)]/50 hover:text-[var(--forest)] sm:text-sm"
              >
                <span className="inline-flex items-center gap-2">
                  <Users size={15} strokeWidth={1.85} aria-hidden="true" />
                  <span>Daftar &amp; Ekspor Siswa</span>
                </span>
                <ArrowRight size={14} strokeWidth={1.85} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </m.section>
      </div>

      {/* Antrean Aksi Guru */}
      {dashboard.activeStudentsCount === 0 ? (
        <StatusBanner tone="info" title={APP_COPY.teacher.emptyStudentsTitle}>
          {APP_COPY.teacher.emptyStudentsDescription}
        </StatusBanner>
      ) : (
        <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
          <section
            aria-labelledby="pending-essays-heading"
            className="flex flex-col justify-start gap-3.5 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5"
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <FileText
                    size={18}
                    strokeWidth={1.8}
                    className="text-[var(--berry)]"
                    aria-hidden="true"
                  />
                  <h2
                    id="pending-essays-heading"
                    className="font-display text-lg font-bold text-[var(--ink)]"
                  >
                    {copy.pendingEssaysHeading}
                  </h2>
                </div>
                {dashboard.pendingEssaysCount > 0 && (
                  <span className="tabular-nums rounded-full bg-[var(--berry-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--berry)]">
                    {dashboard.pendingEssaysCount} menunggu
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-[var(--ink-muted)] sm:text-sm">
                Jawaban uraian Level 4 yang menunggu penilaian guru.
              </p>
            </div>

            {dashboard.pendingEssays.length === 0 ? (
              <div className="flex items-center gap-2.5 rounded-[14px] border border-[var(--line)] bg-[var(--surface-soft)] px-4 py-3 text-sm text-[var(--ink-muted)]">
                <CheckCircle2
                  size={18}
                  strokeWidth={1.8}
                  className="shrink-0 text-[var(--ok)]"
                  aria-hidden="true"
                />
                <span>{copy.pendingEssaysEmpty}</span>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--line)]">
                {dashboard.pendingEssays.map((essay) => (
                  <li key={essay.answerId} className="space-y-2 py-3 first:pt-1 last:pb-0">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <p className="text-sm font-bold text-[var(--ink)] sm:text-base">
                          {essay.studentName}
                        </p>
                        <p className="text-xs font-medium text-[var(--ink-muted)]">
                          {essay.unitCode} · {essay.unitTitle} (
                          {MASTERY_LEVEL_META[essay.level].fullLabel})
                        </p>
                      </div>
                      <span className="text-xs text-[var(--ink-muted)]">
                        {formatDateTimeInTimeZone(essay.submittedAt, dashboard.timezone)}
                      </span>
                    </div>

                    {essay.answerPreview && (
                      <p className="line-clamp-2 text-sm text-[var(--ink-muted)]">
                        “{essay.answerPreview}”
                      </p>
                    )}

                    <div>
                      <button
                        type="button"
                        onClick={() =>
                          openStudentDrawer(essay.studentId, essay.studentName, 'uraian')
                        }
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface-soft)] px-3 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--forest)] hover:bg-[var(--forest-soft)]"
                      >
                        <span>{copy.reviewNowAction}</span>
                        <ArrowRight size={14} strokeWidth={1.8} aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            aria-labelledby="inactive-students-heading"
            className="flex flex-col justify-start gap-3.5 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5"
          >
            <div>
              <div className="flex items-center gap-2">
                <Clock3
                  size={18}
                  strokeWidth={1.8}
                  className="text-[var(--ink-muted)]"
                  aria-hidden="true"
                />
                <h2
                  id="inactive-students-heading"
                  className="font-display text-lg font-bold text-[var(--ink)]"
                >
                  {copy.inactiveHeading}
                </h2>
              </div>
              <p className="mt-1 text-xs text-[var(--ink-muted)] sm:text-sm">{copy.inactiveHint}</p>
            </div>

            {dashboard.inactiveSevenDaysStudents.length === 0 ? (
              <div className="flex items-center gap-2.5 rounded-[14px] border border-[var(--line)] bg-[var(--surface-soft)] px-4 py-3 text-sm text-[var(--ink-muted)]">
                <CheckCircle2
                  size={18}
                  strokeWidth={1.8}
                  className="shrink-0 text-[var(--ok)]"
                  aria-hidden="true"
                />
                <span>{copy.inactiveEmpty}</span>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--line)]">
                {dashboard.inactiveSevenDaysStudents.map((student) => (
                  <li
                    key={student.studentId}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
                  >
                    <div className="space-y-0.5">
                      <p className="text-sm font-bold text-[var(--ink)] sm:text-base">
                        {student.fullName}
                      </p>
                      <p className="text-xs text-[var(--ink-muted)]">
                        {student.lastStudyDate
                          ? `Terakhir belajar: ${formatDateInTimeZone(`${student.lastStudyDate}T12:00:00Z`, dashboard.timezone)}`
                          : copy.inactiveBadge}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        openStudentDrawer(student.studentId, student.fullName, 'ringkasan')
                      }
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface-soft)] px-3 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--forest)] hover:bg-[var(--forest-soft)]"
                    >
                      <span>{copy.openStudentAction}</span>
                      <ArrowRight size={14} strokeWidth={1.8} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      <SideDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={drawerDetail?.student.fullName ?? drawerStudentName ?? 'Detail siswa'}
        subtitle="Pantau kemajuan, nilai uraian, kirim rekomendasi, atau unduh laporan PDF."
        width="xl"
      >
        {drawerLoading && !drawerDetail ? (
          <div className="space-y-4">
            <div className="h-24 animate-pulse rounded-[16px] bg-[var(--surface-soft)]" />
            <div className="h-12 animate-pulse rounded-[14px] bg-[var(--surface-soft)]" />
            <div className="h-48 animate-pulse rounded-[16px] bg-[var(--surface-soft)]" />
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
    </div>
  );
}
