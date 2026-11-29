'use client';

import { useState, useTransition } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  HeartPulse,
  Sliders,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import { pingHeartbeatAction, updateSystemSettingsAction } from '@/lib/actions/admin-system';
import { APP_COPY } from '@/lib/config/copy';
import type {
  AdminSystemDashboardData,
  SystemSettingsInput,
} from '@/lib/server/admin-system-service';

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

export function AdminSystemConsole({ data }: { data: AdminSystemDashboardData }) {
  const [heartbeatAt, setHeartbeatAt] = useState<string | null>(data.heartbeatAt);
  const [form, setForm] = useState<SystemSettingsInput>(data.settings);
  const [banner, setBanner] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  function updateNumber<K extends keyof SystemSettingsInput>(key: K, raw: string) {
    const parsed = Number(raw);
    setForm((prev) => ({
      ...prev,
      [key]: Number.isFinite(parsed) ? parsed : 0,
    }));
  }

  function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    startTransition(async () => {
      const res = await updateSystemSettingsAction(form);
      if (!res.ok) {
        setBanner({ tone: 'bad', text: res.error });
        return;
      }
      setBanner({ tone: 'ok', text: 'Pengaturan sistem berhasil disimpan.' });
    });
  }

  function handlePingHeartbeat() {
    setBanner(null);
    startTransition(async () => {
      const res = await pingHeartbeatAction();
      if (!res.ok) {
        setBanner({ tone: 'bad', text: res.error });
        return;
      }
      setHeartbeatAt(res.beatAt);
      setBanner({ tone: 'ok', text: 'Heartbeat database diperbarui.' });
    });
  }

  return (
    <div className="space-y-6">
      {banner && <StatusBanner tone={banner.tone}>{banner.text}</StatusBanner>}

      {/* 1. Kesehatan sistem & ringkasan pengguna */}
      <section
        aria-labelledby="system-health-heading"
        className="space-y-4 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <HeartPulse
              size={20}
              strokeWidth={1.75}
              aria-hidden="true"
              className="shrink-0 text-[var(--forest)]"
            />
            <h2
              id="system-health-heading"
              className="font-display text-lg font-bold text-[var(--ink)]"
            >
              {APP_COPY.adminSystem.healthHeading}
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              loading={isPending}
              onClick={handlePingHeartbeat}
              className="min-h-[44px]"
            >
              {APP_COPY.adminSystem.pingHeartbeatButton}
            </Button>
            <a
              href="/api/health"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center rounded-[12px] border border-[var(--line-strong)] bg-[var(--paper)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
            >
              {APP_COPY.adminSystem.checkHealthApiLabel}
            </a>
          </div>
        </div>

        <div className="rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-4">
          <p className="text-xs font-medium text-[var(--ink-muted)]">
            {APP_COPY.adminSystem.heartbeatLabel}
          </p>
          <p className="tabular-nums mt-1 text-base font-bold text-[var(--ink)]">
            {formatDateTimeId(heartbeatAt, form.timezone)}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-3.5">
            <p className="text-xs text-[var(--ink-muted)]">Siswa aktif</p>
            <p className="tabular-nums mt-1 text-xl font-bold text-[var(--ink)]">
              {data.counts.student}
            </p>
          </div>
          <div className="rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-3.5">
            <p className="text-xs text-[var(--ink-muted)]">Guru aktif</p>
            <p className="tabular-nums mt-1 text-xl font-bold text-[var(--ink)]">
              {data.counts.teacher}
            </p>
          </div>
          <div className="rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-3.5">
            <p className="text-xs text-[var(--ink-muted)]">Menunggu kode</p>
            <p className="tabular-nums mt-1 text-xl font-bold text-[var(--ink)]">
              {data.counts.pending}
            </p>
          </div>
          <div className="rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-3.5">
            <p className="text-xs text-[var(--ink-muted)]">Unit · Soal</p>
            <p className="tabular-nums mt-1 text-xl font-bold text-[var(--ink)]">
              {data.counts.units} · {data.counts.questions}
            </p>
          </div>
        </div>
      </section>

      {/* 2. Pengaturan aplikasi (app_settings) */}
      <section
        aria-labelledby="system-settings-heading"
        className="space-y-4 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
      >
        <div className="flex items-center gap-2.5">
          <Sliders
            size={20}
            strokeWidth={1.75}
            aria-hidden="true"
            className="shrink-0 text-[var(--forest)]"
          />
          <h2
            id="system-settings-heading"
            className="font-display text-lg font-bold text-[var(--ink)]"
          >
            {APP_COPY.adminSystem.settingsHeading}
          </h2>
        </div>

        <form onSubmit={handleSaveSettings} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <TextField
              id="setting-threshold"
              type="number"
              min={1}
              max={100}
              label="Ambang Tercapai (%)"
              helperText="Skor minimum untuk menandai level Tercapai."
              value={String(form.masteryThreshold)}
              onChange={(e) => updateNumber('masteryThreshold', e.target.value)}
            />
            <TextField
              id="setting-session-size"
              type="number"
              min={1}
              max={30}
              label="Ukuran sesi soal"
              helperText="Jumlah soal per sesi kuis siswa."
              value={String(form.sessionSize)}
              onChange={(e) => updateNumber('sessionSize', e.target.value)}
            />
            <TextField
              id="setting-timezone"
              type="text"
              label="Zona waktu hari belajar"
              helperText="Format IANA, default Asia/Makassar."
              value={form.timezone}
              onChange={(e) => setForm((prev) => ({ ...prev, timezone: e.target.value }))}
            />
          </div>

          <div className="space-y-2 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-4">
            <p className="text-sm font-semibold text-[var(--ink)]">
              Batas percobaan kode guru (FR-INV-3)
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <TextField
                id="setting-acc-fail"
                type="number"
                min={1}
                max={50}
                label="Maks gagal / akun"
                value={String(form.maxAccountFailures)}
                onChange={(e) => updateNumber('maxAccountFailures', e.target.value)}
              />
              <TextField
                id="setting-acc-win"
                type="number"
                min={1}
                max={1440}
                label="Jendela akun (menit)"
                value={String(form.accountWindowMinutes)}
                onChange={(e) => updateNumber('accountWindowMinutes', e.target.value)}
              />
              <TextField
                id="setting-ip-fail"
                type="number"
                min={5}
                max={500}
                label="Maks gagal / IP"
                value={String(form.maxIpFailures)}
                onChange={(e) => updateNumber('maxIpFailures', e.target.value)}
              />
              <TextField
                id="setting-ip-win"
                type="number"
                min={1}
                max={1440}
                label="Jendela IP (menit)"
                value={String(form.ipWindowMinutes)}
                onChange={(e) => updateNumber('ipWindowMinutes', e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-4">
            <p className="text-sm font-semibold text-[var(--ink)]">Poin belajar (XP)</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <TextField
                id="setting-xp-correct"
                type="number"
                min={1}
                max={500}
                label="Jawaban benar"
                value={String(form.xpCorrectAnswer)}
                onChange={(e) => updateNumber('xpCorrectAnswer', e.target.value)}
              />
              <TextField
                id="setting-xp-mat"
                type="number"
                min={1}
                max={500}
                label="Materi selesai"
                value={String(form.xpMaterialCompleted)}
                onChange={(e) => updateNumber('xpMaterialCompleted', e.target.value)}
              />
              <TextField
                id="setting-xp-session"
                type="number"
                min={1}
                max={500}
                label="Selesai sesi"
                value={String(form.xpSessionCompleted)}
                onChange={(e) => updateNumber('xpSessionCompleted', e.target.value)}
              />
              <TextField
                id="setting-xp-achieved"
                type="number"
                min={1}
                max={1000}
                label="Indikator tercapai"
                value={String(form.xpLevelAchieved)}
                onChange={(e) => updateNumber('xpLevelAchieved', e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" variant="primary" loading={isPending}>
              {APP_COPY.adminSystem.settingsSubmit}
            </Button>
          </div>
        </form>
      </section>

      {/* 3. Riwayat impor & audit terbaru */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section
          aria-labelledby="recent-imports-heading"
          className="space-y-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5"
        >
          <div className="flex items-center gap-2">
            <FileSpreadsheet
              size={18}
              strokeWidth={1.75}
              aria-hidden="true"
              className="shrink-0 text-[var(--forest)]"
            />
            <h2
              id="recent-imports-heading"
              className="font-display text-base font-bold text-[var(--ink)]"
            >
              {APP_COPY.adminSystem.importsHeading}
            </h2>
          </div>

          {data.recentImports.length === 0 ? (
            <p className="text-sm text-[var(--ink-muted)]">{APP_COPY.adminSystem.importsEmpty}</p>
          ) : (
            <ul className="space-y-2">
              {data.recentImports.map((job) => {
                const isFailed = job.status === 'failed';
                return (
                  <li
                    key={job.id}
                    className="rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-3 text-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink)]">
                        {isFailed ? (
                          <AlertCircle
                            size={15}
                            strokeWidth={1.75}
                            aria-hidden="true"
                            className="text-[var(--bad)]"
                          />
                        ) : (
                          <CheckCircle2
                            size={15}
                            strokeWidth={1.75}
                            aria-hidden="true"
                            className="text-[var(--ok)]"
                          />
                        )}
                        <span>
                          {job.source.toUpperCase()} · {job.status}
                        </span>
                      </span>
                      <span className="tabular-nums text-xs text-[var(--ink-muted)]">
                        {formatDateTimeId(job.createdAt, form.timezone)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--ink-muted)]">{job.summaryText}</p>
                    {job.errorText && (
                      <p className="mt-1 text-xs font-medium text-[var(--bad)]">{job.errorText}</p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section
          aria-labelledby="recent-audit-heading"
          className="space-y-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5"
        >
          <div className="flex items-center gap-2">
            <Database
              size={18}
              strokeWidth={1.75}
              aria-hidden="true"
              className="shrink-0 text-[var(--forest)]"
            />
            <h2
              id="recent-audit-heading"
              className="font-display text-base font-bold text-[var(--ink)]"
            >
              {APP_COPY.adminSystem.auditHeading}
            </h2>
          </div>

          {data.recentAudit.length === 0 ? (
            <p className="text-sm text-[var(--ink-muted)]">{APP_COPY.adminSystem.auditEmpty}</p>
          ) : (
            <ul className="space-y-2">
              {data.recentAudit.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-3 rounded-[12px] border border-[var(--line)] bg-[var(--paper)] px-3 py-2.5 text-sm"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Activity
                      size={15}
                      strokeWidth={1.75}
                      aria-hidden="true"
                      className="shrink-0 text-[var(--forest)]"
                    />
                    <span className="truncate font-semibold text-[var(--ink)]">{entry.action}</span>
                    <span className="text-xs text-[var(--ink-muted)]">({entry.entity})</span>
                  </div>
                  <span className="tabular-nums shrink-0 text-xs text-[var(--ink-muted)]">
                    {formatDateTimeId(entry.createdAt, form.timezone)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
