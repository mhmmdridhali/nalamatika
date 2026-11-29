import { describe, expect, it } from 'vitest';
import { csvRowsToObjects, parseCsv, serializeCsv } from '@/lib/content/csv-codec';
import { parseSpreadsheetTables } from '@/lib/content/import-spreadsheet';

describe('Spreadsheet (CSV/XLSX) import parser & validator (M7)', () => {
  it('parses RFC-4180 CSV with BOM, quotes, and semicolon delimiter', () => {
    const csv = '\uFEFFunit_code;level;type;stem\r\n"X-02";FND;mcq;"Nilai $2^3$; hitung"\r\n';
    const rows = parseCsv(csv);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toEqual(['X-02', 'FND', 'mcq', 'Nilai $2^3$; hitung']);
  });

  it('validates valid units, activities, and questions including short_answer & essay', () => {
    const res = parseSpreadsheetTables({
      unitsRows: [
        {
          rowNumber: 2,
          data: {
            code: 'X-02',
            grade: '10',
            track: 'REG',
            title: 'Logaritma',
            summary: 'Konsep dasar logaritma',
            learning_objectives: 'Memahami definisi;Menyederhanakan sifat',
            est_minutes: '45',
            is_public: 'true',
          },
        },
      ],
      activitiesRows: [
        {
          rowNumber: 2,
          data: {
            unit_code: 'X-02',
            kind: 'MAT',
            title: 'Definisi Logaritma',
            subunit_code: 'X-02.01',
            est_minutes: '10',
            content_md: 'Jika $2^3 = 8$, maka $^2\\log(8) = 3$.',
          },
        },
      ],
      questionsRows: [
        {
          rowNumber: 2,
          data: {
            unit_code: 'X-02',
            level: 'FND',
            type: 'mcq',
            stem: 'Nilai $^2\\log(8)$ adalah ...',
            opt_a: '2',
            opt_b: '3',
            opt_c: '4',
            opt_d: '8',
            correct: 'B',
            explanation: 'Karena $2^3 = 8$, hasilnya $3$.',
            tags: 'definisi-logaritma',
          },
        },
        {
          rowNumber: 3,
          data: {
            unit_code: 'X-02',
            level: 'APP',
            type: 'short_answer',
            stem: 'Tentukan $x$ dan $y$.',
            fields: 'x=16; y=1/2||0,5',
            explanation: 'Substitusi langsung.',
            tags: 'persamaan-logaritma',
          },
        },
        {
          rowNumber: 4,
          data: {
            unit_code: 'X-02',
            level: 'MST',
            type: 'essay',
            stem: 'Jelaskan mengapa $^1\\log(5)$ tidak terdefinisi.',
            rubric_1: 'Belum tepat',
            rubric_2: 'Memadai',
            rubric_3: 'Baik',
            tags: 'syarat-basis',
          },
        },
      ],
    });

    expect(res.ok).toBe(true);
    expect(res.payload.units).toHaveLength(1);
    expect(res.payload.activities).toHaveLength(1);
    expect(res.payload.questions).toHaveLength(3);
    expect(res.payload.questions[1]?.answer_spec?.fields).toHaveLength(2);
    expect(res.payload.questions[2]?.rubric_json?.levels).toHaveLength(3);

    // Check log normalization
    const q0Stem = res.payload.questions[0]?.stem_json.blocks[0];
    expect(q0Stem?.type).toBe('paragraph');
    if (q0Stem?.type === 'paragraph') {
      expect(
        q0Stem.children.some((n) => n.type === 'math' && n.latex.includes('{}^{2}\\log')),
      ).toBe(true);
    }
  });

  it('rejects mismatched MCQ key, missing explanation, invalid KaTeX, and raw HTML with layperson messages', () => {
    const res = parseSpreadsheetTables({
      questionsRows: [
        {
          rowNumber: 2,
          data: {
            unit_code: 'X-02',
            level: 'FND',
            type: 'mcq',
            stem: 'Soal salah <script>alert(1)</script>',
            opt_a: '1',
            opt_b: '2',
            correct: 'D', // opt_d is empty!
            explanation: '',
          },
        },
        {
          rowNumber: 3,
          data: {
            unit_code: 'X-02',
            level: 'APP',
            type: 'short_answer',
            stem: 'Rumus rusak $\\frac{1}{$',
            fields: 'x=2',
            explanation: 'Pembahasan ada.',
          },
        },
      ],
    });

    expect(res.ok).toBe(false);
    expect(res.issues.some((i) => i.message.includes('HTML') || i.message.includes('skrip'))).toBe(
      true,
    );
    expect(res.issues.some((i) => i.message.includes('kunci "D"'))).toBe(true);
    expect(res.issues.some((i) => i.message.includes('explanation'))).toBe(true);
    expect(res.issues.some((i) => i.message.includes('Rumus belum bisa ditampilkan'))).toBe(true);
    expect(res.blockReports.every((r) => r.status === 'error')).toBe(true);
  });

  it('round-trips serialized CSV back through parseCsv -> parseSpreadsheetTables', () => {
    const csv = serializeCsv(
      ['unit_code', 'level', 'type', 'stem', 'opt_a', 'opt_b', 'correct', 'explanation', 'tags'],
      [['X-01', 'FND', 'mcq', 'Nilai $2^2$?', '2', '4', 'B', 'Karena $2\\times 2=4$.', 'eksponen']],
    );
    const objects = csvRowsToObjects(parseCsv(csv));
    const parsed = parseSpreadsheetTables({ questionsRows: objects });
    expect(parsed.ok).toBe(true);
    expect(parsed.payload.questions).toHaveLength(1);
    expect(parsed.payload.questions[0]?.options.map((o) => o.is_correct)).toEqual([false, true]);
  });

  it('supports Indonesian Excel headers and Level 1-4 aliases (BE-7)', () => {
    const res = parseSpreadsheetTables({
      unitsRows: [
        {
          rowNumber: 2,
          data: {
            'Kode Bab': 'XI-01',
            Kelas: 'XI',
            'Judul Bab': 'Matriks',
            Ringkasan: 'Operasi dasar matriks',
            'Tujuan Pembelajaran': 'Menentukan ordo matriks;Mengalikan dua matriks',
            'Estimasi Menit': '40',
            'Terbuka Publik': 'ya',
          },
        },
      ],
      activitiesRows: [
        {
          rowNumber: 2,
          data: {
            'Kode Bab': 'XI-01',
            Jenis: 'Materi',
            'Judul Aktivitas': 'Pengenalan Matriks',
            Subbab: 'XI-01.01',
            'Estimasi Menit': '12',
            'Isi Materi': 'Matriks adalah susunan bilangan berbentuk persegi panjang.',
          },
        },
      ],
      questionsRows: [
        {
          rowNumber: 2,
          data: {
            'Kode Bab': 'XI-01',
            'Level (1-4)': '1',
            'Tipe Soal': 'pilihan_ganda',
            Pertanyaan: 'Jika $2+3=x$, nilai $x$ adalah ...',
            'Opsi A': '4',
            'Opsi B': '5',
            Kunci: 'B',
            Pembahasan: 'Karena $2+3=5$.',
            'Tag Topik': 'matriks-dasar',
          },
        },
        {
          rowNumber: 3,
          data: {
            'Kode Bab': 'XI-01',
            'Level (1-4)': 'Penerapan',
            'Tipe Soal': 'isian_singkat',
            Pertanyaan: 'Tentukan $a$.',
            'Jawaban Isian': 'a=7',
            Pembahasan: 'Nilai $a = 7$.',
            'Tag Topik': 'matriks-dasar',
          },
        },
        {
          rowNumber: 4,
          data: {
            'Kode Bab': 'XI-01',
            'Level (1-4)': 'Level 4: Mahir',
            'Tipe Soal': 'uraian',
            Pertanyaan: 'Jelaskan syarat perkalian matriks.',
            'Rubrik 1': 'Belum tepat',
            'Rubrik 2': 'Memadai',
            'Rubrik 3': 'Baik',
            'Tag Topik': 'perkalian-matriks',
          },
        },
      ],
    });

    expect(res.ok).toBe(true);
    expect(res.payload.units[0]).toMatchObject({ code: 'XI-01', grade: 11, title: 'Matriks' });
    expect(res.payload.activities[0]).toMatchObject({ kind: 'MAT', unit_code: 'XI-01' });
    expect(res.payload.questions.map((q) => q.level)).toEqual(['FND', 'APP', 'MST']);
  });
});
