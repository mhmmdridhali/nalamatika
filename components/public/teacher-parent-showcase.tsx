'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { Check, FileText, Users } from 'lucide-react';
import { useState } from 'react';
import { MasteryShapeIcon, type MasteryLevelCode } from '@/components/ui/mastery-icons';

type ShowcaseTab = 'teacher' | 'report';

const TEACHER_POINTS = [
  {
    num: '01',
    title: 'Bagikan satu kode kelas',
    body: 'Siswa tinggal memasukkan kode 8 huruf untuk terhubung ke bimbinganmu.',
  },
  {
    num: '02',
    title: 'Periksa uraian langsung di layar',
    body: 'Nilai soal esai dengan rubrik 1–3 dan beri saran bab berikutnya dalam satu klik.',
  },
  {
    num: '03',
    title: 'Data siswa tersimpan terpisah',
    body: 'Setiap guru hanya melihat siswa bimbingannya sendiri, bebas iklan dan papan peringkat.',
  },
] as const;

const REPORT_POINTS = [
  {
    num: '01',
    title: 'Ringkas untuk orang tua',
    body: 'Merangkum jumlah hari belajar, sesi selesai, dan capaian tiap bab dalam format A4.',
  },
  {
    num: '02',
    title: 'Soroti topik yang perlu diulang',
    body: 'Orang tua tahu bagian mana yang sudah dikuasai dan mana yang perlu latihan tambahan.',
  },
  {
    num: '03',
    title: 'Tanpa kunci jawaban maupun catatan privat',
    body: 'Catatan pribadi guru dan kunci soal tidak pernah ikut tercetak ke dalam PDF.',
  },
] as const;

const SAMPLE_STUDENTS: ReadonlyArray<{
  name: string;
  grade: string;
  status: string;
  statuses: readonly [
    'achieved' | 'in_progress' | 'not_started' | 'locked',
    'achieved' | 'in_progress' | 'not_started' | 'locked',
    'achieved' | 'in_progress' | 'not_started' | 'locked',
    'achieved' | 'in_progress' | 'not_started' | 'locked',
  ];
}> = [
  {
    name: 'Siti Rahmawati',
    grade: 'Kelas X',
    status: 'Perlu dinilai',
    statuses: ['achieved', 'achieved', 'in_progress', 'locked'],
  },
  {
    name: 'Ahmad Fauzan',
    grade: 'Kelas XI',
    status: 'Aktif hari ini',
    statuses: ['achieved', 'achieved', 'achieved', 'in_progress'],
  },
  {
    name: 'Nadia Putri',
    grade: 'Kelas X',
    status: 'Aktif kemarin',
    statuses: ['achieved', 'in_progress', 'locked', 'locked'],
  },
];

const LEVEL_CODES: readonly MasteryLevelCode[] = ['FND', 'APP', 'ADV', 'MST'];

const REPORT_ROWS: ReadonlyArray<{
  code: string;
  bab: string;
  statuses: readonly ('achieved' | 'in_progress' | 'not_started' | 'locked')[];
}> = [
  {
    code: 'X-01',
    bab: 'Eksponen & Bentuk Akar',
    statuses: ['achieved', 'achieved', 'in_progress', 'locked'],
  },
  {
    code: 'X-02',
    bab: 'Logaritma',
    statuses: ['achieved', 'in_progress', 'locked', 'locked'],
  },
  {
    code: 'X-03',
    bab: 'Barisan & Deret',
    statuses: ['not_started', 'locked', 'locked', 'locked'],
  },
];

/**
 * Seksi "Untuk Guru & Orang Tua" bergaya Product Preview 2-Tab dengan daftar bernomor polos
 * (menghindari kotak ikon berulang & tumpukan card generik).
 */
export function TeacherParentShowcase() {
  const [activeTab, setActiveTab] = useState<ShowcaseTab>('teacher');
  const points = activeTab === 'teacher' ? TEACHER_POINTS : REPORT_POINTS;

  return (
    <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10">
      {/* Kolom Kiri: Tab Switcher + Poin Editorial Polos dengan Divider Tipis */}
      <div className="space-y-6 lg:col-span-5">
        <div
          role="tablist"
          aria-label="Pilih sudut pandang pendampingan"
          className="inline-flex w-full rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-1.5 shadow-[var(--shadow-sm)] sm:w-auto"
        >
          {(
            [
              { id: 'teacher', label: 'Tampilan Guru', icon: Users },
              { id: 'report', label: 'Laporan PDF', icon: FileText },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={[
                  'relative inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-[12px] px-4 py-2 text-sm font-bold whitespace-nowrap transition-colors sm:flex-initial',
                  active
                    ? 'text-[var(--on-forest)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]',
                ].join(' ')}
              >
                {active && (
                  <motion.span
                    layoutId="teacher-showcase-pill"
                    transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-0 rounded-[12px] bg-[var(--forest)]"
                  />
                )}
                <Icon size={16} strokeWidth={1.9} aria-hidden="true" className="relative z-10" />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Poin bernomor polos dengan garis pemisah tipis */}
        <ol className="divide-y divide-[var(--line)] border-t border-b border-[var(--line)]">
          {points.map((item) => (
            <li key={item.num} className="flex items-start gap-4 py-4">
              <span className="tabular-nums font-display mt-0.5 text-sm font-extrabold text-[var(--forest)]">
                {item.num}
              </span>
              <div className="space-y-1">
                <h3 className="font-display text-base font-bold text-[var(--ink)]">{item.title}</h3>
                <p className="text-sm leading-relaxed text-[var(--ink-muted)]">{item.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
          Akun guru baru diaktifkan melalui Helpdesk Resmi Nalamatika agar data belajar siswa tetap
          terjaga.
        </p>
      </div>

      {/* Kolom Kanan: Stage Miniatur Produk Interaktif */}
      <div className="lg:col-span-7">
        <div className="rounded-[24px] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--shadow-md)] sm:p-6">
          <AnimatePresence mode="wait">
            {activeTab === 'teacher' ? (
              <motion.div
                key="teacher-preview"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-4"
              >
                {/* Header miniatur ruang guru */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-4">
                  <div>
                    <p className="text-xs font-semibold text-[var(--ink-muted)]">
                      Ruang Guru · Ringkasan Kelas
                    </p>
                    <p className="font-display text-lg font-bold text-[var(--ink)]">
                      Daftar Siswa Bimbingan
                    </p>
                  </div>
                  <div className="flex items-center gap-2 rounded-[12px] border border-[var(--forest-soft)] bg-[var(--forest-soft)] px-3 py-1.5">
                    <span className="text-xs font-medium text-[var(--ink-muted)]">Kode kelas:</span>
                    <span className="tabular-nums font-display text-sm font-extrabold tracking-wider text-[var(--forest)]">
                      NALA842K
                    </span>
                  </div>
                </div>

                {/* Miniatur tabel siswa */}
                <div className="overflow-hidden rounded-[16px] border border-[var(--line)]">
                  <table className="w-full border-collapse text-left text-xs sm:text-sm">
                    <thead className="border-b border-[var(--line)] bg-[var(--surface-soft)] text-[11px] font-bold uppercase tracking-wide text-[var(--ink-muted)]">
                      <tr>
                        <th className="px-3.5 py-2.5">Siswa</th>
                        <th className="px-3.5 py-2.5">Progres Level</th>
                        <th className="px-3.5 py-2.5 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line)]">
                      {SAMPLE_STUDENTS.map((stu) => (
                        <tr key={stu.name} className="bg-[var(--surface)]">
                          <td className="px-3.5 py-3">
                            <p className="font-bold text-[var(--ink)]">{stu.name}</p>
                            <p className="text-[11px] text-[var(--ink-muted)]">{stu.grade}</p>
                          </td>
                          <td className="px-3.5 py-3">
                            <div className="flex items-center gap-1.5">
                              {LEVEL_CODES.map((lvl, idx) => (
                                <MasteryShapeIcon
                                  key={lvl}
                                  level={lvl}
                                  status={stu.statuses[idx] ?? 'locked'}
                                  size={18}
                                />
                              ))}
                            </div>
                          </td>
                          <td className="px-3.5 py-3 text-right">
                            <span
                              className={[
                                'inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                                stu.status === 'Perlu dinilai'
                                  ? 'bg-[var(--gold-soft)] text-[var(--on-gold)]'
                                  : 'bg-[var(--ok-soft)] text-[var(--ok)]',
                              ].join(' ')}
                            >
                              {stu.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Miniatur bar penilaian uraian */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] px-4 py-3 text-xs">
                  <div>
                    <span className="font-bold text-[var(--ink)]">Penilaian Uraian · </span>
                    <span className="text-[var(--ink-muted)]">
                      &ldquo;Langkah penyederhanaan pangkat sudah runtut.&rdquo;
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ok-soft)] px-2.5 py-1 font-bold text-[var(--ok)]">
                    <Check size={13} strokeWidth={2.4} aria-hidden="true" />
                    Rubrik 3 · Baik
                  </span>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="report-preview"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                className="rounded-[16px] border border-[var(--line)] bg-[var(--paper)] p-4 sm:p-6"
              >
                {/* Simulasi lembar dokumen A4 PDF */}
                <div className="space-y-4 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--shadow-sm)] sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b-2 border-[var(--ink)] pb-3">
                    <div>
                      <p className="text-[10px] font-extrabold tracking-widest text-[var(--forest)] uppercase">
                        NALAMATIKA · LAPORAN BELAJAR
                      </p>
                      <p className="font-display text-base font-bold text-[var(--ink)]">
                        Laporan Perkembangan Belajar
                      </p>
                    </div>
                    <div className="text-left text-[11px] text-[var(--ink-muted)] sm:text-right">
                      <p>Siswa: Siti Rahmawati (Kelas X)</p>
                      <p>Periode: 30 hari terakhir</p>
                    </div>
                  </div>

                  {/* 3 Ringkasan KPI PDF */}
                  <div className="grid grid-cols-3 gap-2.5 text-center">
                    <div className="rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-2 py-2.5">
                      <p className="text-[10px] font-semibold text-[var(--ink-muted)]">
                        Hari belajar
                      </p>
                      <p className="tabular-nums font-display text-base font-extrabold text-[var(--ink)]">
                        14 hari
                      </p>
                    </div>
                    <div className="rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-2 py-2.5">
                      <p className="text-[10px] font-semibold text-[var(--ink-muted)]">
                        Sesi selesai
                      </p>
                      <p className="tabular-nums font-display text-base font-extrabold text-[var(--ink)]">
                        11 sesi
                      </p>
                    </div>
                    <div className="rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-2 py-2.5">
                      <p className="text-[10px] font-semibold text-[var(--ink-muted)]">
                        Level tercapai
                      </p>
                      <p className="tabular-nums font-display text-base font-extrabold text-[var(--forest)]">
                        5 / 12
                      </p>
                    </div>
                  </div>

                  {/* Matriks mini Bab x Lv. 1-4 */}
                  <div className="overflow-hidden rounded-[10px] border border-[var(--line)]">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead className="border-b border-[var(--line)] bg-[var(--surface-soft)] text-[10px] font-bold text-[var(--ink-muted)] uppercase">
                        <tr>
                          <th className="px-3 py-2">Bab</th>
                          <th className="px-2 py-2 text-center">Lv. 1</th>
                          <th className="px-2 py-2 text-center">Lv. 2</th>
                          <th className="px-2 py-2 text-center">Lv. 3</th>
                          <th className="px-2 py-2 text-center">Lv. 4</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--line)]">
                        {REPORT_ROWS.map((row) => (
                          <tr key={row.code}>
                            <td className="px-3 py-2 font-semibold text-[var(--ink)]">
                              <span className="mr-1.5 text-[11px] font-bold text-[var(--forest)] tabular-nums">
                                {row.code}
                              </span>
                              <span>{row.bab}</span>
                            </td>
                            {LEVEL_CODES.map((lvl, idx) => (
                              <td key={lvl} className="px-2 py-2 text-center">
                                <span className="inline-flex justify-center">
                                  <MasteryShapeIcon
                                    level={lvl}
                                    status={row.statuses[idx] ?? 'locked'}
                                    size={16}
                                  />
                                </span>
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
