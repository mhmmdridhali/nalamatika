import zlib from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { isRegisteredWidgetKey } from '@/components/widgets/registry';
import { contentDocumentSchema } from '@/lib/content/schema';
import { gradeQuestion } from '@/lib/grading';
import { containsRawHtmlOrScript, validateLatex } from '@/lib/math/latex';
import { buildMigrationPlan } from '../build-plan.ts';
import { commitLegacyMigrationToDb } from '../commit-db.ts';
import { decodeImportXSource, extractDroppedU1001SeedRefs } from '../decode-importx.ts';
import {
  convertEkspoLogSyntaxToLatex,
  htmlToContentDocument,
  normalizeLatexFormula,
} from '../math-html.ts';
import { parseEkspoLogHtml } from '../parse-ekspolog.ts';
import { transformImportXBundle } from '../transform-importx.ts';
import type { RawImportXBundle } from '../types.ts';

function buildSyntheticImportXJs(bundle: RawImportXBundle): string {
  const gz = zlib.gzipSync(Buffer.from(JSON.stringify(bundle), 'utf8'));
  const b64 = gz.toString('base64');
  const parts: string[] = [];
  for (let i = 0; i < b64.length; i += 64) {
    parts.push(JSON.stringify(b64.slice(i, i + 64)));
  }
  return `function importSemuaMateriKelasX() {\n  const b64Parts = [\n    ${parts.join(',\n    ')}\n  ];\n  return b64Parts;\n}\n`;
}

const SYNTHETIC_BUNDLE: RawImportXBundle = {
  units: [
    ['U10-02', 'MAT10-U2', 'Barisan Sintetis', 10, 'E', 'regular', 2, '["TP1"]', true],
    ['U10-03', 'MAT10-U3', 'SPLTV dan PtLDV Sintetis', 10, 'E', 'regular', 3, '["TP2"]', true],
    ['U10-04', 'MAT10-U4', 'Trigonometri Sintetis', 10, 'E', 'regular', 4, '["TP3"]', true],
    ['U10-05', 'MAT10-U5', 'Linear Sintetis', 10, 'E', 'regular', 5, '["TP4"]', true],
  ],
  lessons: [
    [
      'L10-SYN-1',
      'U10-02',
      'Pengantar Barisan Sintetis',
      'Ringkasan barisan dengan $a_n = a + (n-1)b$.',
      '<h4>Rumus Inti</h4><p>Gunakan $2 x 3 = 6$ dan $^2 log 8 = 3$.</p><ul><li>Langkah <strong>satu</strong></li></ul><script>alert(1)</script>',
      15,
      1,
      true,
    ],
    [
      'L10-SYN-2',
      'U10-03',
      'Daerah PtLDV Sintetis',
      'Materi pertidaksamaan linear dua variabel.',
      '<p>Uji titik $(0, 0)$ pada $x + y \\le 4$.</p>',
      15,
      2,
      true,
    ],
    [
      'L10-LN02',
      'U10-05',
      'SPLDV Sintetis',
      'Sistem persamaan linear dua variabel.',
      '<p>Eliminasi dan substitusi.</p>',
      15,
      1,
      true,
    ],
    [
      'L10-SYN-4',
      'U10-04',
      'Sudut Istimewa Sintetis',
      'Nilai sinus dan kosinus.',
      '<p>Nilai sin 30° adalah $\\frac{1}{2}$ dan akar √3.</p>',
      15,
      1,
      true,
    ],
  ],
  questions: [
    // 1. Isian multi-nilai berurutan (Aturan 1) dengan bocoran contoh:
    [
      'Q-SYN-MULTI',
      'U10-05',
      'LIN-D-01',
      'application',
      'short_answer',
      'Tentukan nilai $x$ dan $y$ dari sistem $x+y=10$ dan $x-y=-6$.<br><small><i>(Ketik jawaban berurutan untuk: <b>x, y</b> dipisahkan tanda koma, contoh: 2, 8)</i></small>',
      '[]',
      '2, 8',
      'Jumlahkan kedua persamaan lalu substitusi.',
      1,
      true,
    ],
    // 2. PG kompleks tersamar (Aturan 2)
    [
      'Q-SYN-COMPLEX',
      'U10-02',
      'IND16-1',
      'advanced',
      'short_answer',
      "Perhatikan pernyataan barisan berikut.<br><div style='margin-top:8px;padding:8px;border-radius:8px;background:rgba(0,0,0,0.03)'><b>A.</b> Suku pertama 3<br><b>B.</b> Beda 4<br><b>C.</b> Suku ke-3 adalah 11<br><b>D.</b> Suku ke-4 adalah 99</div><small><i>(Pilihan Ganda Kompleks: pilih semua huruf yang benar)</i></small>",
      '[]',
      'ABC',
      'A, B, dan C benar; D keliru.',
      1,
      true,
    ],
    // 3. PG biasa (Aturan 3)
    [
      'Q-SYN-MCQ',
      'U10-04',
      'TRG-L1-01',
      'foundation',
      'multiple_choice',
      'Berapakah nilai cos 60°?',
      JSON.stringify([
        { id: 'A', label: 'A', text: '$\\frac{1}{2}$' },
        { id: 'B', label: 'B', text: '$\\frac{1}{2}\\sqrt{2}$' },
        { id: 'C', label: 'C', text: '$\\frac{1}{2}\\sqrt{3}$' },
        { id: 'D', label: 'D', text: '$1$' },
      ]),
      'A',
      'Nilai kosinus 60° sama dengan $\\frac{1}{2}$.',
      1,
      true,
    ],
    // 4. PtLDV konten tambahan & LIN-S -> X-04
    [
      'Q-SYN-PTLDV',
      'U10-03',
      'IND19-1',
      'application',
      'short_answer',
      'Titik uji pertidaksamaan $2x + y \\le 6$ adalah ...<br><small><i>(Isi nilai x — ketik angkanya saja)</i></small>',
      '[]',
      '0',
      'Titik uji standar adalah $(0,0)$.',
      1,
      true,
    ],
    [
      'Q-SYN-PLSV',
      'U10-05',
      'LIN-S-01',
      'foundation',
      'short_answer',
      'Jika $3x = 12$, tentukan nilai $x$.<br><small><i>(Isi nilai x — ketik angkanya saja)</i></small>',
      '[]',
      '4',
      'Bagi kedua ruas dengan $3$.',
      1,
      true,
    ],
  ],
};

const SYNTHETIC_EKSPOLOG_HTML = `<!DOCTYPE html><html><body>
<div id="m1"><h3>Konsep Eksponen</h3><p>Perkalian berulang $2^{3} = 8$.</p>
<table><tr><th>Sifat</th><th>Rumus</th></tr><tr><td>Perkalian</td><td>a<sup>m</sup> · a<sup>n</sup> = a<sup>m+n</sup></td></tr></table>
<svg viewBox="0 0 100 50"><circle cx="10" cy="10" r="5"/></svg></div>
<div id="m2"><h3>Bentuk Akar</h3><p>Nilai dari √(16) dan {a+1|2} serta a<sup>{1|2}</sup>.</p></div>
<div id="m3"><h3>Pertumbuhan Eksponen</h3><p>Model $y = a \\cdot b^{x}$.</p></div>
<div id="m4"><h3>Logaritma</h3><p>Jika 2<sup>3</sup> = 8 maka <span class="lg"><sup>2</sup>log 8</span> = 3.</p></div>
<div id="m6">
  <div class="card"><h3>Contoh 1 · Eksponen</h3><p>Hitung 2<sup>3</sup> × 2<sup>2</sup>.</p><details><summary>Langkah</summary><p>Tambahkan pangkat: 2<sup>5</sup> = 32.</p></details></div>
  <div class="card"><h3>Contoh 6 · Logaritma</h3><p>Hitung <span class="lg"><sup>2</sup>log 8</span>.</p><details><summary>Langkah</summary><p>Karena 2<sup>3</sup> = 8, hasilnya 3.</p></details></div>
</div>
<script>
const L1=[Q('Nilai 2<sup>3</sup> adalah ...','4;6;8;16',2,'2×2×2 = 8.')];
const L2=[Q('Nilai √(25) adalah ...','3;4;5;6',2,'5×5 = 25.')];
const L3=[Q('Jika basis > 1 maka fungsi ...','Konstan;Naik;Turun;Nol',1,'Basis lebih dari 1 monoton naik.')];
const L4=[Q('Nilai <span class="lg"><sup>3</sup>log 9</span> adalah ...','1;2;3;4',1,'3<sup>2</sup> = 9.')];
const L5=[Q('Jika 2<sup>x</sup> = 16, maka x = ...','2;3;4;5',2,'2<sup>4</sup> = 16.')];
const SM=[Q('Sederhanakan {8|2} + <span class="lg"><sup>2</sup>log 4</span>.','4;5;6;7',2,'4 + 2 = 6.')];
function buildK(){build('kq',[{q:'Syarat numerus logaritma adalah ...',o:['b > 0','b = 0','b < 0','b = 1'],a:0,e:'Numerus harus positif.'}]);}
</script>
</body></html>`;

describe('legacy migration pipeline (M8)', () => {
  it('decodes gzip+base64 ImportX blob deterministically without executing JS', () => {
    const js = buildSyntheticImportXJs(SYNTHETIC_BUNDLE);
    const decoded = decodeImportXSource(js);
    expect(decoded.units).toHaveLength(4);
    expect(decoded.lessons).toHaveLength(4);
    expect(decoded.questions).toHaveLength(5);
    expect(decoded.lessons[0]![0]).toBe('L10-SYN-1');
  });

  it('cleans HTML, removes inline styles/scripts, and normalizes math notation into valid schema v1', () => {
    const res = htmlToContentDocument(
      '<h4>Judul</h4><p style="color:red">Uji ^2 log 8 dan a x a.</p><script>bad()</script>',
    );
    expect(res.latexErrors).toEqual([]);
    expect(res.strippedHtml).toBe(true);
    const docCheck = contentDocumentSchema.safeParse(res.document);
    expect(docCheck.success).toBe(true);
    expect(JSON.stringify(res.document)).not.toContain('<script');
    expect(JSON.stringify(res.document)).not.toContain('style=');

    const norm1 = normalizeLatexFormula('^2 log 8');
    expect(norm1.latex).toBe('{}^{2}\\log 8');
    expect(validateLatex(norm1.latex).ok).toBe(true);

    const norm2 = normalizeLatexFormula('a x a');
    expect(norm2.latex).toBe('a \\times a');
    expect(validateLatex(norm2.latex).ok).toBe(true);

    const ekspo = convertEkspoLogSyntaxToLatex(
      'Bentuk {a+1|2}, √(x+1), a<sup>{1|2}</sup>, dan <span class="lg"><sup>3</sup>log 9</span>.',
    );
    expect(ekspo.text).toContain('\\frac{a+1}{2}');
    expect(ekspo.text).toContain('\\sqrt{x+1}');
    expect(ekspo.text).toContain('a^{\\frac{1}{2}}');
    expect(ekspo.text).toContain('{}^{3}\\log 9');
  });

  it('applies Spec 11.2 & 11.3 rules and passes grading engine checks for multi-box and complex MCQ', () => {
    const transformed = transformImportXBundle(SYNTHETIC_BUNDLE);
    expect(transformed.errors).toEqual([]);
    expect(transformed.stats.multiValueConverted).toBe(1);
    expect(transformed.stats.answerLeakRemoved).toBe(1);
    expect(transformed.stats.mcqComplexConverted).toBe(1);

    // Cek pemetaan unit & tags
    const lessonX05 = transformed.activities.find((a) => a.legacyRef === 'importx:lesson:L10-LN02');
    expect(lessonX05?.unitCode).toBe('X-05');
    const ptldvQ = transformed.questions.find(
      (q) => q.legacyRef === 'importx:question:Q-SYN-PTLDV',
    );
    expect(ptldvQ?.unitCode).toBe('X-05');
    expect(ptldvQ?.tags).toContain('ptldv');
    expect(ptldvQ?.tags).toContain('konten-tambahan');

    const plsvQ = transformed.questions.find((q) => q.legacyRef === 'importx:question:Q-SYN-PLSV');
    expect(plsvQ?.unitCode).toBe('X-04');

    const trigQ = transformed.questions.find((q) => q.legacyRef === 'importx:question:Q-SYN-MCQ');
    expect(trigQ?.unitCode).toBe('X-08');
    expect(trigQ?.level).toBe('FND');
    expect(trigQ?.shuffleOptions).toBe(true);

    // Aturan 1: Multi-kotak berurutan tanpa bocoran contoh:
    const multiQ = transformed.questions.find(
      (q) => q.legacyRef === 'importx:question:Q-SYN-MULTI',
    )!;
    expect(multiQ.type).toBe('short_answer');
    expect(JSON.stringify(multiQ.stemJson)).not.toContain('contoh:');
    expect(multiQ.answerSpec?.fields).toHaveLength(2);
    expect(multiQ.answerSpec?.fields[0]?.label).toBe('x');
    expect(multiQ.answerSpec?.fields[1]?.label).toBe('y');

    const gradedRight = gradeQuestion({
      type: 'short_answer',
      maxPoints: 1,
      partialCredit: false,
      answerSpec: multiQ.answerSpec,
      response: { type: 'short_answer', values: ['2', '8'] },
    });
    expect(gradedRight.isCorrect).toBe(true);

    const gradedSwapped = gradeQuestion({
      type: 'short_answer',
      maxPoints: 1,
      partialCredit: false,
      answerSpec: multiQ.answerSpec,
      response: { type: 'short_answer', values: ['8', '2'] },
    });
    expect(gradedSwapped.isCorrect).toBe(false);

    // Aturan 2: PG kompleks tersamar tidak peka urutan & bebas inline style
    const complexQ = transformed.questions.find(
      (q) => q.legacyRef === 'importx:question:Q-SYN-COMPLEX',
    )!;
    expect(complexQ.type).toBe('mcq_complex');
    expect(complexQ.shuffleOptions).toBe(true);
    expect(complexQ.options).toHaveLength(4);
    expect(JSON.stringify(complexQ.stemJson)).not.toContain('rgba(');
    expect(containsRawHtmlOrScript(JSON.stringify(complexQ.stemJson))).toBe(false);

    const optIds = [
      '00000000-0000-4000-8000-000000000001',
      '00000000-0000-4000-8000-000000000002',
      '00000000-0000-4000-8000-000000000003',
      '00000000-0000-4000-8000-000000000004',
    ];
    const correctIds = complexQ.options
      .map((o, i) => (o.isCorrect ? optIds[i]! : null))
      .filter((x): x is string => Boolean(x));

    const gradedComplex = gradeQuestion({
      type: 'mcq_complex',
      maxPoints: 1,
      partialCredit: false,
      correctOptionIds: correctIds,
      response: {
        type: 'mcq_complex',
        selectedOptionIds: [...correctIds].reverse(),
      },
    });
    expect(gradedComplex.isCorrect).toBe(true);
  });

  it('parses EkspoLog HTML into X-01 & X-02 activities, valid registered widgets, and questions', () => {
    const parsed = parseEkspoLogHtml(SYNTHETIC_EKSPOLOG_HTML);
    expect(parsed.errors).toEqual([]);
    expect(parsed.questions).toHaveLength(7);

    for (const widgetKey of parsed.widgetsEmbedded) {
      expect(isRegisteredWidgetKey(widgetKey)).toBe(true);
    }

    for (const act of parsed.activities) {
      expect(['X-01', 'X-02']).toContain(act.unitCode);
      expect(contentDocumentSchema.safeParse(act.contentJson).success).toBe(true);
    }
    for (const q of parsed.questions) {
      expect(['X-01', 'X-02']).toContain(q.unitCode);
      expect(contentDocumentSchema.safeParse(q.stemJson).success).toBe(true);
      expect(contentDocumentSchema.safeParse(q.explanationJson).success).toBe(true);
    }
  });

  it('builds full synthetic migration plan and commits idempotently across repeated runs', async () => {
    const plan = buildMigrationPlan({
      importXSource: buildSyntheticImportXJs(SYNTHETIC_BUNDLE),
      ekspoLogHtml: SYNTHETIC_EKSPOLOG_HTML,
    });
    expect(plan.errors).toEqual([]);
    expect(plan.droppedItems).toEqual(extractDroppedU1001SeedRefs());
    expect(plan.droppedItems).toHaveLength(5);

    // Mock minimal Supabase client untuk menguji idempotensi commitLegacyMigrationToDb
    const dbState = {
      units: [
        { id: 'u-x01', code: 'X-01' },
        { id: 'u-x02', code: 'X-02' },
        { id: 'u-x03', code: 'X-03' },
        { id: 'u-x04', code: 'X-04' },
        { id: 'u-x05', code: 'X-05' },
        { id: 'u-x08', code: 'X-08' },
      ],
      activities: [
        ...['X-01', 'X-02', 'X-03', 'X-04', 'X-05', 'X-08'].flatMap((code) =>
          (['FND', 'APP', 'ADV', 'MST'] as const).map((level) => ({
            id: `quiz-${code}-${level}`,
            unit_id: `u-${code.toLowerCase().replace('-', '')}`,
            kind: 'QUIZ',
            level: level as 'FND' | 'APP' | 'ADV' | 'MST' | null,
            sort_order: 1,
            legacy_ref: null as string | null,
          })),
        ),
      ],
      questions: [] as Array<{
        id: string;
        activity_id: string;
        sort_order: number;
        legacy_ref: string | null;
      }>,
      options: [] as Array<{ id: string }>,
      keys: [] as Array<{ question_id: string }>,
      jobs: [] as Array<{ id: string }>,
      audits: [] as Array<{ action: string }>,
    };

    const createMockClient = () => ({
      from: (table: string) => {
        const ctx: { filters: Array<(row: Record<string, unknown>) => boolean> } = {
          filters: [],
        };
        const builder = {
          select: () => builder,
          eq: (col: string, val: unknown) => {
            ctx.filters.push((row) => row[col] === val);
            return builder;
          },
          neq: (col: string, val: unknown) => {
            ctx.filters.push((row) => row[col] !== val);
            return builder;
          },
          not: (col: string, _op: string, val: unknown) => {
            if (val === null)
              ctx.filters.push((row) => row[col] !== null && row[col] !== undefined);
            return builder;
          },
          order: () => builder,
          then: (resolve: (res: { data: unknown[]; error: null }) => void) => {
            const rows = (
              table === 'units'
                ? dbState.units
                : table === 'activities'
                  ? dbState.activities
                  : table === 'questions'
                    ? dbState.questions
                    : []
            ) as Array<Record<string, unknown>>;
            const filtered = rows.filter((r) => ctx.filters.every((f) => f(r)));
            resolve({ data: filtered, error: null });
          },
          insert: (payload: Record<string, unknown> | Array<Record<string, unknown>>) => {
            if (table === 'activities') {
              const row = payload as Record<string, unknown>;
              expect(row.status).toBe('draft');
              dbState.activities.push({
                id: `act-${dbState.activities.length + 1}`,
                unit_id: String(row.unit_id),
                kind: String(row.kind),
                level: null,
                sort_order: Number(row.sort_order),
                legacy_ref: String(row.legacy_ref),
              });
              return Promise.resolve({ error: null });
            }
            if (table === 'questions') {
              const row = payload as Record<string, unknown>;
              expect(row.status).toBe('draft');
              const id = `q-${dbState.questions.length + 1}`;
              dbState.questions.push({
                id,
                activity_id: String(row.activity_id),
                sort_order: Number(row.sort_order),
                legacy_ref: String(row.legacy_ref),
              });
              return {
                select: () => ({
                  single: () => Promise.resolve({ data: { id }, error: null }),
                }),
              };
            }
            if (table === 'question_options') {
              const rows = payload as Array<Record<string, unknown>>;
              const out = rows.map((r, i) => {
                const optId = `opt-${dbState.options.length + i + 1}`;
                dbState.options.push({ id: optId });
                return { id: optId, sort_order: r.sort_order };
              });
              return {
                select: () => ({
                  order: () => Promise.resolve({ data: out, error: null }),
                }),
              };
            }
            if (table === 'question_keys') {
              const row = payload as { question_id: string };
              dbState.keys.push({ question_id: row.question_id });
              return Promise.resolve({ error: null });
            }
            if (table === 'import_jobs') {
              const id = `job-${dbState.jobs.length + 1}`;
              dbState.jobs.push({ id });
              return {
                select: () => ({
                  single: () => Promise.resolve({ data: { id }, error: null }),
                }),
              };
            }
            if (table === 'audit_log') {
              const row = payload as { action: string };
              dbState.audits.push({ action: row.action });
              return Promise.resolve({ error: null });
            }
            return Promise.resolve({ error: null });
          },
        };
        return builder;
      },
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mockClient = createMockClient() as any;

    const firstRun = await commitLegacyMigrationToDb(mockClient, plan, 'actor-1');
    expect(firstRun.activitiesInserted).toBe(plan.activities.length);
    expect(firstRun.questionsInserted).toBe(plan.questions.length);
    expect(firstRun.activitiesSkippedExisting).toBe(0);
    expect(firstRun.questionsSkippedExisting).toBe(0);

    const secondRun = await commitLegacyMigrationToDb(mockClient, plan, 'actor-1');
    expect(secondRun.activitiesInserted).toBe(0);
    expect(secondRun.questionsInserted).toBe(0);
    expect(secondRun.activitiesSkippedExisting).toBe(plan.activities.length);
    expect(secondRun.questionsSkippedExisting).toBe(plan.questions.length);
  });
});
