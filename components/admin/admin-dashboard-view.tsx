'use client';

import Link from 'next/link';
import { useState } from 'react';
import { m, useReducedMotion } from 'framer-motion';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  GraduationCap,
  HeartPulse,
  Server,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { formatAuditActionLabel, formatAuditEntityLabel } from '@/lib/admin/audit-labels';
import { APP_COPY } from '@/lib/config/copy';
import type { AdminOverviewDashboardData } from '@/lib/server/admin-overview-service';

export interface AdminDashboardViewProps {
  data: AdminOverviewDashboardData;
}

function formatDateTimeId(iso: string | null, timeZone = 'Asia/Makassar'): string {
  if (!iso) return APP_COPY.adminSystem.heartbeatMissing;
  try {
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone,
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 16);
  }
}

export function AdminDashboardView({ data }: AdminDashboardViewProps) {
  const shouldReduceMotion = useReducedMotion();
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(
    Math.max(0, data.dailyActivity7d.length - 1),
  );

  const maxDailyValue = Math.max(
    1,
    ...data.dailyActivity7d.map((pt) => Math.max(pt.activeStudents, pt.finishedSessions)),
  );
  const focusedDay = data.dailyActivity7d[selectedDayIndex] ?? data.dailyActivity7d.at(-1);

  const kpiCards = [
    {
      key: 'active-teachers',
      label: 'Guru aktif',
      value: String(data.counts.activeTeachers),
      hint: `${data.counts.editableTeachers} izin edit konten · dari ${data.counts.totalTeachers} guru`,
      href: '/admin/guru',
      valueClass: 'text-[var(--ink)]',
      iconBg: 'bg-[var(--forest-soft)] text-[var(--forest)]',
      Icon: ShieldCheck,
    },
    {
      key: 'active-students',
      label: 'Siswa aktif',
      value: String(data.counts.activeStudents),
      hint:
        data.counts.pendingUsers > 0
          ? `${data.counts.pendingUsers} menunggu kode guru`
          : `${data.counts.connectedStudents} terhubung ke kelas`,
      href: '/admin/siswa',
      valueClass: 'text-[var(--forest)]',
      iconBg: 'bg-[var(--ok-soft)] text-[var(--ok)]',
      Icon: Users,
    },
    {
      key: 'published-units',
      label: 'Bab terbit',
      value: `${data.counts.publishedUnits} / ${data.counts.totalUnits}`,
      hint: `${data.counts.totalQuestions} soal · ${data.counts.totalActivities} aktivitas`,
      href: '/admin/konten',
      valueClass: 'text-[var(--ink)]',
      iconBg: 'bg-[var(--berry-soft)] text-[var(--berry)]',
      Icon: BookOpen,
    },
    {
      key: 'system-health',
      label: 'Kesehatan sistem',
      value: data.heartbeatAt ? 'Terhubung' : 'Belum tercatat',
      hint: data.heartbeatAt
        ? formatDateTimeId(data.heartbeatAt, data.timezone)
        : 'Perbarui di menu Sistem →',
      href: '/admin/sistem',
      valueClass: data.heartbeatAt ? 'text-[var(--forest)]' : 'text-[var(--lvl-2-fg)]',
      iconBg: data.heartbeatAt
        ? 'bg-[var(--ok-soft)] text-[var(--ok)]'
        : 'bg-[var(--gold-soft)] text-[var(--lvl-2-fg)]',
      Icon: HeartPulse,
    },
  ] as const;

  const enterTransition = (delay = 0) =>
    shouldReduceMotion
      ? { duration: 0.01 }
      : { type: 'tween' as const, duration: 0.24, delay, ease: [0.16, 1, 0.3, 1] as const };

  return (
    <div className="space-y-5">
      {/* Baris 1: 4 Kartu KPI Terpusat */}
      <section aria-label="Ringkasan statistik platform">
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          {kpiCards.map((card, idx) => {
            const Icon = card.Icon;
            return (
              <m.div
                key={card.key}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={enterTransition(idx * 0.04)}
              >
                <Link
                  href={card.href}
                  className="group flex h-full flex-col justify-between rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-4 transition-all duration-150 hover:-translate-y-0.5 hover:border-[var(--line-strong)] hover:shadow-[var(--shadow-sm)]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-[var(--ink-muted)] sm:text-sm">
                      {card.label}
                    </p>
                    <span
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] ${card.iconBg}`}
                    >
                      <Icon size={16} strokeWidth={1.9} aria-hidden="true" />
                    </span>
                  </div>
                  <p
                    className={`font-display tabular-nums mt-2.5 text-xl font-bold sm:text-[26px] ${card.valueClass}`}
                  >
                    {card.value}
                  </p>
                  <p className="mt-1 text-xs font-medium text-[var(--ink-muted)]">{card.hint}</p>
                </Link>
              </m.div>
            );
          })}
        </div>
      </section>

      {/* Baris 2: Bento Grid 50/50 Simetris (Grafik 7 Hari + Status Kurikulum & Aksi Cepat) */}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
        {/* Kiri: Aktivitas belajar 7 hari terakhir lintas semua kelas */}
        <m.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={enterTransition(0.16)}
          aria-labelledby="admin-activity-chart-heading"
          className="flex h-full flex-col justify-between rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-2.5">
            <div className="space-y-0.5">
              <h2
                id="admin-activity-chart-heading"
                className="flex items-center gap-2 font-display text-base font-bold text-[var(--ink)] sm:text-lg"
              >
                <BarChart3
                  size={18}
                  strokeWidth={1.9}
                  className="text-[var(--forest)]"
                  aria-hidden="true"
                />
                <span>Aktivitas belajar 7 hari terakhir</span>
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Agregasi seluruh siswa aktif lintas kelas.
              </p>
            </div>

            {focusedDay && (
              <div
                aria-live="polite"
                aria-atomic="true"
                className="tabular-nums inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface-soft)] px-3 py-1 text-xs font-semibold text-[var(--ink)]"
              >
                <span>
                  {focusedDay.label}, {focusedDay.shortDate}:
                </span>
                <span className="text-[var(--forest)]">{focusedDay.activeStudents} siswa</span>
                <span className="text-[var(--ink-muted)]">·</span>
                <span>{focusedDay.finishedSessions} sesi</span>
              </div>
            )}
          </div>

          <div className="mt-6 grid grid-cols-7 items-end gap-1.5 sm:gap-2.5">
            {data.dailyActivity7d.map((pt, index) => {
              const studentHeightPct =
                pt.activeStudents > 0
                  ? Math.max(12, Math.round((pt.activeStudents / maxDailyValue) * 100))
                  : 0;
              const sessionHeightPct =
                pt.finishedSessions > 0
                  ? Math.max(12, Math.round((pt.finishedSessions / maxDailyValue) * 100))
                  : 0;
              const isSelected = index === selectedDayIndex;

              return (
                <button
                  key={pt.dateKey}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedDayIndex(index)}
                  onMouseEnter={() => setSelectedDayIndex(index)}
                  onFocus={() => setSelectedDayIndex(index)}
                  aria-label={`${pt.label} (${pt.shortDate}): ${pt.activeStudents} siswa aktif, ${pt.finishedSessions} sesi selesai`}
                  className={[
                    'group flex flex-col items-center gap-2 rounded-[12px] p-1.5 transition-colors',
                    isSelected
                      ? 'bg-[var(--forest-soft)]/70 ring-1 ring-[var(--forest)]/30'
                      : 'hover:bg-[var(--surface-soft)]',
                  ].join(' ')}
                >
                  <div className="flex h-28 w-full items-end justify-center gap-1 border-b border-[var(--line)]/60 pb-1">
                    <span
                      className={
                        studentHeightPct > 0
                          ? 'w-2.5 rounded-t-[4px] bg-[var(--forest)] transition-all duration-300'
                          : 'h-[3px] w-2.5 rounded-full bg-[var(--line-strong)]/60'
                      }
                      style={studentHeightPct > 0 ? { height: `${studentHeightPct}%` } : undefined}
                    />
                    <span
                      className={
                        sessionHeightPct > 0
                          ? 'w-2.5 rounded-t-[4px] bg-[var(--gold)] transition-all duration-300'
                          : 'h-[3px] w-2.5 rounded-full bg-[var(--line-strong)]/60'
                      }
                      style={sessionHeightPct > 0 ? { height: `${sessionHeightPct}%` } : undefined}
                    />
                  </div>
                  <div className="text-center leading-tight">
                    <span className="block text-[11px] font-bold text-[var(--ink)]">
                      {pt.label}
                    </span>
                    <span
                      aria-hidden="true"
                      className="tabular-nums block text-[10px] text-[var(--ink-muted)]"
                    >
                      {pt.activeStudents}/{pt.finishedSessions}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[var(--line)] pt-3 text-xs text-[var(--ink-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--forest)]" aria-hidden="true" />
              <span>Siswa aktif</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--gold)]" aria-hidden="true" />
              <span>Sesi selesai</span>
            </span>
          </div>
        </m.section>

        {/* Kanan: Status kurikulum & Aksi cepat */}
        <m.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={enterTransition(0.2)}
          aria-labelledby="admin-curriculum-overview-heading"
          className="flex h-full flex-col justify-between gap-4 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2
                id="admin-curriculum-overview-heading"
                className="font-display text-base font-bold text-[var(--ink)] sm:text-lg"
              >
                Status kurikulum
              </h2>
              <Link
                href="/admin/konten"
                className="text-xs font-semibold text-[var(--forest)] hover:underline"
              >
                Pantau bab →
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-[12px] border border-[var(--ok)]/35 bg-[var(--ok-soft)] px-3 py-2.5">
                <p className="text-[11px] font-semibold text-[var(--ink-muted)]">Terbit</p>
                <p className="font-display tabular-nums mt-0.5 text-lg font-bold text-[var(--ink)]">
                  {data.counts.publishedUnits}
                </p>
              </div>
              <div className="rounded-[12px] border border-[var(--forest)]/30 bg-[var(--forest-soft)] px-3 py-2.5">
                <p className="text-[11px] font-semibold text-[var(--ink-muted)]">Diperiksa</p>
                <p className="font-display tabular-nums mt-0.5 text-lg font-bold text-[var(--forest)]">
                  {data.counts.verifiedUnits}
                </p>
              </div>
              <div className="rounded-[12px] border border-[var(--line)] bg-[var(--surface-soft)] px-3 py-2.5">
                <p className="text-[11px] font-semibold text-[var(--ink-muted)]">Konsep</p>
                <p className="font-display tabular-nums mt-0.5 text-lg font-bold text-[var(--ink)]">
                  {data.counts.draftUnits}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2 border-t border-[var(--line)] pt-3.5">
            <p className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
              Aksi cepat admin
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Link
                href="/admin/guru"
                className="flex min-h-[44px] items-center justify-between gap-2 rounded-[12px] border border-[var(--line)] bg-[var(--surface-soft)] px-3 py-2 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--forest)]/35 hover:bg-[var(--forest-soft)]"
              >
                <span className="inline-flex items-center gap-2">
                  <GraduationCap
                    size={15}
                    strokeWidth={1.85}
                    className="text-[var(--forest)]"
                    aria-hidden="true"
                  />
                  <span>Kelola Guru</span>
                </span>
                <ArrowRight size={14} className="text-[var(--ink-muted)]" aria-hidden="true" />
              </Link>

              <Link
                href="/admin/siswa"
                className="flex min-h-[44px] items-center justify-between gap-2 rounded-[12px] border border-[var(--line)] bg-[var(--surface-soft)] px-3 py-2 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--forest)]/35 hover:bg-[var(--forest-soft)]"
              >
                <span className="inline-flex items-center gap-2">
                  <Users
                    size={15}
                    strokeWidth={1.85}
                    className="text-[var(--forest)]"
                    aria-hidden="true"
                  />
                  <span>Kelola Siswa</span>
                </span>
                <ArrowRight size={14} className="text-[var(--ink-muted)]" aria-hidden="true" />
              </Link>

              <Link
                href="/admin/konten"
                className="flex min-h-[44px] items-center justify-between gap-2 rounded-[12px] border border-[var(--line)] bg-[var(--surface-soft)] px-3 py-2 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--forest)]/35 hover:bg-[var(--forest-soft)]"
              >
                <span className="inline-flex items-center gap-2">
                  <BookOpen
                    size={15}
                    strokeWidth={1.85}
                    className="text-[var(--forest)]"
                    aria-hidden="true"
                  />
                  <span>Pantauan Konten</span>
                </span>
                <ArrowRight size={14} className="text-[var(--ink-muted)]" aria-hidden="true" />
              </Link>

              <Link
                href="/admin/sistem"
                className="flex min-h-[44px] items-center justify-between gap-2 rounded-[12px] border border-[var(--line)] bg-[var(--surface-soft)] px-3 py-2 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--forest)]/35 hover:bg-[var(--forest-soft)]"
              >
                <span className="inline-flex items-center gap-2">
                  <Server
                    size={15}
                    strokeWidth={1.85}
                    className="text-[var(--forest)]"
                    aria-hidden="true"
                  />
                  <span>Sistem & Profil</span>
                </span>
                <ArrowRight size={14} className="text-[var(--ink-muted)]" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </m.section>
      </div>

      {/* Baris 3: Grid 50/50 Simetris (Catatan Audit Terbaru + Riwayat Impor Terakhir) */}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
        {/* Kiri: Catatan audit terbaru */}
        <m.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={enterTransition(0.24)}
          aria-labelledby="admin-home-audit-heading"
          className="flex h-full flex-col justify-between rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2
                id="admin-home-audit-heading"
                className="flex items-center gap-2 font-display text-base font-bold text-[var(--ink)] sm:text-lg"
              >
                <Database
                  size={17}
                  strokeWidth={1.85}
                  className="text-[var(--forest)]"
                  aria-hidden="true"
                />
                <span>Catatan audit terbaru</span>
              </h2>
              <Link
                href="/admin/sistem"
                className="text-xs font-semibold text-[var(--forest)] hover:underline"
              >
                Lihat semua →
              </Link>
            </div>

            {data.recentAudit.length === 0 ? (
              <div className="rounded-[12px] border border-[var(--line)] bg-[var(--surface-soft)] px-4 py-3 text-xs text-[var(--ink-muted)]">
                {APP_COPY.adminSystem.auditEmpty}
              </div>
            ) : (
              <ul className="divide-y divide-[var(--line)] rounded-[14px] border border-[var(--line)] bg-[var(--surface-soft)]">
                {data.recentAudit.slice(0, 5).map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs sm:text-sm"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Activity
                        size={14}
                        strokeWidth={1.85}
                        className="shrink-0 text-[var(--forest)]"
                        aria-hidden="true"
                      />
                      <span className="truncate font-semibold text-[var(--ink)]">
                        {formatAuditActionLabel(entry.action)}
                      </span>
                      <span className="shrink-0 rounded-full border border-[var(--line)] bg-[var(--surface)] px-2 py-0.5 text-[11px] text-[var(--ink-muted)]">
                        {formatAuditEntityLabel(entry.entity)}
                      </span>
                    </div>
                    <span className="tabular-nums shrink-0 text-[11px] text-[var(--ink-muted)]">
                      {formatDateTimeId(entry.createdAt, data.timezone)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </m.section>

        {/* Kanan: Riwayat impor terakhir */}
        <m.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={enterTransition(0.28)}
          aria-labelledby="admin-home-imports-heading"
          className="flex h-full flex-col justify-between rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2
                id="admin-home-imports-heading"
                className="flex items-center gap-2 font-display text-base font-bold text-[var(--ink)] sm:text-lg"
              >
                <FileSpreadsheet
                  size={17}
                  strokeWidth={1.85}
                  className="text-[var(--forest)]"
                  aria-hidden="true"
                />
                <span>Riwayat impor terakhir</span>
              </h2>
              <Link
                href="/admin/sistem"
                className="text-xs font-semibold text-[var(--forest)] hover:underline"
              >
                Lihat semua →
              </Link>
            </div>

            {data.recentImports.length === 0 ? (
              <div className="rounded-[12px] border border-[var(--line)] bg-[var(--surface-soft)] px-4 py-3 text-xs text-[var(--ink-muted)]">
                {APP_COPY.adminSystem.importsEmpty}
              </div>
            ) : (
              <ul className="divide-y divide-[var(--line)] rounded-[14px] border border-[var(--line)] bg-[var(--surface-soft)]">
                {data.recentImports.slice(0, 5).map((job) => {
                  const isFailed = job.status === 'failed';
                  return (
                    <li
                      key={job.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs sm:text-sm"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span
                            className={[
                              'inline-flex min-h-[24px] items-center gap-1 rounded-full border px-2 text-[11px] font-semibold',
                              isFailed
                                ? 'border-[var(--bad)]/40 bg-[var(--bad-soft)] text-[var(--bad)]'
                                : 'border-[var(--ok)]/40 bg-[var(--ok-soft)] text-[var(--ink)]',
                            ].join(' ')}
                          >
                            {isFailed ? (
                              <AlertCircle size={12} strokeWidth={1.9} aria-hidden="true" />
                            ) : (
                              <CheckCircle2
                                size={12}
                                strokeWidth={1.9}
                                className="text-[var(--ok)]"
                                aria-hidden="true"
                              />
                            )}
                            <span>{job.source.toUpperCase()}</span>
                          </span>
                          <span className="truncate font-medium text-[var(--ink)]">
                            {job.summaryText}
                          </span>
                        </div>
                        {job.errorText && (
                          <p className="truncate text-[11px] text-[var(--bad)]">{job.errorText}</p>
                        )}
                      </div>
                      <span className="tabular-nums shrink-0 text-[11px] text-[var(--ink-muted)]">
                        {formatDateTimeId(job.createdAt, data.timezone)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </m.section>
      </div>
    </div>
  );
}
