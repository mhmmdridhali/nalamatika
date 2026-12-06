'use client';

import { useMemo, useState } from 'react';
import { Check, Download, FileSpreadsheet, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { StatusBanner } from '@/components/ui/status-banner';
import { useToast } from '@/components/ui/toast-provider';
import type { StudentExportScope, StudentExportSection } from '@/lib/server/export-service';

export interface ExportStudentOption {
  studentId: string;
  fullName: string;
  pendingEssaysCount?: number;
  activeLastSevenDays?: boolean;
}

export interface StudentExportModalProps {
  open: boolean;
  onClose: () => void;
  students?: ExportStudentOption[];
}

type ScopeChoice = StudentExportScope | 'custom';

const SCOPE_OPTIONS: Array<{ value: ScopeChoice; label: string; desc: string }> = [
  { value: 'all', label: 'Semua siswa aktif', desc: 'Seluruh siswa yang terhubung ke kelas Anda.' },
  {
    value: 'active7d',
    label: 'Aktif 7 hari terakhir',
    desc: 'Siswa yang mencatat hari belajar atau sesi dalam 7 hari terakhir.',
  },
  {
    value: 'inactive7d',
    label: 'Belum aktif 7 hari',
    desc: 'Siswa yang belum mencatat aktivitas belajar dalam sepekan.',
  },
  {
    value: 'pendingEssays',
    label: 'Ada uraian menunggu',
    desc: 'Siswa yang memiliki jawaban uraian belum dinilai.',
  },
  {
    value: 'custom',
    label: 'Pilih siswa tertentu',
    desc: 'Tentukan siswa tertentu untuk disertakan dalam berkas Excel.',
  },
];

const SECTION_OPTIONS: Array<{ value: StudentExportSection; label: string; desc: string }> = [
  {
    value: 'summary',
    label: 'Ringkasan siswa',
    desc: 'Poin, hari belajar, rangkaian aktif/terbaik, dan indikator tercapai.',
  },
  {
    value: 'progress',
    label: 'Progres per bab',
    desc: 'Skor terbaik, skor terakhir, dan status Level 1–4 tiap bab.',
  },
  {
    value: 'essays',
    label: 'Uraian dinilai',
    desc: 'Daftar jawaban uraian yang sudah diberi skor rubrik dan komentar.',
  },
];

function extractFilenameFromHeader(headerValue: string | null, fallbackName: string): string {
  if (!headerValue) return fallbackName;
  const match = headerValue.match(/filename="?([^";\n]+)"?/i);
  return match?.[1]?.trim() || fallbackName;
}

/**
 * Modal Filter Ekspor Excel (.xlsx) untuk guru (BE-3).
 */
export function StudentExportModal({ open, onClose, students }: StudentExportModalProps) {
  const { toast } = useToast();
  const [scope, setScope] = useState<ScopeChoice>('all');
  const [sections, setSections] = useState<StudentExportSection[]>([
    'summary',
    'progress',
    'essays',
  ]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [customSearch, setCustomSearch] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasStudentList = Boolean(students && students.length > 0);
  const availableScopes = hasStudentList
    ? SCOPE_OPTIONS
    : SCOPE_OPTIONS.filter((opt) => opt.value !== 'custom');

  const filteredCustomStudents = useMemo(() => {
    if (!students) return [];
    const q = customSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) => s.fullName.toLowerCase().includes(q));
  }, [students, customSearch]);

  const matchingCount = useMemo(() => {
    if (!students) return null;
    if (scope === 'custom') return selectedIds.length;
    if (scope === 'all') return students.length;
    const hasActivityStats = students.some((s) => typeof s.activeLastSevenDays === 'boolean');
    const hasEssayStats = students.some((s) => typeof s.pendingEssaysCount === 'number');
    if (scope === 'active7d') {
      return hasActivityStats
        ? students.filter((s) => Boolean(s.activeLastSevenDays)).length
        : null;
    }
    if (scope === 'inactive7d') {
      return hasActivityStats ? students.filter((s) => !s.activeLastSevenDays).length : null;
    }
    if (scope === 'pendingEssays') {
      return hasEssayStats ? students.filter((s) => (s.pendingEssaysCount ?? 0) > 0).length : null;
    }
    return students.length;
  }, [students, scope, selectedIds]);

  function toggleSection(section: StudentExportSection) {
    setSections((prev) =>
      prev.includes(section) ? prev.filter((item) => item !== section) : [...prev, section],
    );
  }

  function toggleStudent(studentId: string) {
    setSelectedIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId],
    );
  }

  async function handleDownload() {
    setError(null);
    if (sections.length === 0) {
      setError('Pilih minimal 1 sheet Excel untuk diekspor.');
      return;
    }
    if (scope === 'custom' && selectedIds.length === 0) {
      setError('Pilih minimal 1 siswa untuk diekspor.');
      return;
    }

    setDownloading(true);
    try {
      const params = new URLSearchParams({
        format: 'xlsx',
        sections: sections.join(','),
      });
      if (scope === 'custom') {
        params.set('studentIds', selectedIds.join(','));
      } else {
        params.set('scope', scope);
      }

      const res = await fetch(`/api/ekspor/siswa?${params.toString()}`);
      if (!res.ok) {
        let message = 'Gagal mengunduh rekap Excel.';
        try {
          const payload = (await res.json()) as { error?: string };
          if (payload.error) message = payload.error;
        } catch {
          // abaikan non-json
        }
        setError(message);
        return;
      }

      const blob = await res.blob();
      const filename = extractFilenameFromHeader(
        res.headers.get('Content-Disposition'),
        'Rekap-Nilai-Siswa.xlsx',
      );
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);

      toast({
        title: 'Rekap Excel diunduh',
        description: filename,
        tone: 'success',
      });
      onClose();
    } catch {
      setError('Tidak dapat terhubung ke server untuk menyiapkan berkas Excel.');
    } finally {
      setDownloading(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Unduh Rekap Excel (.xlsx)"
      description="Pilih cakupan siswa dan sheet laporan sebelum mengunduh. Catatan pribadi guru dan kunci soal tidak pernah ikut diekspor."
      size="md"
      busy={downloading}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="tabular-nums text-xs font-medium text-[var(--ink-muted)]">
            {matchingCount !== null
              ? `${matchingCount} siswa · ${sections.length} sheet terpilih`
              : `${sections.length} sheet terpilih`}
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button type="button" variant="secondary" disabled={downloading} onClick={onClose}>
              Batal
            </Button>
            <Button
              type="button"
              variant="primary"
              loading={downloading}
              loadingText="Menyiapkan Excel..."
              onClick={handleDownload}
            >
              <Download size={17} strokeWidth={1.8} aria-hidden="true" />
              <span>Unduh Excel (.xlsx)</span>
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold text-[var(--ink)]">Cakupan siswa</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {availableScopes.map((opt) => {
              const active = scope === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setScope(opt.value)}
                  aria-pressed={active}
                  className={[
                    'flex items-start gap-2.5 rounded-[12px] border p-3 text-left transition-colors',
                    opt.value === 'custom' ? 'sm:col-span-2' : '',
                    active
                      ? 'border-[var(--forest)] bg-[var(--forest-soft)] text-[var(--ink)]'
                      : 'border-[var(--line)] bg-[var(--surface-soft)] text-[var(--ink)] hover:border-[var(--line-strong)]',
                  ].join(' ')}
                >
                  <span
                    aria-hidden="true"
                    className={[
                      'mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
                      active
                        ? 'border-[var(--forest)] bg-[var(--forest)] text-[var(--on-forest)]'
                        : 'border-[var(--line-strong)] bg-[var(--surface)]',
                    ].join(' ')}
                  >
                    {active ? <Check size={10} strokeWidth={2.7} /> : null}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold">{opt.label}</p>
                    <p className="mt-0.5 text-xs leading-snug text-[var(--ink-muted)]">
                      {opt.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </fieldset>

        {scope === 'custom' && students && (
          <div className="space-y-2.5 rounded-[14px] border border-[var(--line)] bg-[var(--surface-soft)] p-3.5">
            <div className="relative">
              <Search
                size={16}
                strokeWidth={1.8}
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--ink-muted)]"
              />
              <input
                id="export-student-search"
                name="exportStudentSearch"
                type="search"
                autoComplete="off"
                value={customSearch}
                onChange={(e) => setCustomSearch(e.target.value)}
                placeholder="Cari nama siswa..."
                aria-label="Cari siswa untuk ekspor"
                className="min-h-[40px] w-full rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] pr-3 pl-9 text-base text-[var(--ink)] sm:text-sm"
              />
            </div>

            <div className="max-h-44 space-y-1 overflow-y-auto pr-1">
              {filteredCustomStudents.map((st) => {
                const checked = selectedIds.includes(st.studentId);
                return (
                  <label
                    key={st.studentId}
                    className="flex min-h-[38px] cursor-pointer items-center justify-between gap-2 rounded-[10px] px-2.5 py-1.5 text-sm hover:bg-[var(--surface)]"
                  >
                    <span className="inline-flex items-center gap-2.5 font-medium text-[var(--ink)]">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleStudent(st.studentId)}
                        className="h-4 w-4 rounded accent-[var(--forest)]"
                      />
                      <span>{st.fullName}</span>
                    </span>
                    {(st.pendingEssaysCount ?? 0) > 0 && (
                      <span className="tabular-nums rounded-full bg-[var(--berry-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--berry)]">
                        {st.pendingEssaysCount} uraian
                      </span>
                    )}
                  </label>
                );
              })}
              {filteredCustomStudents.length === 0 && (
                <p className="py-3 text-center text-xs text-[var(--ink-muted)]">
                  Tidak ada siswa yang cocok.
                </p>
              )}
            </div>
          </div>
        )}

        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold text-[var(--ink)]">Sheet yang disertakan</legend>
          <div className="space-y-2">
            {SECTION_OPTIONS.map((opt) => {
              const checked = sections.includes(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => toggleSection(opt.value)}
                  aria-pressed={checked}
                  className={[
                    'flex w-full items-start gap-3 rounded-[12px] border p-3 text-left transition-colors',
                    checked
                      ? 'border-[var(--forest)] bg-[var(--forest-soft)]/70'
                      : 'border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--surface-soft)]',
                  ].join(' ')}
                >
                  <span
                    aria-hidden="true"
                    className={[
                      'mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border',
                      checked
                        ? 'border-[var(--forest)] bg-[var(--forest)] text-[var(--on-forest)]'
                        : 'border-[var(--line-strong)] bg-[var(--surface)]',
                    ].join(' ')}
                  >
                    {checked ? <Check size={13} strokeWidth={2.5} /> : null}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--ink)]">
                      <FileSpreadsheet size={15} strokeWidth={1.8} aria-hidden="true" />
                      <span>{opt.label}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--ink-muted)]">{opt.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </fieldset>

        {error && <StatusBanner tone="bad">{error}</StatusBanner>}
      </div>
    </Modal>
  );
}
