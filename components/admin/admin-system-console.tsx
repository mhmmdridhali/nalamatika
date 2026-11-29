'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Database,
  ExternalLink,
  FileSpreadsheet,
  HeartPulse,
  Loader2,
  RefreshCw,
  Save,
  Sliders,
  User,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { useToast } from '@/components/ui/toast-provider';
import { pingHeartbeatAction, updateSystemSettingsAction } from '@/lib/actions/admin-system';
import { updateProfileNameAction } from '@/lib/actions/auth';
import { APP_COPY } from '@/lib/config/copy';
import type {
  AdminSystemAuditEntry,
  AdminSystemDashboardData,
  AdminSystemImportJob,
  SystemSettingsInput,
} from '@/lib/server/admin-system-service';

type LogTab = 'audit' | 'imports';
type AuditEntityFilter = 'all' | 'profiles' | 'teacher_students' | 'system';
type ImportStatusFilter = 'all' | 'done' | 'failed';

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

function classifyAuditEntity(entity: string): Exclude<AuditEntityFilter, 'all'> {
  if (entity === 'profiles') return 'profiles';
  if (entity === 'teacher_students' || entity === 'teacher_settings') return 'teacher_students';
  return 'system';
}

interface CompactNumberFieldProps {
  id: string;
  label: string;
  helperText?: string;
  value: number;
  min: number;
  max: number;
  onChange: (raw: string) => void;
}

function CompactNumberField({
  id,
  label,
  helperText,
  value,
  min,
  max,
  onChange,
}: CompactNumberFieldProps) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-xs font-semibold text-[var(--ink)]">
        {label}
      </label>
      <input
        id={id}
        type="number"
        min={min}
        max={max}
        value={String(value)}
        onChange={(e) => onChange(e.target.value)}
        className="tabular-nums min-h-[40px] w-full rounded-[11px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm font-semibold text-[var(--ink)] focus:border-[var(--forest)]"
      />
      {helperText && <p className="text-[11px] text-[var(--ink-muted)]">{helperText}</p>}
    </div>
  );
}

export function AdminSystemConsole({
  data,
  adminName,
  adminEmail,
}: {
  data: AdminSystemDashboardData;
  adminName: string;
  adminEmail: string;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [heartbeatAt, setHeartbeatAt] = useState<string | null>(data.heartbeatAt);
  const [nameInput, setNameInput] = useState(adminName);
  const [form, setForm] = useState<SystemSettingsInput>(data.settings);
  const [activeLogTab, setActiveLogTab] = useState<LogTab>('audit');
  const [auditFilter, setAuditFilter] = useState<AuditEntityFilter>('all');
  const [importFilter, setImportFilter] = useState<ImportStatusFilter>('all');
  const [isPending, startTransition] = useTransition();
  const [isSavingName, startSaveName] = useTransition();

  function updateNumber<K extends keyof SystemSettingsInput>(key: K, raw: string) {
    const parsed = Number(raw);
    setForm((prev) => ({
      ...prev,
      [key]: Number.isFinite(parsed) ? parsed : 0,
    }));
  }

  function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateSystemSettingsAction(form);
      if (!res.ok) {
        toast({
          title: 'Gagal menyimpan pengaturan',
          description: res.error,
          tone: 'error',
        });
        return;
      }
      toast({
        title: 'Pengaturan sistem disimpan',
        description: `Ambang ${form.masteryThreshold}% · ${form.sessionSize} soal/sesi · ${form.timezone}`,
        tone: 'success',
      });
    });
  }

  function handlePingHeartbeat() {
    startTransition(async () => {
      const res = await pingHeartbeatAction();
      if (!res.ok) {
        toast({
          title: 'Gagal memperbarui heartbeat',
          description: res.error,
          tone: 'error',
        });
        return;
      }
      setHeartbeatAt(res.beatAt);
      toast({
        title: 'Heartbeat database diperbarui',
        description: formatDateTimeId(res.beatAt, form.timezone),
        tone: 'success',
      });
    });
  }

  function handleSaveAdminName(e: React.FormEvent) {
    e.preventDefault();
    startSaveName(async () => {
      const res = await updateProfileNameAction(nameInput);
      if (!res.ok) {
        toast({
          title: 'Gagal menyimpan nama',
          description: res.error ?? APP_COPY.errors.unexpected,
          tone: 'error',
        });
        return;
      }
      toast({
        title: APP_COPY.profile.nameSaved,
        tone: 'success',
      });
      router.refresh();
    });
  }

  const filteredAudit = useMemo(() => {
    if (auditFilter === 'all') return data.recentAudit;
    return data.recentAudit.filter((entry) => classifyAuditEntity(entry.entity) === auditFilter);
  }, [data.recentAudit, auditFilter]);

  const filteredImports = useMemo(() => {
    if (importFilter === 'all') return data.recentImports;
    if (importFilter === 'failed') {
      return data.recentImports.filter((job) => job.status === 'failed');
    }
    return data.recentImports.filter((job) => job.status !== 'failed');
  }, [data.recentImports, importFilter]);

  const auditColumns: DataTableColumn<AdminSystemAuditEntry>[] = useMemo(
    () => [
      {
        key: 'action',
        header: 'Aksi',
        sortable: true,
        sortValue: (row) => row.action,
        cell: (row) => (
          <div className="flex items-center gap-2">
            <Activity
              size={14}
              strokeWidth={1.85}
              aria-hidden="true"
              className="shrink-0 text-[var(--forest)]"
            />
            <span className="font-semibold text-[var(--ink)]">{row.action}</span>
          </div>
        ),
      },
      {
        key: 'entity',
        header: 'Entitas',
        sortable: true,
        sortValue: (row) => row.entity,
        cellClassName: 'whitespace-nowrap',
        cell: (row) => (
          <span className="inline-flex min-h-[28px] items-center rounded-full border border-[var(--line)] bg-[var(--surface-soft)] px-2.5 text-xs font-medium text-[var(--ink-muted)]">
            {row.entity}
          </span>
        ),
      },
      {
        key: 'createdAt',
        header: 'Waktu',
        align: 'right',
        sortable: true,
        sortValue: (row) => row.createdAt,
        cellClassName: 'whitespace-nowrap',
        cell: (row) => (
          <span className="tabular-nums text-xs text-[var(--ink-muted)]">
            {formatDateTimeId(row.createdAt, form.timezone)}
          </span>
        ),
      },
    ],
    [form.timezone],
  );

  const importColumns: DataTableColumn<AdminSystemImportJob>[] = useMemo(
    () => [
      {
        key: 'source',
        header: 'Sumber',
        sortable: true,
        sortValue: (row) => row.source,
        cellClassName: 'whitespace-nowrap',
        cell: (row) => (
          <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink)]">
            <FileSpreadsheet
              size={14}
              strokeWidth={1.85}
              aria-hidden="true"
              className="text-[var(--forest)]"
            />
            <span>{row.source.toUpperCase()}</span>
          </span>
        ),
      },
      {
        key: 'status',
        header: 'Status',
        sortable: true,
        sortValue: (row) => row.status,
        cellClassName: 'whitespace-nowrap',
        cell: (row) => {
          const isFailed = row.status === 'failed';
          return (
            <span
              className={[
                'inline-flex min-h-[28px] items-center gap-1 rounded-full border px-2.5 text-xs font-semibold',
                isFailed
                  ? 'border-[var(--bad)]/40 bg-[var(--bad-soft)] text-[var(--bad)]'
                  : 'border-[var(--ok)]/40 bg-[var(--ok-soft)] text-[var(--ink)]',
              ].join(' ')}
            >
              {isFailed ? (
                <AlertCircle size={13} strokeWidth={1.9} aria-hidden="true" />
              ) : (
                <CheckCircle2
                  size={13}
                  strokeWidth={1.9}
                  aria-hidden="true"
                  className="text-[var(--ok)]"
                />
              )}
              <span>{isFailed ? 'Gagal' : 'Selesai'}</span>
            </span>
          );
        },
      },
      {
        key: 'summary',
        header: 'Ringkasan',
        cell: (row) => (
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-medium text-[var(--ink)] sm:text-sm">{row.summaryText}</p>
            {row.errorText && (
              <p className="text-xs font-medium text-[var(--bad)]">{row.errorText}</p>
            )}
          </div>
        ),
      },
      {
        key: 'createdAt',
        header: 'Waktu',
        align: 'right',
        sortable: true,
        sortValue: (row) => row.createdAt,
        cellClassName: 'whitespace-nowrap',
        cell: (row) => (
          <span className="tabular-nums text-xs text-[var(--ink-muted)]">
            {formatDateTimeId(row.createdAt, form.timezone)}
          </span>
        ),
      },
    ],
    [form.timezone],
  );

  return (
    <div className="space-y-5">
      {/* Baris 1: Grid 50/50 Simetris (Kesehatan Sistem + Nama Tampilan Admin) */}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
        {/* Kiri: Kesehatan sistem */}
        <section
          aria-labelledby="system-health-heading"
          className="flex h-full flex-col justify-between gap-3.5 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[var(--forest-soft)] text-[var(--forest)]">
                <HeartPulse size={18} strokeWidth={1.85} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2
                  id="system-health-heading"
                  className="font-display text-base font-bold text-[var(--ink)] sm:text-lg"
                >
                  {APP_COPY.adminSystem.healthHeading}
                </h2>
                <p className="truncate text-xs text-[var(--ink-muted)]">
                  {APP_COPY.adminSystem.heartbeatLabel}
                </p>
              </div>
            </div>

            <span
              className={[
                'inline-flex min-h-[28px] shrink-0 items-center rounded-full border px-2.5 text-xs font-semibold',
                heartbeatAt
                  ? 'border-[var(--ok)]/40 bg-[var(--ok-soft)] text-[var(--ink)]'
                  : 'border-[var(--gold)]/45 bg-[var(--gold-soft)] text-[var(--ink)]',
              ].join(' ')}
            >
              {heartbeatAt ? 'Terhubung' : 'Belum tercatat'}
            </span>
          </div>

          <div className="flex min-h-[48px] flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--line)] bg-[var(--surface-soft)] px-3.5 py-1.5">
            <span className="tabular-nums text-xs font-semibold text-[var(--ink)] sm:text-sm">
              {formatDateTimeId(heartbeatAt, form.timezone)}
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={isPending}
                onClick={handlePingHeartbeat}
                title={APP_COPY.adminSystem.pingHeartbeatButton}
                aria-label={APP_COPY.adminSystem.pingHeartbeatButton}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[9px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)] disabled:opacity-50"
              >
                {isPending ? (
                  <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw size={14} strokeWidth={1.85} aria-hidden="true" />
                )}
                <span>Perbarui</span>
              </button>

              <a
                href="/api/health"
                target="_blank"
                rel="noopener noreferrer"
                title={APP_COPY.adminSystem.checkHealthApiLabel}
                aria-label={APP_COPY.adminSystem.checkHealthApiLabel}
                className="inline-flex h-9 w-9 items-center justify-center rounded-[9px] border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)]"
              >
                <ExternalLink size={15} strokeWidth={1.85} aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>

        {/* Kanan: Nama tampilan admin (gabungan dari /profil) */}
        <section
          aria-labelledby="admin-profile-heading"
          className="flex h-full flex-col justify-between gap-3.5 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[var(--surface-soft)] text-[var(--forest)]">
                <User size={18} strokeWidth={1.85} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2
                  id="admin-profile-heading"
                  className="font-display text-base font-bold text-[var(--ink)] sm:text-lg"
                >
                  Nama tampilan admin
                </h2>
                <p className="truncate text-xs text-[var(--ink-muted)]">{adminEmail}</p>
              </div>
            </div>

            <span className="inline-flex min-h-[28px] shrink-0 items-center rounded-full border border-[var(--forest)]/30 bg-[var(--forest-soft)] px-2.5 text-xs font-semibold text-[var(--forest)]">
              {APP_COPY.roles.superadmin}
            </span>
          </div>

          <form
            onSubmit={handleSaveAdminName}
            className="flex min-h-[48px] items-center gap-2 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface-soft)] py-1.5 pr-1.5 pl-3.5 transition-colors focus-within:border-[var(--forest)] focus-within:bg-[var(--surface)]"
          >
            <input
              id="admin-display-name"
              name="fullName"
              type="text"
              required
              aria-label={APP_COPY.profile.nameLabel}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Nama tampilan admin"
              className="h-9 min-w-0 flex-1 bg-transparent text-sm font-medium text-[var(--ink)] outline-none placeholder:text-[var(--ink-muted)]"
            />

            <button
              type="submit"
              disabled={isSavingName}
              title={APP_COPY.profile.saveName}
              aria-label={APP_COPY.profile.saveName}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-[var(--forest)] text-[var(--on-forest)] transition-all hover:brightness-95 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-55"
            >
              {isSavingName ? (
                <Loader2 size={15} className="animate-spin" aria-hidden="true" />
              ) : (
                <Save size={15} strokeWidth={1.9} aria-hidden="true" />
              )}
            </button>
          </form>
        </section>
      </div>

      {/* Baris 2: Pengaturan Belajar & Keamanan */}
      <section
        aria-labelledby="system-settings-heading"
        className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5"
      >
        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[var(--surface-soft)] text-[var(--forest)]">
                <Sliders size={18} strokeWidth={1.85} aria-hidden="true" />
              </span>
              <div>
                <h2
                  id="system-settings-heading"
                  className="font-display text-base font-bold text-[var(--ink)] sm:text-lg"
                >
                  {APP_COPY.adminSystem.settingsHeading}
                </h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  Atur ambang penguasaan Level 1–4, ukuran sesi, batas percobaan kode, dan poin XP.
                </p>
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              loading={isPending}
              className="hidden min-h-[38px] px-4 text-sm sm:inline-flex"
            >
              <Save size={15} strokeWidth={1.85} aria-hidden="true" />
              <span>{APP_COPY.adminSystem.settingsSubmit}</span>
            </Button>
          </div>

          {/* 3 Parameter Utama */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <CompactNumberField
              id="setting-threshold"
              label="Ambang Tercapai (%)"
              helperText="Skor minimum untuk menandai level Tercapai."
              min={1}
              max={100}
              value={form.masteryThreshold}
              onChange={(raw) => updateNumber('masteryThreshold', raw)}
            />
            <CompactNumberField
              id="setting-session-size"
              label="Ukuran sesi soal"
              helperText="Jumlah soal per sesi kuis siswa."
              min={1}
              max={30}
              value={form.sessionSize}
              onChange={(raw) => updateNumber('sessionSize', raw)}
            />
            <div className="space-y-1">
              <label
                htmlFor="setting-timezone"
                className="block text-xs font-semibold text-[var(--ink)]"
              >
                Zona waktu hari belajar
              </label>
              <input
                id="setting-timezone"
                type="text"
                value={form.timezone}
                onChange={(e) => setForm((prev) => ({ ...prev, timezone: e.target.value }))}
                className="min-h-[40px] w-full rounded-[11px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm font-semibold text-[var(--ink)] focus:border-[var(--forest)]"
              />
              <p className="text-[11px] text-[var(--ink-muted)]">
                Format IANA, default Asia/Makassar.
              </p>
            </div>
          </div>

          {/* Grid 50/50 Simetris: Batas Kode Guru + Poin Belajar XP */}
          <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-2">
            <div className="flex flex-col justify-between space-y-3 rounded-[14px] border border-[var(--line)] bg-[var(--surface-soft)] p-4">
              <p className="text-xs font-bold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
                Batas percobaan kode guru (FR-INV-3)
              </p>
              <div className="grid grid-cols-2 gap-3">
                <CompactNumberField
                  id="setting-acc-fail"
                  label="Maks gagal / akun"
                  min={1}
                  max={50}
                  value={form.maxAccountFailures}
                  onChange={(raw) => updateNumber('maxAccountFailures', raw)}
                />
                <CompactNumberField
                  id="setting-acc-win"
                  label="Jendela akun (menit)"
                  min={1}
                  max={1440}
                  value={form.accountWindowMinutes}
                  onChange={(raw) => updateNumber('accountWindowMinutes', raw)}
                />
                <CompactNumberField
                  id="setting-ip-fail"
                  label="Maks gagal / IP"
                  min={5}
                  max={500}
                  value={form.maxIpFailures}
                  onChange={(raw) => updateNumber('maxIpFailures', raw)}
                />
                <CompactNumberField
                  id="setting-ip-win"
                  label="Jendela IP (menit)"
                  min={1}
                  max={1440}
                  value={form.ipWindowMinutes}
                  onChange={(raw) => updateNumber('ipWindowMinutes', raw)}
                />
              </div>
            </div>

            <div className="flex flex-col justify-between space-y-3 rounded-[14px] border border-[var(--line)] bg-[var(--surface-soft)] p-4">
              <p className="text-xs font-bold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
                Poin belajar (XP)
              </p>
              <div className="grid grid-cols-2 gap-3">
                <CompactNumberField
                  id="setting-xp-correct"
                  label="Jawaban benar"
                  min={1}
                  max={500}
                  value={form.xpCorrectAnswer}
                  onChange={(raw) => updateNumber('xpCorrectAnswer', raw)}
                />
                <CompactNumberField
                  id="setting-xp-mat"
                  label="Materi selesai"
                  min={1}
                  max={500}
                  value={form.xpMaterialCompleted}
                  onChange={(raw) => updateNumber('xpMaterialCompleted', raw)}
                />
                <CompactNumberField
                  id="setting-xp-session"
                  label="Selesai sesi"
                  min={1}
                  max={500}
                  value={form.xpSessionCompleted}
                  onChange={(raw) => updateNumber('xpSessionCompleted', raw)}
                />
                <CompactNumberField
                  id="setting-xp-achieved"
                  label="Indikator tercapai"
                  min={1}
                  max={1000}
                  value={form.xpLevelAchieved}
                  onChange={(raw) => updateNumber('xpLevelAchieved', raw)}
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end sm:hidden">
            <Button
              type="submit"
              variant="primary"
              loading={isPending}
              className="min-h-[38px] w-full"
            >
              <Save size={15} strokeWidth={1.85} aria-hidden="true" />
              <span>{APP_COPY.adminSystem.settingsSubmit}</span>
            </Button>
          </div>
        </form>
      </section>

      {/* Baris 4: Catatan Audit & Riwayat Impor Berbasis Tab + DataTable */}
      <section
        aria-label="Riwayat audit dan impor sistem"
        className="space-y-4 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Database
              size={18}
              strokeWidth={1.85}
              aria-hidden="true"
              className="shrink-0 text-[var(--forest)]"
            />
            <h2 className="font-display text-base font-bold text-[var(--ink)] sm:text-lg">
              {activeLogTab === 'audit'
                ? APP_COPY.adminSystem.auditHeading
                : APP_COPY.adminSystem.importsHeading}
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Pilih riwayat sistem"
            className="inline-flex h-[38px] items-center gap-1 rounded-[12px] border border-[var(--line)] bg-[var(--surface-soft)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeLogTab === 'audit'}
              onClick={() => setActiveLogTab('audit')}
              className={[
                'h-[30px] rounded-[9px] px-3 text-xs font-semibold whitespace-nowrap transition-colors',
                activeLogTab === 'audit'
                  ? 'bg-[var(--forest)] text-[var(--on-forest)] shadow-[var(--shadow-sm)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]',
              ].join(' ')}
            >
              Catatan audit ({data.recentAudit.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeLogTab === 'imports'}
              onClick={() => setActiveLogTab('imports')}
              className={[
                'h-[30px] rounded-[9px] px-3 text-xs font-semibold whitespace-nowrap transition-colors',
                activeLogTab === 'imports'
                  ? 'bg-[var(--forest)] text-[var(--on-forest)] shadow-[var(--shadow-sm)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]',
              ].join(' ')}
            >
              Riwayat impor ({data.recentImports.length})
            </button>
          </div>
        </div>

        {activeLogTab === 'audit' ? (
          <DataTable
            data={filteredAudit}
            columns={auditColumns}
            rowKey={(row) => row.id}
            searchPlaceholder="Cari aksi atau entitas audit..."
            getSearchText={(row) => `${row.action} ${row.entity}`}
            pageSize={8}
            caption="Catatan audit sistem terbaru"
            filterSlot={
              <div
                role="group"
                aria-label="Filter entitas audit"
                className="inline-flex min-h-[40px] flex-wrap items-center gap-0.5 rounded-[12px] border border-[var(--line)] bg-[var(--surface-soft)] p-1"
              >
                {(
                  [
                    { key: 'all', label: 'Semua' },
                    { key: 'profiles', label: 'Profil' },
                    { key: 'teacher_students', label: 'Guru & Siswa' },
                    { key: 'system', label: 'Sistem' },
                  ] as const
                ).map((opt) => {
                  const active = auditFilter === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setAuditFilter(opt.key)}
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
            emptyState={
              <div className="rounded-[16px] border border-dashed border-[var(--line-strong)] bg-[var(--surface-soft)] px-6 py-8 text-center">
                <p className="text-sm font-semibold text-[var(--ink)]">
                  {APP_COPY.adminSystem.auditEmpty}
                </p>
              </div>
            }
          />
        ) : (
          <DataTable
            data={filteredImports}
            columns={importColumns}
            rowKey={(row) => row.id}
            searchPlaceholder="Cari sumber, ringkasan, atau galat impor..."
            getSearchText={(row) =>
              `${row.source} ${row.status} ${row.summaryText} ${row.errorText ?? ''}`
            }
            pageSize={8}
            caption="Riwayat pekerjaan impor konten"
            filterSlot={
              <div
                role="group"
                aria-label="Filter status impor"
                className="inline-flex min-h-[40px] flex-wrap items-center gap-0.5 rounded-[12px] border border-[var(--line)] bg-[var(--surface-soft)] p-1"
              >
                {(
                  [
                    { key: 'all', label: 'Semua' },
                    { key: 'done', label: 'Berhasil' },
                    { key: 'failed', label: 'Gagal' },
                  ] as const
                ).map((opt) => {
                  const active = importFilter === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setImportFilter(opt.key)}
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
            emptyState={
              <div className="rounded-[16px] border border-dashed border-[var(--line-strong)] bg-[var(--surface-soft)] px-6 py-8 text-center">
                <p className="text-sm font-semibold text-[var(--ink)]">
                  {APP_COPY.adminSystem.importsEmpty}
                </p>
              </div>
            }
          />
        )}
      </section>
    </div>
  );
}
