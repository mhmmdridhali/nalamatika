'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Sparkles,
  Upload,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StatusBanner } from '@/components/ui/status-banner';
import type {
  ImportCommitResponse,
  ImportValidationResponse,
  RecentImportJobItem,
} from '@/lib/server/import-service';

export interface AiPromptPreset {
  id: string;
  label: string;
  prompt: string;
}

export interface ContentImportViewProps {
  canEdit: boolean;
  aiPrompts: AiPromptPreset[];
  recentJobs: RecentImportJobItem[];
}

export function ContentImportView({ canEdit, aiPrompts, recentJobs }: ContentImportViewProps) {
  const router = useRouter();
  const [sourceTab, setSourceTab] = useState<'text' | 'file'>('text');
  const [nalaMdText, setNalaMdText] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [showPromptPanel, setShowPromptPanel] = useState(false);
  const [selectedPromptId, setSelectedPromptId] = useState(aiPrompts[0]?.id ?? '');
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const [isValidating, setIsValidating] = useState(false);
  const [isCommitting, setIsCommitting] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [validation, setValidation] = useState<ImportValidationResponse | null>(null);
  const [commitSuccess, setCommitSuccess] = useState<ImportCommitResponse | null>(null);

  const activePrompt = aiPrompts.find((p) => p.id === selectedPromptId) ?? aiPrompts[0];

  async function handleCopyPrompt() {
    if (!activePrompt) return;
    try {
      await navigator.clipboard.writeText(activePrompt.prompt);
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 2000);
    } catch {
      setErrorText(
        'Gagal menyalin ke papan klip. Anda dapat menyalin langsung dari kotak di bawah.',
      );
    }
  }

  async function runValidation() {
    setErrorText(null);
    setCommitSuccess(null);
    setIsValidating(true);

    try {
      let res: Response;
      if (sourceTab === 'text') {
        res = await fetch('/api/impor', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'validate', source: 'text', text: nalaMdText }),
        });
      } else {
        if (!selectedFile) {
          setErrorText('Pilih berkas CSV atau XLSX terlebih dahulu.');
          setIsValidating(false);
          return;
        }
        const fd = new FormData();
        fd.append('action', 'validate');
        fd.append('file', selectedFile);
        res = await fetch('/api/impor', { method: 'POST', body: fd });
      }

      const data = (await res.json()) as ImportValidationResponse & { error?: string };
      if (!res.ok) {
        setValidation(null);
        setErrorText(data.error ?? 'Gagal memeriksa berkas impor.');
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
    if (!validation || !validation.ok) return;
    setErrorText(null);
    setIsCommitting(true);

    try {
      let res: Response;
      if (sourceTab === 'text') {
        res = await fetch('/api/impor', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'commit', source: 'text', text: nalaMdText }),
        });
      } else {
        if (!selectedFile) {
          setErrorText('Berkas belum dipilih.');
          setIsCommitting(false);
          return;
        }
        const fd = new FormData();
        fd.append('action', 'commit');
        fd.append('file', selectedFile);
        res = await fetch('/api/impor', { method: 'POST', body: fd });
      }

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
      router.refresh();
    } catch {
      setErrorText('Terjadi gangguan jaringan saat menyimpan impor.');
    } finally {
      setIsCommitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/guru/konten"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
        >
          <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>Kembali ke daftar unit</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setShowPromptPanel((prev) => !prev)}
          >
            <Sparkles size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Salin petunjuk AI</span>
          </Button>
          <a
            href="/api/impor?template=xlsx"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
          >
            <Download size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Templat XLSX</span>
          </a>
          <a
            href="/api/impor?template=csv"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
          >
            <Download size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Templat CSV</span>
          </a>
        </div>
      </div>

      {!canEdit && (
        <StatusBanner tone="info" title="Izin penyuntingan diperlukan">
          Akun Anda berada dalam mode baca saja sehingga belum dapat mengimpor konten baru.
        </StatusBanner>
      )}

      {showPromptPanel && aiPrompts.length > 0 && (
        <section
          aria-label="Kit petunjuk AI Nala-MD"
          className="space-y-3 rounded-[16px] border border-[var(--forest)] bg-[var(--forest-soft)] p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[var(--ink)]">
                Kit petunjuk AI (Format Nala-MD)
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Salin petunjuk di bawah ke AI pilihan Anda, lalu tempel hasilnya ke Langkah 1.
              </p>
            </div>
            <Button type="button" variant="primary" onClick={handleCopyPrompt}>
              {copiedPrompt ? (
                <>
                  <Check size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Copy size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>Salin petunjuk</span>
                </>
              )}
            </Button>
          </div>

          <div className="flex flex-wrap gap-2">
            {aiPrompts.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPromptId(p.id)}
                aria-pressed={p.id === activePrompt?.id}
                className={[
                  'min-h-[44px] rounded-[10px] border px-3 text-xs font-semibold',
                  p.id === activePrompt?.id
                    ? 'border-[var(--forest)] bg-[var(--surface)] text-[var(--forest)]'
                    : 'border-[var(--line)] bg-[var(--paper)] text-[var(--ink)]',
                ].join(' ')}
              >
                {p.label}
              </button>
            ))}
          </div>

          {activePrompt && (
            <pre className="max-h-60 overflow-auto rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3.5 text-xs leading-relaxed whitespace-pre-wrap text-[var(--ink)]">
              {activePrompt.prompt}
            </pre>
          )}
        </section>
      )}

      {errorText && <StatusBanner tone="bad">{errorText}</StatusBanner>}

      {commitSuccess && (
        <StatusBanner tone="ok" title="Impor berhasil disimpan sebagai Konsep">
          <div className="space-y-2">
            <p>
              Tersimpan {commitSuccess.unitsCreated} unit baru ({commitSuccess.unitsReused} unit
              sudah ada), {commitSuccess.activitiesCreated} aktivitas materi, dan{' '}
              {commitSuccess.questionsCreated} soal berstatus Konsep.
            </p>
            <Link
              href="/guru/konten"
              className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[var(--forest)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--forest)] hover:bg-[var(--forest-soft)]"
            >
              Lihat di daftar unit
            </Link>
          </div>
        </StatusBanner>
      )}

      {/* Langkah 1: Pilih sumber & masukkan konten */}
      <section
        aria-labelledby="import-step-1"
        className="space-y-4 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="import-step-1" className="font-display text-xl font-bold text-[var(--ink)]">
            Langkah 1 · Masukkan konten
          </h2>

          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Sumber impor">
            <button
              type="button"
              role="tab"
              aria-selected={sourceTab === 'text'}
              onClick={() => {
                setSourceTab('text');
                setValidation(null);
                setErrorText(null);
              }}
              className={[
                'inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border px-3.5 text-sm font-semibold',
                sourceTab === 'text'
                  ? 'border-[var(--forest)] bg-[var(--forest-soft)] text-[var(--forest)]'
                  : 'border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)]',
              ].join(' ')}
            >
              <FileText size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Tempel teks Nala-MD</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={sourceTab === 'file'}
              onClick={() => {
                setSourceTab('file');
                setValidation(null);
                setErrorText(null);
              }}
              className={[
                'inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border px-3.5 text-sm font-semibold',
                sourceTab === 'file'
                  ? 'border-[var(--forest)] bg-[var(--forest-soft)] text-[var(--forest)]'
                  : 'border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)]',
              ].join(' ')}
            >
              <FileSpreadsheet size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Unggah CSV / XLSX</span>
            </button>
          </div>
        </div>

        {sourceTab === 'text' ? (
          <div className="space-y-2">
            <label
              htmlFor="nala-md-textarea"
              className="block text-sm font-semibold text-[var(--ink)]"
            >
              Teks format baku Nala-MD
            </label>
            <textarea
              id="nala-md-textarea"
              rows={10}
              disabled={!canEdit}
              value={nalaMdText}
              onChange={(e) => {
                setNalaMdText(e.target.value);
                setValidation(null);
              }}
              placeholder={
                '# unit: X-02\n\n## materi: Memahami Logaritma\nLogaritma adalah kebalikan eksponen: $2^3 = 8 \\iff {}^{2}\\log(8) = 3$.\n\n## soal | level: FND | tipe: pilihan_ganda | tag: definisi-logaritma\nNilai ${}^{2}\\log(8)$ adalah ...\n- [ ] 2\n- [x] 3\n- [ ] 4\n> pembahasan: Karena $2^3 = 8$, maka hasilnya $3$.'
              }
              className="w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--paper)] px-3.5 py-3 text-sm leading-relaxed text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
            />
          </div>
        ) : (
          <div className="space-y-3 rounded-[12px] border border-dashed border-[var(--line-strong)] bg-[var(--paper)] p-5">
            <label className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]">
              <Upload size={18} strokeWidth={1.75} aria-hidden="true" />
              <span>{selectedFile ? selectedFile.name : 'Pilih berkas .csv atau .xlsx'}</span>
              <input
                type="file"
                accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                disabled={!canEdit}
                onChange={(e) => {
                  setSelectedFile(e.target.files?.[0] ?? null);
                  setValidation(null);
                  setErrorText(null);
                }}
                className="sr-only"
              />
            </label>
            <p className="text-xs text-[var(--ink-muted)]">
              Berkas XLSX dapat berisi sheet <code>units</code>, <code>activities</code>, dan{' '}
              <code>questions</code>. Berkas CSV menggunakan kolom sesuai templat. Maksimal 4 MB.
            </p>
          </div>
        )}

        <div>
          <Button
            type="button"
            variant="primary"
            disabled={!canEdit}
            loading={isValidating}
            loadingText="Memeriksa isi..."
            onClick={runValidation}
          >
            Periksa format & validasi
          </Button>
        </div>
      </section>

      {/* Langkah 2 & 3: Hasil validasi per blok/baris & konfirmasi simpan */}
      {validation && (
        <section
          aria-labelledby="import-step-2"
          className="space-y-4 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-3">
            <div>
              <h2 id="import-step-2" className="font-display text-xl font-bold text-[var(--ink)]">
                Langkah 2 · Hasil pemeriksaan ({validation.ok ? 'Siap disimpan' : 'Perlu perbaikan'}
                )
              </h2>
              <p className="tabular-nums text-xs text-[var(--ink-muted)]">
                {validation.summary.unitsNew} unit baru · {validation.summary.unitsExisting} unit
                sudah ada · {validation.summary.activitiesCount} aktivitas ·{' '}
                {validation.summary.questionsCount} soal · {validation.summary.errorsCount} gagal ·{' '}
                {validation.summary.warningsCount} peringatan
              </p>
            </div>

            <Button
              type="button"
              variant="primary"
              disabled={!canEdit || !validation.ok}
              disabledReason={
                !validation.ok ? 'Perbaiki semua bagian bertanda Gagal terlebih dahulu.' : undefined
              }
              loading={isCommitting}
              loadingText="Menyimpan sebagai konsep..."
              onClick={runCommit}
            >
              Simpan sebagai konsep
            </Button>
          </div>

          <p className="text-xs text-[var(--ink-muted)]">
            Belum ada data yang ditulis ke database sampai Anda menekan tombol{' '}
            <strong>Simpan sebagai konsep</strong>.
          </p>

          <div className="space-y-2.5">
            {validation.blockReports.map((report) => {
              const toneClass =
                report.status === 'error'
                  ? 'border-[var(--bad)] bg-[var(--bad-soft)]'
                  : report.status === 'warning'
                    ? 'border-[var(--line-strong)] bg-[var(--mustard-soft)]'
                    : 'border-[var(--ok)]/40 bg-[var(--ok-soft)]/50';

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
                    ? 'Perlu perhatian'
                    : 'Siap';

              return (
                <div
                  key={`${report.scope}-${report.index}-${report.label}`}
                  className={`space-y-1.5 rounded-[12px] border p-3.5 ${toneClass}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-[var(--ink)]">{report.label}</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] px-2.5 py-0.5 text-xs font-bold text-[var(--ink)]">
                      <StatusIcon size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>{statusLabel}</span>
                    </span>
                  </div>

                  <ul className="space-y-0.5 text-xs text-[var(--ink)]">
                    {report.messages.map((m, idx) => (
                      <li key={`msg-${idx}`}>{m}</li>
                    ))}
                  </ul>

                  {report.hints.length > 0 && (
                    <p className="text-xs font-medium text-[var(--ink-muted)]">
                      Saran perbaikan: {report.hints.join(' ')}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Riwayat impor terakhir */}
      <section
        aria-labelledby="import-history-heading"
        className="space-y-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-5"
      >
        <h2
          id="import-history-heading"
          className="font-display text-lg font-bold text-[var(--ink)]"
        >
          Riwayat impor terakhir
        </h2>

        {recentJobs.length === 0 ? (
          <p className="text-sm text-[var(--ink-muted)]">Belum ada riwayat impor konten.</p>
        ) : (
          <ul className="divide-y divide-[var(--line)] rounded-[12px] border border-[var(--line)] bg-[var(--paper)]">
            {recentJobs.map((job) => (
              <li
                key={job.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs sm:text-sm"
              >
                <div className="space-y-0.5">
                  <span className="font-semibold text-[var(--ink)]">
                    Sumber: {job.source.toUpperCase()} · Status:{' '}
                    {job.status === 'committed'
                      ? 'Tersimpan'
                      : job.status === 'failed'
                        ? 'Gagal'
                        : 'Tervalidasi'}
                  </span>
                  <p className="tabular-nums text-xs text-[var(--ink-muted)]">
                    Unit baru: {job.summary.unitsCreated ?? 0} · Aktivitas:{' '}
                    {job.summary.activitiesCreated ?? 0} · Soal: {job.summary.questionsCreated ?? 0}
                  </p>
                </div>
                <span className="tabular-nums text-xs text-[var(--ink-muted)]">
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
