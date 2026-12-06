'use client';

import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, m, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  Pencil,
  RotateCcw,
  Sparkles,
  Upload,
  Wand2,
  X,
  XCircle,
} from 'lucide-react';
import { NalaMascot } from '@/components/brand/nala-mascot';
import { Button, IconButton } from '@/components/ui/button';
import { StatusBanner } from '@/components/ui/status-banner';
import { useToast } from '@/components/ui/toast-provider';
import type {
  ImportCommitResponse,
  ImportValidationResponse,
  RecentImportJobItem,
} from '@/lib/server/import-service';

export interface ImportPanelUnitOption {
  id: string;
  code: string;
  title: string;
  grade: 10 | 11 | 12;
}

export interface ContentImportPanelProps {
  canEdit: boolean;
  units: ImportPanelUnitOption[];
  recentJobs: RecentImportJobItem[];
  onImported?: () => void;
}

type ImportModeTab = 'excel' | 'ai_kit';
type AiGoal = 'new' | 'convert';
type RawSourceKind = 'word_pdf' | 'photo' | 'notes';
type QuestionMix = 'mixed' | 'mcq' | 'short_answer';

const GOAL_LABELS: Record<AiGoal, string> = {
  new: 'Buat materi & soal baru dari topik',
  convert: 'Konversi file soal mentah guru (Word/PDF/foto)',
};

const SOURCE_LABELS: Record<RawSourceKind, string> = {
  word_pdf: 'Dokumen Word / PDF',
  photo: 'Foto / Pindaian Soal',
  notes: 'Teks / Catatan Biasa',
};

const MIX_LABELS: Record<QuestionMix, string> = {
  mixed: 'Campuran lengkap',
  mcq: 'Pilihan ganda',
  short_answer: 'Isian singkat',
};

const LEVEL_SHORT_LABELS: Record<1 | 2 | 3 | 4, string> = {
  1: 'Level 1: Dasar',
  2: 'Level 2: Penerapan',
  3: 'Level 3: Lanjutan',
  4: 'Level 4: Mahir',
};

export function ContentImportPanel({
  canEdit,
  units,
  recentJobs,
  onImported,
}: ContentImportPanelProps) {
  const { toast } = useToast();
  const shouldReduceMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState<ImportModeTab>('excel');

  // State tab Unggah Excel (.xlsx)
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [isCommitting, setIsCommitting] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [validation, setValidation] = useState<ImportValidationResponse | null>(null);
  const [commitSuccess, setCommitSuccess] = useState<ImportCommitResponse | null>(null);

  // State Room Chat AI Kit Wawancara (dimulai bersih, belum ada yang tersorot sebelum dipilih)
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const [aiGoal, setAiGoal] = useState<AiGoal | null>(null);
  const [rawSourceKind, setRawSourceKind] = useState<RawSourceKind | null>(null);
  const [unitConfirmed, setUnitConfirmed] = useState(false);
  const [configConfirmed, setConfigConfirmed] = useState(false);

  const [unitMode, setUnitMode] = useState<'existing' | 'new'>(
    units.length > 0 ? 'existing' : 'new',
  );
  const [selectedUnitId, setSelectedUnitId] = useState<string>(units[0]?.id ?? '');
  const [customUnitCode, setCustomUnitCode] = useState('X-02');
  const [customUnitTitle, setCustomUnitTitle] = useState('Logaritma');
  const [customUnitGrade, setCustomUnitGrade] = useState<10 | 11 | 12>(10);
  const [includeMaterials, setIncludeMaterials] = useState(true);
  const [selectedLevels, setSelectedLevels] = useState<Array<1 | 2 | 3 | 4>>([1, 2, 3, 4]);
  const [questionCountPerLevel, setQuestionCountPerLevel] = useState<number>(3);
  const [questionMix, setQuestionMix] = useState<QuestionMix>('mixed');
  const [extraNote, setExtraNote] = useState('');
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const selectedUnit = units.find((u) => u.id === selectedUnitId) ?? units[0] ?? null;
  const effectiveCode =
    unitMode === 'existing' && selectedUnit
      ? selectedUnit.code
      : customUnitCode.trim().toUpperCase() || 'X-02';
  const effectiveTitle =
    unitMode === 'existing' && selectedUnit
      ? selectedUnit.title
      : customUnitTitle.trim() || 'Materi Baru';
  const effectiveGrade =
    unitMode === 'existing' && selectedUnit ? selectedUnit.grade : customUnitGrade;

  const templateDownloadHref = `/api/impor?template=xlsx&unitCode=${encodeURIComponent(effectiveCode)}&unitTitle=${encodeURIComponent(effectiveTitle)}&grade=${effectiveGrade}`;

  const sortedLevels = useMemo(() => [...selectedLevels].sort((a, b) => a - b), [selectedLevels]);

  const showTurn2Source = aiGoal === 'convert';
  const showTurn3Unit = aiGoal === 'new' || (aiGoal === 'convert' && rawSourceKind !== null);
  const showTurn4Config = showTurn3Unit && unitConfirmed;
  const showTurn5Result = showTurn4Config && configConfirmed;

  function scrollChatToBottom() {
    window.requestAnimationFrame(() => {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }

  function handleRestartInterview() {
    setAiGoal(null);
    setRawSourceKind(null);
    setUnitConfirmed(false);
    setConfigConfirmed(false);
    setCopiedPrompt(false);
  }

  function rewindTo(stage: 'goal' | 'source' | 'unit' | 'config') {
    setCopiedPrompt(false);
    if (stage === 'goal') {
      setAiGoal(null);
      setRawSourceKind(null);
      setUnitConfirmed(false);
      setConfigConfirmed(false);
      return;
    }
    if (stage === 'source') {
      setRawSourceKind(null);
      setUnitConfirmed(false);
      setConfigConfirmed(false);
      return;
    }
    if (stage === 'unit') {
      setUnitConfirmed(false);
      setConfigConfirmed(false);
      return;
    }
    setConfigConfirmed(false);
  }

  const generatedPrompt = useMemo(() => {
    const chosenLevelText =
      sortedLevels.length > 0
        ? sortedLevels.map((l) => LEVEL_SHORT_LABELS[l]).join(', ')
        : 'Level 1: Dasar';

    const typeInstruction =
      questionMix === 'mcq'
        ? 'utamakan pilihan_ganda (4–5 opsi A–E)'
        : questionMix === 'short_answer'
          ? 'utamakan isian_singkat (format Jawaban Isian: x=2; y=1/2||0,5)'
          : 'kombinasikan pilihan_ganda, pg_kompleks, isian_singkat, dan uraian (khusus Level 4)';

    const sourceContext =
      aiGoal === 'convert'
        ? rawSourceKind === 'photo'
          ? 'Aku melampirkan foto/gambar soal mentah milikku. Baca semua soal & simbol matematikanya secara cermat, perbaiki salah ketik jika ada, lalu konversi semuanya ke format tabel Nalamatika.'
          : rawSourceKind === 'notes'
            ? 'Berikut ini aku tempelkan teks/catatan soal mentahku di bawah prompt ini. Tolong rapikan dan konversi ke format Nalamatika.'
            : 'Aku melampirkan file soal/modul mentah (Word/PDF). Ekstrak seluruh soal & materi yang relevan, rapikan notasi matematikanya, dan petakan ke level yang tepat.'
        : `Buatkan paket konten belajar Matematika SMA kelas ${effectiveGrade} untuk bab "${effectiveTitle}" (Kode Bab: ${effectiveCode}).`;

    return [
      'Peran: Kamu adalah asisten penyusun materi & bank soal Matematika SMA untuk aplikasi Nalamatika.',
      '',
      `Tugas: ${sourceContext}`,
      '',
      'Target Konten:',
      `- Kode Bab: ${effectiveCode}`,
      `- Judul Bab: ${effectiveTitle} (Kelas ${effectiveGrade})`,
      `- Aktivitas Materi/Contoh: ${includeMaterials ? 'Ya, buat ringkasan Materi (MAT) dan Contoh Terbimbing (EX) pada sheet Aktivitas.' : 'Tidak perlu sheet Aktivitas, fokus pada sheet Soal saja.'}`,
      `- Level Soal & Jumlah: ${chosenLevelText}, sekitar ${questionCountPerLevel} soal untuk tiap level (${typeInstruction}).`,
      extraNote.trim() ? `- Catatan tambahan guru: ${extraNote.trim()}` : '',
      '',
      'Aturan Format Excel (.xlsx) Wajib:',
      '1. Keluarkan hasil dalam format tabel Excel (.xlsx) siap unduh (atau tabel terpisah sesuai nama sheet) dengan tepat 3 sheet berbahasa Indonesia: "Bab", "Aktivitas", dan "Soal".',
      '2. Nama kolom sheet "Bab": Kode Bab | Kelas | Jalur | Judul Bab | Ringkasan | Tujuan Pembelajaran | Estimasi Menit | Terbuka Publik | Tahun',
      '3. Nama kolom sheet "Aktivitas": Kode Bab | Jenis | Judul Aktivitas | Subbab | Estimasi Menit | Isi Materi | URL Video (kolom Jenis isi: Materi / Contoh / Refleksi / Video).',
      '4. Nama kolom sheet "Soal": Kode Bab | Level (1-4) | Tipe Soal | Pertanyaan | Opsi A | Opsi B | Opsi C | Opsi D | Opsi E | Opsi F | Kunci | Jawaban Isian | Pembahasan | Tag Topik | Nilai Sebagian | Acak Opsi | Poin Maks | Rubrik 1 | Rubrik 2 | Rubrik 3 | Petunjuk',
      '5. Isi kolom "Level (1-4)" dengan angka 1, 2, 3, atau 4. Isi "Tipe Soal" dengan: pilihan_ganda, pg_kompleks, isian_singkat, atau uraian.',
      '6. Bungkus seluruh rumus matematika dengan tanda dolar, contoh: $2^3 = 8$ atau $\\frac{1}{2}$. Jangan pakai tag HTML.',
      '7. Setiap soal selain uraian WAJIB memiliki kolom "Pembahasan" langkah demi langkah yang jelas; soal uraian WAJIB mengisi Rubrik 1, Rubrik 2, dan Rubrik 3.',
    ]
      .filter(Boolean)
      .join('\n');
  }, [
    aiGoal,
    rawSourceKind,
    effectiveGrade,
    effectiveTitle,
    effectiveCode,
    includeMaterials,
    sortedLevels,
    questionCountPerLevel,
    questionMix,
    extraNote,
  ]);

  function toggleLevel(lvl: 1 | 2 | 3 | 4) {
    setSelectedLevels((prev) =>
      prev.includes(lvl)
        ? prev.length > 1
          ? prev.filter((x) => x !== lvl)
          : prev
        : [...prev, lvl],
    );
  }

  async function handleCopyPrompt() {
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      setCopiedPrompt(true);
      toast({
        title: 'Prompt AI disalin',
        description: 'Tempel ke AI pilihan Anda bersama file soal jika ada.',
        tone: 'success',
      });
      window.setTimeout(() => setCopiedPrompt(false), 2000);
    } catch {
      toast({
        title: 'Gagal menyalin otomatis',
        description: 'Anda dapat menyalin teks langsung dari kotak pratinjau.',
        tone: 'error',
      });
    }
  }

  async function runValidation() {
    setErrorText(null);
    setCommitSuccess(null);

    if (!selectedFile) {
      setErrorText('Pilih berkas Excel (.xlsx) terlebih dahulu.');
      return;
    }

    setIsValidating(true);
    try {
      const fd = new FormData();
      fd.append('action', 'validate');
      fd.append('file', selectedFile);
      const res = await fetch('/api/impor', { method: 'POST', body: fd });
      const data = (await res.json()) as ImportValidationResponse & { error?: string };
      if (!res.ok) {
        setValidation(null);
        setErrorText(data.error ?? 'Gagal memeriksa berkas Excel.');
        return;
      }
      setValidation(data);
    } catch {
      setErrorText('Terjadi gangguan jaringan saat memeriksa data impor.');
    } finally {
      setIsValidating(false);
    }
  }

  async function runCommit() {
    if (!validation || !validation.ok || !selectedFile) return;
    setErrorText(null);
    setIsCommitting(true);

    try {
      const fd = new FormData();
      fd.append('action', 'commit');
      fd.append('file', selectedFile);
      const res = await fetch('/api/impor', { method: 'POST', body: fd });
      const data = (await res.json()) as ImportCommitResponse & {
        error?: string;
        validation?: ImportValidationResponse;
      };
      if (!res.ok) {
        if (data.validation) setValidation(data.validation);
        setErrorText(data.error ?? 'Gagal menyimpan konten impor.');
        return;
      }

      setCommitSuccess(data);
      setValidation(null);
      setSelectedFile(null);
      toast({
        title: 'Konten Excel berhasil diimpor',
        description: `${data.unitsCreated} bab baru, ${data.activitiesCreated} aktivitas, dan ${data.questionsCreated} soal disimpan sebagai Konsep.`,
        tone: 'success',
      });
      onImported?.();
    } catch {
      setErrorText('Terjadi gangguan jaringan saat menyimpan impor.');
    } finally {
      setIsCommitting(false);
    }
  }

  const bubbleMotion = {
    initial: shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: { type: 'tween' as const, duration: shouldReduceMotion ? 0.01 : 0.2 },
  };

  return (
    <div className="space-y-5">
      {!canEdit && (
        <StatusBanner tone="info" title="Izin penyuntingan diperlukan">
          Akun Anda berada dalam mode baca saja sehingga belum dapat mengimpor konten baru.
        </StatusBanner>
      )}

      {/* Tab Pill */}
      <div
        role="tablist"
        aria-label="Metode impor Excel dan AI"
        className="inline-flex rounded-[13px] border border-[var(--line)] bg-[var(--surface-soft)] p-1"
      >
        {(
          [
            { key: 'excel', label: 'Unggah Excel (.xlsx)', icon: FileSpreadsheet },
            { key: 'ai_kit', label: 'AI Kit Wawancara', icon: Sparkles },
          ] as const
        ).map((tab) => {
          const selected = activeTab === tab.key;
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveTab(tab.key)}
              className={[
                'relative inline-flex min-h-[38px] items-center gap-2 rounded-[9px] px-3.5 py-1 text-xs font-semibold transition-colors sm:text-sm',
                selected
                  ? 'text-[var(--on-forest)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]',
              ].join(' ')}
            >
              {selected && (
                <m.span
                  layoutId="teacher-import-tabs"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-[9px] bg-[var(--forest)]"
                />
              )}
              <Icon size={15} strokeWidth={1.85} className="relative z-10" aria-hidden="true" />
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'excel' ? (
        <div className="space-y-4">
          {errorText && <StatusBanner tone="bad">{errorText}</StatusBanner>}

          {commitSuccess && (
            <StatusBanner tone="ok" title="Impor berhasil disimpan sebagai Konsep">
              Tersimpan {commitSuccess.unitsCreated} bab baru ({commitSuccess.unitsReused} bab sudah
              ada), {commitSuccess.activitiesCreated} aktivitas materi, dan{' '}
              {commitSuccess.questionsCreated} soal berstatus Konsep.
            </StatusBanner>
          )}

          {/* Kartu Templat + Dropzone Excel */}
          <section className="space-y-4 rounded-[18px] border border-[var(--line)] bg-[var(--surface-soft)] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h3 className="font-display text-base font-bold text-[var(--ink)]">
                  1. Siapkan berkas Excel (.xlsx)
                </h3>
                <p className="text-xs text-[var(--ink-muted)]">
                  Gunakan sheet <strong>Bab</strong>, <strong>Aktivitas</strong>, dan{' '}
                  <strong>Soal</strong> dengan header bahasa Indonesia.
                </p>
              </div>
              <a
                href="/api/impor?template=xlsx"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)]"
              >
                <Download size={14} strokeWidth={1.85} aria-hidden="true" />
                <span>Unduh Templat (.xlsx)</span>
              </a>
            </div>

            <div className="space-y-2">
              <label
                onDragEnter={(e) => {
                  if (!canEdit) return;
                  e.preventDefault();
                  setIsDraggingFile(true);
                }}
                onDragOver={(e) => {
                  if (!canEdit) return;
                  e.preventDefault();
                  if (!isDraggingFile) setIsDraggingFile(true);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                    setIsDraggingFile(false);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(false);
                  if (!canEdit) return;
                  const dropped = e.dataTransfer.files?.[0] ?? null;
                  if (!dropped) return;
                  const lowerName = dropped.name.toLowerCase();
                  if (!lowerName.endsWith('.xlsx')) {
                    setErrorText('Mohon jatuhkan berkas berformat Excel (.xlsx).');
                    return;
                  }
                  setSelectedFile(dropped);
                  setValidation(null);
                  setErrorText(null);
                  setCommitSuccess(null);
                }}
                className={[
                  'flex flex-col items-center justify-center gap-2 rounded-[14px] border-2 border-dashed px-5 py-6 text-center transition-colors focus-within:border-[var(--forest)] focus-within:ring-2 focus-within:ring-[var(--forest)]/30',
                  canEdit ? 'cursor-pointer' : 'cursor-not-allowed opacity-70',
                  isDraggingFile
                    ? 'border-[var(--forest)] bg-[var(--forest-soft)]/50'
                    : 'border-[var(--line-strong)] bg-[var(--surface)] hover:border-[var(--forest)] hover:bg-[var(--forest-soft)]/30',
                ].join(' ')}
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--forest-soft)] text-[var(--forest)]">
                  <Upload size={18} strokeWidth={1.85} aria-hidden="true" />
                </span>
                <span className="text-sm font-bold text-[var(--ink)]">
                  {selectedFile ? selectedFile.name : 'Pilih atau jatuhkan berkas .xlsx di sini'}
                </span>
                <span className="text-xs text-[var(--ink-muted)]">
                  Format Excel (.xlsx) maksimal 4 MB. Belum ada data yang ditulis sebelum
                  divalidasi.
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  disabled={!canEdit}
                  onChange={(e) => {
                    setSelectedFile(e.target.files?.[0] ?? null);
                    setValidation(null);
                    setErrorText(null);
                    setCommitSuccess(null);
                  }}
                  className="sr-only"
                />
              </label>

              {selectedFile && (
                <div className="flex items-center justify-between gap-2 rounded-[11px] border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs">
                  <span className="truncate font-semibold text-[var(--ink)]">
                    Berkas dipilih: {selectedFile.name}
                  </span>
                  <IconButton
                    size="xs"
                    variant="secondary"
                    label="Hapus berkas terpilih"
                    onClick={() => {
                      setSelectedFile(null);
                      setValidation(null);
                      setErrorText(null);
                      setCommitSuccess(null);
                      if (fileInputRef.current) {
                        fileInputRef.current.value = '';
                      }
                    }}
                  >
                    <X size={14} strokeWidth={1.9} aria-hidden="true" />
                  </IconButton>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('ai_kit')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--forest)] hover:underline"
              >
                <Wand2 size={14} strokeWidth={1.85} aria-hidden="true" />
                <span>Punya file soal Word/PDF mentah? Gunakan AI Kit Wawancara →</span>
              </button>

              <Button
                type="button"
                variant="primary"
                size="xs"
                disabled={!canEdit || !selectedFile}
                loading={isValidating}
                loadingText="Memeriksa..."
                onClick={runValidation}
              >
                Periksa & validasi
              </Button>
            </div>
          </section>

          {/* Langkah 2: Hasil validasi */}
          {validation && (
            <section className="space-y-4 rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[var(--ink)]">
                    2. Hasil pemeriksaan ({validation.ok ? 'Siap disimpan' : 'Perlu perbaikan'})
                  </h3>
                  <p className="tabular-nums text-xs text-[var(--ink-muted)]">
                    {validation.summary.unitsNew} bab baru · {validation.summary.unitsExisting} bab
                    sudah ada · {validation.summary.activitiesCount} aktivitas ·{' '}
                    {validation.summary.questionsCount} soal · {validation.summary.errorsCount}{' '}
                    gagal · {validation.summary.warningsCount} peringatan
                  </p>
                </div>

                <Button
                  type="button"
                  variant="primary"
                  size="xs"
                  disabled={!canEdit || !validation.ok}
                  loading={isCommitting}
                  loadingText="Menyimpan..."
                  onClick={runCommit}
                >
                  Simpan sebagai konsep
                </Button>
              </div>

              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {validation.blockReports.map((report) => {
                  const toneClass =
                    report.status === 'error'
                      ? 'border-[var(--bad)] bg-[var(--bad-soft)]'
                      : report.status === 'warning'
                        ? 'border-[var(--gold-press)] bg-[var(--gold-soft)]/50'
                        : 'border-[var(--ok)]/40 bg-[var(--ok-soft)]/40';
                  const StatusIcon =
                    report.status === 'error'
                      ? XCircle
                      : report.status === 'warning'
                        ? AlertTriangle
                        : CheckCircle2;
                  const statusLabel =
                    report.status === 'error'
                      ? 'Gagal'
                      : report.status === 'warning'
                        ? 'Perhatian'
                        : 'Siap';

                  return (
                    <div
                      key={`${report.scope}-${report.index}-${report.label}`}
                      className={`space-y-1 rounded-[12px] border p-3 ${toneClass}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[var(--ink)]">{report.label}</span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] px-2 py-0.5 text-[11px] font-bold text-[var(--ink)]">
                          <StatusIcon size={13} strokeWidth={1.8} aria-hidden="true" />
                          <span>{statusLabel}</span>
                        </span>
                      </div>
                      <ul className="space-y-0.5 text-xs text-[var(--ink)]">
                        {report.messages.map((m, idx) => (
                          <li key={`msg-${idx}`}>{m}</li>
                        ))}
                      </ul>
                      {report.hints.length > 0 && (
                        <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                          Saran: {report.hints.join(' ')}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      ) : (
        /* Tab 2: Room Chat Wawancara Interaktif bersama Nala */
        <section
          aria-label="Room chat wawancara AI Kit bersama Nala"
          className="overflow-hidden rounded-[18px] border border-[var(--line)] bg-[var(--surface)]"
        >
          {/* Header Room Chat */}
          <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] bg-[var(--surface-soft)] px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)]">
                <NalaMascot
                  mood={showTurn5Result ? 'approve' : 'teaching'}
                  size={30}
                  animated={false}
                />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-[var(--ink)]">
                  Wawancara AI Kit bersama Nala
                </h3>
                <p className="text-[11px] text-[var(--ink-muted)]">
                  Jawab bertahap untuk menyusun prompt &amp; templat Excel siap unggah.
                </p>
              </div>
            </div>

            {aiGoal !== null && (
              <button
                type="button"
                onClick={handleRestartInterview}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[9px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-soft)] hover:text-[var(--ink)]"
              >
                <RotateCcw size={13} strokeWidth={1.85} aria-hidden="true" />
                <span>Ulangi</span>
              </button>
            )}
          </div>

          {/* Aliran Pesan Chat */}
          <div className="space-y-4 bg-[var(--surface-soft)]/50 p-4">
            <AnimatePresence initial={false}>
              {/* GILIRAN 1: Tujuan */}
              <m.div key="turn-1" {...bubbleMotion} className="space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--forest-soft)] text-[var(--forest)]">
                    <Sparkles size={14} strokeWidth={1.9} aria-hidden="true" />
                  </span>
                  <div className="max-w-[88%] rounded-[16px] rounded-tl-[4px] border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--ink)]">
                    Halo! Saya <strong>Nala</strong>. Apa yang ingin Anda siapkan untuk bank soal
                    atau materi hari ini?
                  </div>
                </div>

                {aiGoal === null ? (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:pl-9">
                    <button
                      type="button"
                      onClick={() => {
                        setAiGoal('new');
                        scrollChatToBottom();
                      }}
                      className="rounded-[13px] border border-[var(--line-strong)] bg-[var(--surface)] p-3 text-left transition-all hover:border-[var(--forest)] hover:bg-[var(--forest-soft)]/40"
                    >
                      <p className="font-display text-xs font-bold text-[var(--ink)] sm:text-sm">
                        Buat materi &amp; soal baru
                      </p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--ink-muted)]">
                        Susun materi inti, contoh terbimbing, dan soal Level 1–4 dari topik bab.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAiGoal('convert');
                        scrollChatToBottom();
                      }}
                      className="rounded-[13px] border border-[var(--line-strong)] bg-[var(--surface)] p-3 text-left transition-all hover:border-[var(--forest)] hover:bg-[var(--forest-soft)]/40"
                    >
                      <p className="font-display text-xs font-bold text-[var(--ink)] sm:text-sm">
                        Konversi file soal mentah
                      </p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--ink-muted)]">
                        Ubah dokumen Word, PDF, foto soal, atau catatan teks ke Excel Nalamatika.
                      </p>
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => rewindTo('goal')}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-[9px] px-2.5 text-xs font-semibold text-[var(--ink-muted)] hover:bg-[var(--surface)] hover:text-[var(--ink)]"
                    >
                      <Pencil size={12} strokeWidth={1.85} aria-hidden="true" />
                      <span>Ubah</span>
                    </button>
                    <div className="max-w-[82%] rounded-[15px] rounded-tr-[4px] bg-[var(--forest)] px-3.5 py-2 text-xs font-semibold text-[var(--on-forest)] sm:text-sm">
                      {GOAL_LABELS[aiGoal]}
                    </div>
                  </div>
                )}
              </m.div>

              {/* GILIRAN 2 (Khusus Jalur Konversi): Sumber Berkas */}
              {showTurn2Source && (
                <m.div key="turn-2" {...bubbleMotion} className="space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--forest-soft)] text-[var(--forest)]">
                      <Sparkles size={14} strokeWidth={1.9} aria-hidden="true" />
                    </span>
                    <div className="max-w-[88%] rounded-[16px] rounded-tl-[4px] border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--ink)]">
                      Baik! Dari bentuk file apa soal mentah Anda berasal?
                    </div>
                  </div>

                  {rawSourceKind === null ? (
                    <div className="flex flex-wrap gap-2 sm:pl-9">
                      {(
                        [
                          { value: 'word_pdf', label: SOURCE_LABELS.word_pdf },
                          { value: 'photo', label: SOURCE_LABELS.photo },
                          { value: 'notes', label: SOURCE_LABELS.notes },
                        ] as const
                      ).map((src) => (
                        <button
                          key={src.value}
                          type="button"
                          onClick={() => {
                            setRawSourceKind(src.value);
                            scrollChatToBottom();
                          }}
                          className="min-h-[36px] rounded-full border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--forest)] hover:bg-[var(--forest-soft)] hover:text-[var(--forest)]"
                        >
                          {src.label}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => rewindTo('source')}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-[9px] px-2.5 text-xs font-semibold text-[var(--ink-muted)] hover:bg-[var(--surface)] hover:text-[var(--ink)]"
                      >
                        <Pencil size={12} strokeWidth={1.85} aria-hidden="true" />
                        <span>Ubah</span>
                      </button>
                      <div className="max-w-[82%] rounded-[15px] rounded-tr-[4px] bg-[var(--forest)] px-3.5 py-2 text-xs font-semibold text-[var(--on-forest)] sm:text-sm">
                        {SOURCE_LABELS[rawSourceKind]}
                      </div>
                    </div>
                  )}
                </m.div>
              )}

              {/* GILIRAN 3: Bab & Materi */}
              {showTurn3Unit && (
                <m.div key="turn-3" {...bubbleMotion} className="space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--forest-soft)] text-[var(--forest)]">
                      <Sparkles size={14} strokeWidth={1.9} aria-hidden="true" />
                    </span>
                    <div className="max-w-[88%] rounded-[16px] rounded-tl-[4px] border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--ink)]">
                      Untuk <strong>Bab</strong> mana konten ini disusun, dan apakah perlu disertai
                      ringkasan materi &amp; contoh soal?
                    </div>
                  </div>

                  {!unitConfirmed ? (
                    <div className="space-y-3 rounded-[14px] border border-[var(--line-strong)] bg-[var(--surface)] p-3.5 sm:ml-9">
                      {units.length > 0 && (
                        <div className="inline-flex rounded-[9px] border border-[var(--line)] bg-[var(--surface-soft)] p-0.5 text-xs">
                          <button
                            type="button"
                            onClick={() => setUnitMode('existing')}
                            className={[
                              'rounded-[7px] px-2.5 py-1 font-semibold',
                              unitMode === 'existing'
                                ? 'bg-[var(--forest)] text-[var(--on-forest)]'
                                : 'text-[var(--ink-muted)]',
                            ].join(' ')}
                          >
                            Pilih bab ada
                          </button>
                          <button
                            type="button"
                            onClick={() => setUnitMode('new')}
                            className={[
                              'rounded-[7px] px-2.5 py-1 font-semibold',
                              unitMode === 'new'
                                ? 'bg-[var(--forest)] text-[var(--on-forest)]'
                                : 'text-[var(--ink-muted)]',
                            ].join(' ')}
                          >
                            Kode bab baru
                          </button>
                        </div>
                      )}

                      {unitMode === 'existing' && units.length > 0 ? (
                        <div className="space-y-1">
                          <label
                            htmlFor="ai-unit-select"
                            className="block text-xs font-semibold text-[var(--ink)]"
                          >
                            Target Bab
                          </label>
                          <select
                            id="ai-unit-select"
                            value={selectedUnitId}
                            onChange={(e) => setSelectedUnitId(e.target.value)}
                            className="min-h-[40px] w-full rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-base font-medium text-[var(--ink)] sm:text-sm"
                          >
                            {units.map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.code} · {u.title} (Kelas {u.grade})
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                          <div className="space-y-1">
                            <label
                              htmlFor="ai-new-code"
                              className="block text-xs font-semibold text-[var(--ink)]"
                            >
                              Kode Bab
                            </label>
                            <input
                              id="ai-new-code"
                              type="text"
                              value={customUnitCode}
                              onChange={(e) => setCustomUnitCode(e.target.value)}
                              className="min-h-[40px] w-full rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 text-base text-[var(--ink)] sm:text-sm"
                            />
                          </div>
                          <div className="space-y-1">
                            <label
                              htmlFor="ai-new-grade"
                              className="block text-xs font-semibold text-[var(--ink)]"
                            >
                              Kelas
                            </label>
                            <select
                              id="ai-new-grade"
                              value={customUnitGrade}
                              onChange={(e) =>
                                setCustomUnitGrade(Number(e.target.value) as 10 | 11 | 12)
                              }
                              className="min-h-[40px] w-full rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 text-base text-[var(--ink)] sm:text-sm"
                            >
                              <option value={10}>Kelas X</option>
                              <option value={11}>Kelas XI</option>
                              <option value={12}>Kelas XII</option>
                            </select>
                          </div>
                          <div className="space-y-1 sm:col-span-3">
                            <label
                              htmlFor="ai-new-title"
                              className="block text-xs font-semibold text-[var(--ink)]"
                            >
                              Judul Bab
                            </label>
                            <input
                              id="ai-new-title"
                              type="text"
                              value={customUnitTitle}
                              onChange={(e) => setCustomUnitTitle(e.target.value)}
                              className="min-h-[40px] w-full rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-base text-[var(--ink)] sm:text-sm"
                            />
                          </div>
                        </div>
                      )}

                      <label className="inline-flex min-h-[34px] cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                        <input
                          type="checkbox"
                          checked={includeMaterials}
                          onChange={(e) => setIncludeMaterials(e.target.checked)}
                          className="h-4 w-4 rounded accent-[var(--forest)]"
                        />
                        <span>Sertakan ringkasan Materi &amp; Contoh Terbimbing</span>
                      </label>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setUnitConfirmed(true);
                            scrollChatToBottom();
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] bg-[var(--forest)] px-3.5 text-xs font-semibold text-[var(--on-forest)] hover:brightness-95"
                        >
                          <span>Lanjut</span>
                          <ArrowRight size={14} strokeWidth={1.9} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => rewindTo('unit')}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-[9px] px-2.5 text-xs font-semibold text-[var(--ink-muted)] hover:bg-[var(--surface)] hover:text-[var(--ink)]"
                      >
                        <Pencil size={12} strokeWidth={1.85} aria-hidden="true" />
                        <span>Ubah</span>
                      </button>
                      <div className="max-w-[82%] rounded-[15px] rounded-tr-[4px] bg-[var(--forest)] px-3.5 py-2 text-xs font-semibold text-[var(--on-forest)] sm:text-sm">
                        {effectiveCode} · {effectiveTitle} (Kelas {effectiveGrade})
                        {includeMaterials ? ' · + Materi & Contoh' : ' · Soal saja'}
                      </div>
                    </div>
                  )}
                </m.div>
              )}

              {/* GILIRAN 4: Level & Jumlah Soal */}
              {showTurn4Config && (
                <m.div key="turn-4" {...bubbleMotion} className="space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--forest-soft)] text-[var(--forest)]">
                      <Sparkles size={14} strokeWidth={1.9} aria-hidden="true" />
                    </span>
                    <div className="max-w-[88%] rounded-[16px] rounded-tl-[4px] border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--ink)]">
                      Terakhir, pilih level kesulitan dan{' '}
                      <strong>berapa banyak soal yang ingin dibuat di setiap levelnya</strong>.
                    </div>
                  </div>

                  {!configConfirmed ? (
                    <div className="space-y-3.5 rounded-[14px] border border-[var(--line-strong)] bg-[var(--surface)] p-3.5 sm:ml-9">
                      <div className="space-y-1.5">
                        <span className="block text-xs font-semibold text-[var(--ink)]">
                          Level yang disiapkan (bisa pilih lebih dari satu)
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {([1, 2, 3, 4] as const).map((lvl) => {
                            const active = selectedLevels.includes(lvl);
                            return (
                              <button
                                key={lvl}
                                type="button"
                                onClick={() => toggleLevel(lvl)}
                                aria-pressed={active}
                                className={[
                                  'min-h-[34px] rounded-[9px] border px-2.5 text-xs font-semibold transition-colors',
                                  active
                                    ? 'border-[var(--forest)] bg-[var(--forest-soft)] text-[var(--forest)]'
                                    : 'border-[var(--line)] bg-[var(--surface-soft)] text-[var(--ink-muted)] hover:text-[var(--ink)]',
                                ].join(' ')}
                              >
                                {LEVEL_SHORT_LABELS[lvl]}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <span className="block text-xs font-semibold text-[var(--ink)]">
                          Jumlah soal di tiap level
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {[2, 3, 5, 8].map((count) => (
                            <button
                              key={count}
                              type="button"
                              onClick={() => setQuestionCountPerLevel(count)}
                              aria-pressed={questionCountPerLevel === count}
                              className={[
                                'min-h-[34px] rounded-[9px] border px-3 text-xs font-semibold transition-colors',
                                questionCountPerLevel === count
                                  ? 'border-[var(--forest)] bg-[var(--forest-soft)] text-[var(--forest)]'
                                  : 'border-[var(--line)] bg-[var(--surface-soft)] text-[var(--ink-muted)] hover:text-[var(--ink)]',
                              ].join(' ')}
                            >
                              {count} soal
                            </button>
                          ))}
                          <label className="inline-flex items-center gap-1.5 pl-1 text-xs text-[var(--ink-muted)]">
                            <span>Lainnya:</span>
                            <input
                              type="number"
                              aria-label="Jumlah soal per level"
                              min={1}
                              max={20}
                              value={questionCountPerLevel}
                              onChange={(e) =>
                                setQuestionCountPerLevel(
                                  Math.max(1, Math.min(20, Number(e.target.value) || 3)),
                                )
                              }
                              className="h-[36px] w-16 rounded-[9px] border border-[var(--line-strong)] bg-[var(--surface)] px-2 text-center text-base font-semibold text-[var(--ink)] sm:text-sm"
                            />
                          </label>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <span className="block text-xs font-semibold text-[var(--ink)]">
                          Bentuk soal
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {(['mixed', 'mcq', 'short_answer'] as const).map((mix) => (
                            <button
                              key={mix}
                              type="button"
                              onClick={() => setQuestionMix(mix)}
                              aria-pressed={questionMix === mix}
                              className={[
                                'min-h-[34px] rounded-[9px] border px-3 text-xs font-semibold transition-colors',
                                questionMix === mix
                                  ? 'border-[var(--forest)] bg-[var(--forest-soft)] text-[var(--forest)]'
                                  : 'border-[var(--line)] bg-[var(--surface-soft)] text-[var(--ink-muted)] hover:text-[var(--ink)]',
                              ].join(' ')}
                            >
                              {MIX_LABELS[mix]}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="ai-extra-note"
                          className="block text-xs font-semibold text-[var(--ink)]"
                        >
                          Catatan tambahan untuk AI (opsional)
                        </label>
                        <input
                          id="ai-extra-note"
                          type="text"
                          value={extraNote}
                          onChange={(e) => setExtraNote(e.target.value)}
                          placeholder="Contoh: Gunakan konteks kehidupan sehari-hari."
                          className="min-h-[40px] w-full rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-base text-[var(--ink)] sm:text-sm"
                        />
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setConfigConfirmed(true);
                            scrollChatToBottom();
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] bg-[var(--forest)] px-3.5 text-xs font-semibold text-[var(--on-forest)] hover:brightness-95"
                        >
                          <span>Buatkan Prompt</span>
                          <Sparkles size={14} strokeWidth={1.9} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => rewindTo('config')}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-[9px] px-2.5 text-xs font-semibold text-[var(--ink-muted)] hover:bg-[var(--surface)] hover:text-[var(--ink)]"
                      >
                        <Pencil size={12} strokeWidth={1.85} aria-hidden="true" />
                        <span>Ubah</span>
                      </button>
                      <div className="max-w-[82%] rounded-[15px] rounded-tr-[4px] bg-[var(--forest)] px-3.5 py-2 text-xs font-semibold text-[var(--on-forest)] sm:text-sm">
                        Lv. {sortedLevels.join(', ')} · {questionCountPerLevel} soal/level ·{' '}
                        {MIX_LABELS[questionMix]}
                      </div>
                    </div>
                  )}
                </m.div>
              )}

              {/* GILIRAN 5: Hasil Prompt & Templat Excel */}
              {showTurn5Result && (
                <m.div key="turn-5" {...bubbleMotion} className="space-y-3">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--ok-soft)] text-[var(--ok)]">
                      <CheckCircle2 size={15} strokeWidth={2} aria-hidden="true" />
                    </span>
                    <div className="w-full space-y-3 rounded-[16px] rounded-tl-[4px] border border-[var(--forest)]/35 bg-[var(--surface)] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-display text-sm font-bold text-[var(--ink)]">
                            Prompt Siap Pakai · {effectiveCode} ({effectiveTitle})
                          </p>
                          <p className="text-[11px] text-[var(--ink-muted)]">
                            Salin prompt lalu kirim ke AI pilihan Anda bersama file soal jika ada.
                          </p>
                        </div>
                        <span className="rounded-full bg-[var(--ok-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ok)]">
                          Siap
                        </span>
                      </div>

                      <pre className="max-h-56 overflow-auto rounded-[12px] border border-[var(--line)] bg-[var(--surface-soft)] p-3 text-xs leading-relaxed whitespace-pre-wrap text-[var(--ink)]">
                        {generatedPrompt}
                      </pre>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={handleCopyPrompt}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] bg-[var(--forest)] px-3.5 text-xs font-semibold text-[var(--on-forest)] hover:brightness-95"
                          >
                            {copiedPrompt ? (
                              <Check size={14} strokeWidth={2} aria-hidden="true" />
                            ) : (
                              <Copy size={14} strokeWidth={1.85} aria-hidden="true" />
                            )}
                            <span>{copiedPrompt ? 'Tersalin' : 'Salin prompt'}</span>
                          </button>

                          <a
                            href={templateDownloadHref}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
                          >
                            <Download size={14} strokeWidth={1.85} aria-hidden="true" />
                            <span>Templat {effectiveCode}.xlsx</span>
                          </a>
                        </div>

                        <button
                          type="button"
                          onClick={() => setActiveTab('excel')}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] border border-[var(--forest)]/40 bg-[var(--forest-soft)] px-3 text-xs font-semibold text-[var(--forest)] hover:bg-[var(--forest)] hover:text-[var(--on-forest)]"
                        >
                          <span>Lanjut Unggah Excel</span>
                          <ArrowRight size={14} strokeWidth={1.9} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                </m.div>
              )}
            </AnimatePresence>
            <div ref={chatEndRef} />
          </div>
        </section>
      )}

      {/* Riwayat Impor Terakhir */}
      <section className="space-y-2.5 rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-4">
        <h3 className="font-display text-sm font-bold text-[var(--ink)]">Riwayat impor terakhir</h3>
        {recentJobs.length === 0 ? (
          <p className="text-xs text-[var(--ink-muted)]">Belum ada riwayat impor konten.</p>
        ) : (
          <ul className="divide-y divide-[var(--line)]">
            {recentJobs.slice(0, 5).map((job) => (
              <li
                key={job.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs first:pt-0 last:pb-0"
              >
                <span className="font-semibold text-[var(--ink)]">
                  {job.source.toUpperCase()} ·{' '}
                  {job.status === 'committed'
                    ? 'Tersimpan'
                    : job.status === 'failed'
                      ? 'Gagal'
                      : 'Tervalidasi'}{' '}
                  ({job.summary.unitsCreated ?? 0} bab, {job.summary.questionsCreated ?? 0} soal)
                </span>
                <span className="tabular-nums text-[var(--ink-muted)]">
                  {job.createdAt.slice(0, 10)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
