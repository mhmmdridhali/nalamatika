'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  FileUp,
  Globe,
  Lock,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ContentStatusChip } from '@/components/ui/content-status-chip';
import { StatusBanner } from '@/components/ui/status-banner';
import { TextField } from '@/components/ui/text-field';
import {
  createUnitAction,
  deleteUnitAction,
  duplicateUnitAction,
  reorderUnitAction,
} from '@/lib/actions/content';
import { APP_COPY } from '@/lib/config/copy';
import type { ContentStatus } from '@/lib/content/status';
import type { TeacherUnitListItem } from '@/lib/server/content-service';

export interface ContentUnitsViewProps {
  units: TeacherUnitListItem[];
  canEdit: boolean;
}

const GRADE_FILTERS: Array<{ value: 'all' | 10 | 11 | 12; label: string }> = [
  { value: 'all', label: 'Semua' },
  { value: 10, label: 'Kelas X' },
  { value: 11, label: 'Kelas XI' },
  { value: 12, label: 'Kelas XII' },
];

const STATUS_FILTERS: Array<{ value: 'all' | ContentStatus; label: string }> = [
  { value: 'all', label: 'Semua status' },
  { value: 'draft', label: APP_COPY.contentCms.statusLabels.draft },
  { value: 'verified', label: APP_COPY.contentCms.statusLabels.verified },
  { value: 'published', label: APP_COPY.contentCms.statusLabels.published },
];

export function ContentUnitsView({ units, canEdit }: ContentUnitsViewProps) {
  const router = useRouter();
  const [gradeFilter, setGradeFilter] = useState<'all' | 10 | 11 | 12>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ContentStatus>('all');
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [unitToDelete, setUnitToDelete] = useState<TeacherUnitListItem | null>(null);

  // Create form fields
  const [newCode, setNewCode] = useState('');
  const [newGrade, setNewGrade] = useState<10 | 11 | 12>(10);
  const [newTitle, setNewTitle] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [newEstMinutes, setNewEstMinutes] = useState('30');
  const [newIsPublic, setNewIsPublic] = useState(true);

  const [isPending, startTransition] = useTransition();

  const filteredUnits = useMemo(() => {
    const q = search.trim().toLowerCase();
    return units.filter((u) => {
      if (gradeFilter !== 'all' && u.grade !== gradeFilter) return false;
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (q && !u.code.toLowerCase().includes(q) && !u.title.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [units, gradeFilter, statusFilter, search]);

  function handleCreateUnit(event: React.FormEvent) {
    event.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await createUnitAction({
        code: newCode,
        grade: newGrade,
        track: 'REG',
        title: newTitle,
        summary: newSummary,
        learningObjectives: [],
        estMinutes: Math.max(5, Number(newEstMinutes) || 30),
        isPublic: newIsPublic,
        yearLabel: null,
        prerequisiteIds: [],
      });

      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }

      setShowCreateForm(false);
      setNewCode('');
      setNewTitle('');
      setNewSummary('');
      router.push(`/guru/konten/unit/${res.id}`);
    });
  }

  function handleReorder(unitId: string, direction: 'up' | 'down') {
    setFeedback(null);
    startTransition(async () => {
      const res = await reorderUnitAction(unitId, direction);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error ?? APP_COPY.errors.unexpected });
      } else {
        router.refresh();
      }
    });
  }

  function handleDuplicate(unit: TeacherUnitListItem) {
    setFeedback(null);
    startTransition(async () => {
      const res = await duplicateUnitAction(unit.id);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setFeedback({
        ok: true,
        text: `Unit ${unit.code} diduplikasi menjadi ${res.code} (Konsep).`,
      });
      router.refresh();
    });
  }

  function handleConfirmDelete() {
    if (!unitToDelete) return;
    const target = unitToDelete;
    setFeedback(null);
    startTransition(async () => {
      const res = await deleteUnitAction(target.id);
      setUnitToDelete(null);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error ?? APP_COPY.errors.unexpected });
        return;
      }
      setFeedback({ ok: true, text: `Unit ${target.code} dihapus.` });
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {!canEdit && (
        <StatusBanner tone="info" title="Mode baca saja">
          {APP_COPY.contentCms.readOnlyBanner}
        </StatusBanner>
      )}

      {feedback && <StatusBanner tone={feedback.ok ? 'ok' : 'bad'}>{feedback.text}</StatusBanner>}

      {/* Bilah aksi & filter */}
      <section
        aria-label="Kontrol dan filter unit"
        className="space-y-4 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter kelas">
            {GRADE_FILTERS.map((item) => {
              const active = gradeFilter === item.value;
              return (
                <button
                  key={String(item.value)}
                  type="button"
                  onClick={() => setGradeFilter(item.value)}
                  aria-pressed={active}
                  className={[
                    'min-h-[44px] rounded-[12px] border px-3.5 py-2 text-sm font-semibold transition-colors duration-120',
                    active
                      ? 'border-[var(--forest)] bg-[var(--forest-soft)] text-[var(--forest)]'
                      : 'border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper)]',
                  ].join(' ')}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-start gap-2.5">
            {canEdit && (
              <Button
                type="button"
                variant="primary"
                onClick={() => setShowCreateForm((prev) => !prev)}
              >
                <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
                <span>{APP_COPY.contentCms.addUnit}</span>
              </Button>
            )}

            {canEdit ? (
              <>
                <Link
                  href="/guru/impor"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
                >
                  <FileUp size={18} strokeWidth={1.75} aria-hidden="true" />
                  <span>{APP_COPY.contentCms.importButton}</span>
                </Link>
                <a
                  href="/api/ekspor/konten?format=xlsx"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
                >
                  <Download size={18} strokeWidth={1.75} aria-hidden="true" />
                  <span>Ekspor XLSX</span>
                </a>
                <a
                  href="/api/ekspor/konten?format=csv"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
                >
                  <Download size={18} strokeWidth={1.75} aria-hidden="true" />
                  <span>Ekspor CSV</span>
                </a>
              </>
            ) : (
              <Button
                type="button"
                variant="secondary"
                disabled
                disabledReason="Izin penyuntingan konten belum aktif."
              >
                <FileUp size={18} strokeWidth={1.75} aria-hidden="true" />
                <span>{APP_COPY.contentCms.importButton}</span>
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="unit-search" className="block text-sm font-semibold text-[var(--ink)]">
              Cari kode atau judul unit
            </label>
            <div className="relative flex items-center">
              <Search
                size={18}
                strokeWidth={1.75}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 text-[var(--ink-muted)]"
              />
              <input
                id="unit-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Contoh: X-01 atau Logaritma"
                className="min-h-[44px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] pr-3.5 pl-10 text-base text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="status-filter"
              className="block text-sm font-semibold text-[var(--ink)]"
            >
              Filter status
            </label>
            <select
              id="status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | ContentStatus)}
              className="min-h-[44px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-base text-[var(--ink)]"
            >
              {STATUS_FILTERS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Form tambah unit baru */}
      {showCreateForm && canEdit && (
        <form
          onSubmit={handleCreateUnit}
          className="space-y-4 rounded-[16px] border border-[var(--forest)] bg-[var(--surface)] p-5"
        >
          <h2 className="font-display text-lg font-bold text-[var(--ink)]">
            Tambah unit baru (status awal: Konsep)
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <TextField
              id="new-unit-code"
              label="Kode unit"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              placeholder="Contoh: X-11"
              required
            />

            <div className="space-y-1.5">
              <label
                htmlFor="new-unit-grade"
                className="block text-sm font-semibold text-[var(--ink)]"
              >
                Kelas
              </label>
              <select
                id="new-unit-grade"
                value={newGrade}
                onChange={(e) => setNewGrade(Number(e.target.value) as 10 | 11 | 12)}
                className="min-h-[48px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-base text-[var(--ink)]"
              >
                <option value={10}>Kelas X</option>
                <option value={11}>Kelas XI</option>
                <option value={12}>Kelas XII</option>
              </select>
            </div>

            <TextField
              id="new-unit-minutes"
              label="Estimasi waktu (menit)"
              type="number"
              min={5}
              max={600}
              value={newEstMinutes}
              onChange={(e) => setNewEstMinutes(e.target.value)}
              required
            />
          </div>

          <TextField
            id="new-unit-title"
            label="Judul unit"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Contoh: Persamaan Eksponen"
            required
          />

          <div className="space-y-1.5">
            <label
              htmlFor="new-unit-summary"
              className="block text-sm font-semibold text-[var(--ink)]"
            >
              Ringkasan subtopik
            </label>
            <textarea
              id="new-unit-summary"
              rows={2}
              value={newSummary}
              onChange={(e) => setNewSummary(e.target.value)}
              placeholder="Ringkasan singkat materi yang dipelajari pada unit ini."
              className="w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-base text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
            />
          </div>

          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm font-medium text-[var(--ink)]">
            <input
              type="checkbox"
              checked={newIsPublic}
              onChange={(e) => setNewIsPublic(e.target.checked)}
              className="h-5 w-5 rounded border-[var(--line-strong)]"
            />
            <span>Unit terbuka untuk publik (materi dapat dibaca tamu setelah Terbit)</span>
          </label>

          <div className="flex flex-wrap gap-2.5">
            <Button type="submit" loading={isPending} loadingText="Menyimpan...">
              Simpan unit baru
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowCreateForm(false)}
              disabled={isPending}
            >
              Batal
            </Button>
          </div>
        </form>
      )}

      {/* Daftar unit: kosong */}
      {filteredUnits.length === 0 ? (
        <div className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-6 text-center text-sm text-[var(--ink-muted)]">
          {APP_COPY.contentCms.emptyUnits}
        </div>
      ) : (
        <>
          {/* Tampilan Kartu Mobile (< 768px) */}
          <div className="space-y-3 md:hidden">
            {filteredUnits.map((unit, idx) => (
              <article
                key={unit.id}
                className="space-y-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="tabular-nums text-xs font-semibold text-[var(--forest)]">
                      {unit.code} · Kelas {unit.grade}
                    </p>
                    <h2 className="font-display text-lg font-bold text-[var(--ink)]">
                      <Link href={`/guru/konten/unit/${unit.id}`} className="hover:underline">
                        {unit.title}
                      </Link>
                    </h2>
                  </div>
                  <ContentStatusChip status={unit.status} />
                </div>

                {unit.summary && (
                  <p className="line-clamp-2 text-sm text-[var(--ink-muted)]">{unit.summary}</p>
                )}

                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
                  <span className="tabular-nums">{unit.activityCount} aktivitas</span>
                  <span>·</span>
                  <span className="tabular-nums">{unit.estMinutes} menit</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    {unit.isPublic ? (
                      <>
                        <Globe size={13} strokeWidth={1.75} aria-hidden="true" />
                        <span>Terbuka</span>
                      </>
                    ) : (
                      <>
                        <Lock size={13} strokeWidth={1.75} aria-hidden="true" />
                        <span>Siswa saja</span>
                      </>
                    )}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Link
                    href={`/guru/konten/unit/${unit.id}`}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
                  >
                    {canEdit ? 'Kelola unit' : 'Lihat & pratinjau'}
                  </Link>

                  {canEdit && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleReorder(unit.id, 'up')}
                        disabled={isPending || idx === 0}
                        aria-label={`Naikkan urutan ${unit.code}`}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] disabled:opacity-40"
                      >
                        <ArrowUp size={16} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReorder(unit.id, 'down')}
                        disabled={isPending || idx === filteredUnits.length - 1}
                        aria-label={`Turunkan urutan ${unit.code}`}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] disabled:opacity-40"
                      >
                        <ArrowDown size={16} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicate(unit)}
                        disabled={isPending}
                        aria-label={`Duplikasi ${unit.code}`}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)]"
                      >
                        <Copy size={16} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setUnitToDelete(unit)}
                        disabled={isPending}
                        aria-label={`Hapus ${unit.code}`}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[12px] border border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)]"
                      >
                        <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>

          {/* Tampilan Tabel Desktop (>= 768px) */}
          <div className="hidden overflow-hidden rounded-[16px] border border-[var(--line)] bg-[var(--surface)] md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-[var(--line)] bg-[var(--paper)] text-xs font-semibold text-[var(--ink-muted)]">
                <tr>
                  <th className="px-4 py-3">Unit</th>
                  <th className="px-4 py-3">Kelas</th>
                  <th className="px-4 py-3">Aktivitas</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Akses</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {filteredUnits.map((unit, idx) => (
                  <tr key={unit.id} className="hover:bg-[var(--paper)]/60">
                    <td className="px-4 py-3">
                      <Link
                        href={`/guru/konten/unit/${unit.id}`}
                        className="block space-y-0.5 hover:underline"
                      >
                        <span className="tabular-nums font-bold text-[var(--forest)]">
                          {unit.code}
                        </span>{' '}
                        <span className="font-semibold text-[var(--ink)]">{unit.title}</span>
                      </Link>
                      {unit.prerequisiteCodes.length > 0 && (
                        <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                          Prasyarat: {unit.prerequisiteCodes.join(', ')}
                        </p>
                      )}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-[var(--ink)]">{unit.grade}</td>
                    <td className="tabular-nums px-4 py-3 text-[var(--ink-muted)]">
                      {unit.activityCount}
                    </td>
                    <td className="px-4 py-3">
                      <ContentStatusChip status={unit.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--ink-muted)]">
                      {unit.isPublic ? 'Terbuka' : 'Siswa saja'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/guru/konten/unit/${unit.id}`}
                          className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
                        >
                          {canEdit ? 'Kelola' : 'Lihat'}
                        </Link>
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleReorder(unit.id, 'up')}
                              disabled={isPending || idx === 0}
                              aria-label={`Naikkan ${unit.code}`}
                              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--line)] hover:bg-[var(--paper)] disabled:opacity-40"
                            >
                              <ArrowUp size={15} strokeWidth={1.75} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReorder(unit.id, 'down')}
                              disabled={isPending || idx === filteredUnits.length - 1}
                              aria-label={`Turunkan ${unit.code}`}
                              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--line)] hover:bg-[var(--paper)] disabled:opacity-40"
                            >
                              <ArrowDown size={15} strokeWidth={1.75} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicate(unit)}
                              disabled={isPending}
                              aria-label={`Duplikasi ${unit.code}`}
                              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--line)] hover:bg-[var(--paper)]"
                            >
                              <Copy size={15} strokeWidth={1.75} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setUnitToDelete(unit)}
                              disabled={isPending}
                              aria-label={`Hapus ${unit.code}`}
                              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)]"
                            >
                              <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(unitToDelete)}
        title={APP_COPY.contentCms.deleteUnitTitle}
        description={
          unitToDelete
            ? `Unit ${unitToDelete.code} (${unitToDelete.title}) akan dihapus permanen.`
            : APP_COPY.contentCms.deleteUnitDescription
        }
        confirmLabel={APP_COPY.contentCms.actions.delete}
        loading={isPending}
        onConfirm={handleConfirmDelete}
        onCancel={() => setUnitToDelete(null)}
      />
    </div>
  );
}
