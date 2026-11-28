import zlib from 'node:zlib';
import type {
  MigrationDroppedItem,
  RawImportXBundle,
  RawImportXLessonRow,
  RawImportXQuestionRow,
  RawImportXUnitRow,
} from './types.ts';

/**
 * Mendekode payload Gzip + Base64 dari `legacy/ImportX.js` secara deterministik
 * tanpa mengeksekusi kode JavaScript arsip.
 */
export function decodeImportXSource(sourceText: string): RawImportXBundle {
  const arrMatch = sourceText.match(/const\s+b64Parts\s*=\s*\[([\s\S]*?)\];/);
  if (!arrMatch || !arrMatch[1]) {
    throw new Error('Blok const b64Parts = [...] tidak ditemukan di ImportX.js.');
  }

  const chunks: string[] = [];
  const stringRegex = /"([^"]*)"|'([^']*)'/g;
  let m: RegExpExecArray | null;
  while ((m = stringRegex.exec(arrMatch[1])) !== null) {
    chunks.push(m[1] ?? m[2] ?? '');
  }

  if (chunks.length === 0) {
    throw new Error('Array b64Parts di ImportX.js kosong.');
  }

  const base64Payload = chunks.join('');
  const compressedBuffer = Buffer.from(base64Payload, 'base64');
  const jsonText = zlib.gunzipSync(compressedBuffer).toString('utf8');
  const parsed = JSON.parse(jsonText) as Partial<RawImportXBundle>;

  if (
    !parsed ||
    !Array.isArray(parsed.units) ||
    !Array.isArray(parsed.lessons) ||
    !Array.isArray(parsed.questions)
  ) {
    throw new Error(
      'Struktur JSON hasil dekode ImportX.js tidak memiliki units/lessons/questions.',
    );
  }

  const units = parsed.units as RawImportXUnitRow[];
  const lessons = parsed.lessons as RawImportXLessonRow[];
  const questions = parsed.questions as RawImportXQuestionRow[];

  for (const row of units) {
    if (!Array.isArray(row) || row.length < 9) {
      throw new Error('Baris units di ImportX.js tidak memiliki 9 kolom sesuai skema.');
    }
  }
  for (const row of lessons) {
    if (!Array.isArray(row) || row.length < 8) {
      throw new Error('Baris lessons di ImportX.js tidak memiliki 8 kolom sesuai skema.');
    }
  }
  for (const row of questions) {
    if (!Array.isArray(row) || row.length < 11) {
      throw new Error('Baris questions di ImportX.js tidak memiliki 11 kolom sesuai skema.');
    }
  }

  return { units, lessons, questions };
}

/**
 * Mengidentifikasi item seed U10-01 di `legacy/Kode.js` yang wajib dibuang sesuai Spec.md 11.2
 * karena digantikan oleh konten EkspoLog.html pada unit X-01 dan X-02.
 */
export function extractDroppedU1001SeedRefs(kodeJsSource?: string): MigrationDroppedItem[] {
  const defaultDropped: MigrationDroppedItem[] = [
    {
      legacyRef: 'kodejs:lesson:L10-01',
      legacyUnit: 'U10-01',
      entity: 'activity',
      reason: 'Seed materi lama U10-01 diganti konten EkspoLog.html (Spec.md 11.2).',
    },
    {
      legacyRef: 'kodejs:lesson:L10-02',
      legacyUnit: 'U10-01',
      entity: 'activity',
      reason: 'Seed materi lama U10-01 diganti konten EkspoLog.html (Spec.md 11.2).',
    },
    {
      legacyRef: 'kodejs:question:Q-01',
      legacyUnit: 'U10-01',
      entity: 'question',
      reason: 'Seed soal lama U10-01 (Q-EKS-01) dibuang sesuai Spec.md 11.2.',
    },
    {
      legacyRef: 'kodejs:question:Q-02',
      legacyUnit: 'U10-01',
      entity: 'question',
      reason: 'Seed soal lama U10-01 (Q-EKS-02) dibuang sesuai Spec.md 11.2.',
    },
    {
      legacyRef: 'kodejs:question:Q-03',
      legacyUnit: 'U10-01',
      entity: 'question',
      reason: 'Seed soal lama U10-01 (Q-EKS-03) dibuang sesuai Spec.md 11.2.',
    },
  ];

  if (!kodeJsSource) {
    return defaultDropped;
  }

  const foundQuestions = [...kodeJsSource.matchAll(/["'](Q-0[1-3])["']\s*,\s*["']U10-01["']/g)].map(
    (m) => m[1]!,
  );
  if (foundQuestions.length === 0) {
    return defaultDropped;
  }

  const items: MigrationDroppedItem[] = [
    ...defaultDropped.filter((d) => d.entity === 'activity'),
    ...foundQuestions.map((qId) => ({
      legacyRef: `kodejs:question:${qId}`,
      legacyUnit: 'U10-01',
      entity: 'question' as const,
      reason: 'Seed soal lama U10-01 dibuang sesuai Spec.md 11.2.',
    })),
  ];

  return items;
}
