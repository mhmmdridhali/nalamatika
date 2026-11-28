import { htmlToContentDocument, parseInlineHtmlWithMath } from './math-html.ts';
import {
  LEGACY_LEVEL_MAP,
  type ContentBlock,
  type ContentDocument,
  type MasteryLevel,
  type MigratedActivity,
  type MigratedOption,
  type MigratedQuestion,
  type MigratedShortAnswerField,
  type MigrationErrorItem,
  type QuestionType,
  type RawImportXBundle,
  type RawImportXLessonRow,
  type RawImportXQuestionRow,
  type TargetUnitCode,
} from './types.ts';

const MULTI_VALUE_SUFFIX_REGEX =
  /<br\s*\/?>\s*<small>\s*<i>\s*\(Ketik jawaban berurutan untuk:\s*<b>([^<]+)<\/b>\s*dipisahkan tanda koma,\s*contoh:\s*([^)]+)\)\s*<\/i>\s*<\/small>\s*$/i;

const SINGLE_SHORT_SUFFIX_REGEX =
  /<br\s*\/?>\s*<small>\s*<i>\s*\(Isi\s+([^—–-]+?)\s*[—–-]\s*ketik angkanya saja\)\s*<\/i>\s*<\/small>\s*$/i;

const COMPLEX_MCQ_DIV_REGEX =
  /<br\s*\/?>\s*<div\b[^>]*>\s*<b>\s*A\.\s*<\/b>([\s\S]*?)<br\s*\/?>\s*<b>\s*B\.\s*<\/b>([\s\S]*?)<br\s*\/?>\s*<b>\s*C\.\s*<\/b>([\s\S]*?)<br\s*\/?>\s*<b>\s*D\.\s*<\/b>([\s\S]*?)<\/div>\s*(?:<small>\s*<i>\s*\(Pilihan Ganda Kompleks:[^<]*\)\s*<\/i>\s*<\/small>)?\s*$/i;

function mapLessonTargetUnit(
  legacyUnitId: string,
  lessonId: string,
  title: string,
  summary: string,
): { unitCode: TargetUnitCode; isPtldv: boolean } {
  const lower = `${title} ${summary}`.toLowerCase();
  const isPtldv =
    legacyUnitId === 'U10-03' &&
    (lower.includes('ptldv') || lower.includes('pertidaksamaan linear dua variabel'));

  if (legacyUnitId === 'U10-02') return { unitCode: 'X-03', isPtldv: false };
  if (legacyUnitId === 'U10-03') return { unitCode: 'X-05', isPtldv };
  if (legacyUnitId === 'U10-04') return { unitCode: 'X-08', isPtldv: false };
  if (legacyUnitId === 'U10-05') {
    if (lessonId === 'L10-LN02' || lower.includes('spldv') || lower.includes('dua variabel')) {
      return { unitCode: 'X-05', isPtldv: false };
    }
    return { unitCode: 'X-04', isPtldv: false };
  }
  throw new Error(`Kode unit lesson ImportX tidak dikenali: ${legacyUnitId}`);
}

function mapQuestionTargetUnit(
  legacyUnitId: string,
  legacyCode: string,
  prompt: string,
  explanation: string,
): { unitCode: TargetUnitCode; isPtldv: boolean } {
  const upperCode = legacyCode.toUpperCase();
  const lower = `${prompt} ${explanation}`.toLowerCase();

  if (legacyUnitId === 'U10-02') return { unitCode: 'X-03', isPtldv: false };
  if (legacyUnitId === 'U10-03') {
    const isPtldv =
      lower.includes('ptldv') ||
      lower.includes('pertidaksamaan') ||
      lower.includes('daerah himpunan penyelesaian') ||
      lower.includes('uji titik') ||
      lower.includes('garis batas');
    return { unitCode: 'X-05', isPtldv };
  }
  if (legacyUnitId === 'U10-04') return { unitCode: 'X-08', isPtldv: false };
  if (legacyUnitId === 'U10-05') {
    if (
      upperCode.startsWith('LIN-D') ||
      upperCode.startsWith('LIN-T') ||
      upperCode.startsWith('LIN-U') ||
      lower.includes('spldv') ||
      lower.includes('spltv')
    ) {
      return { unitCode: 'X-05', isPtldv: false };
    }
    return { unitCode: 'X-04', isPtldv: false };
  }
  throw new Error(`Kode unit soal ImportX tidak dikenali: ${legacyUnitId}`);
}

function inferTagsForQuestion(
  unitCode: TargetUnitCode,
  legacyCode: string,
  prompt: string,
  explanation: string,
  isPtldv: boolean,
): string[] {
  const lower = `${legacyCode} ${prompt} ${explanation}`.toLowerCase();
  const tags: string[] = [];

  if (unitCode === 'X-03') {
    if (lower.includes('tak hingga') || lower.includes('s_\\infty')) {
      tags.push('deret-tak-hingga');
    }
    if (lower.includes('geometri') || lower.includes('rasio')) {
      tags.push('barisan-geometri');
    }
    if (lower.includes('aritmetika') || lower.includes('aritmatika') || lower.includes('beda')) {
      tags.push('barisan-aritmetika');
    }
    if (lower.includes('deret') || lower.includes('jumlah')) {
      tags.push('deret-bilangan');
    }
    if (tags.length === 0) tags.push('barisan-dan-deret');
  } else if (unitCode === 'X-04') {
    if (lower.includes('mutlak')) tags.push('nilai-mutlak');
    if (lower.includes('pertidaksamaan') || lower.includes('ptlsv')) {
      tags.push('pertidaksamaan-linear');
    }
    if (tags.length === 0 || lower.includes('plsv') || lower.includes('persamaan')) {
      tags.push('persamaan-linear');
    }
  } else if (unitCode === 'X-05') {
    if (isPtldv) {
      tags.push('ptldv', 'konten-tambahan');
    } else if (
      legacyCode.toUpperCase().startsWith('LIN-T') ||
      legacyCode.toUpperCase().startsWith('LIN-U') ||
      lower.includes('tiga variabel') ||
      lower.includes('spltv') ||
      lower.includes('z')
    ) {
      tags.push('spltv');
    } else {
      tags.push('spldv');
    }
  } else if (unitCode === 'X-08') {
    if (lower.includes('kuadran')) tags.push('kuadran-trigonometri');
    if (lower.includes('identitas') || lower.includes('pythagoras')) {
      tags.push('identitas-trigonometri');
    }
    if (
      lower.includes('sudut') ||
      lower.includes('30') ||
      lower.includes('45') ||
      lower.includes('60')
    ) {
      tags.push('sudut-istimewa');
    }
    if (tags.length === 0) tags.push('perbandingan-trigonometri');
  }

  return [...new Set(tags)].slice(0, 3);
}

function normalizeTitleKey(title: string): string {
  return title.toLowerCase().replace(/\s+/g, ' ').trim();
}

function cleanChoiceText(rawText: string): string {
  const trimmed = rawText.trim();
  if (/^true\s*\(benar\)$/i.test(trimmed)) return 'Benar';
  if (/^false\s*\(salah\)$/i.test(trimmed)) return 'Salah';
  return trimmed;
}

export interface TransformImportXResult {
  activities: MigratedActivity[];
  questions: MigratedQuestion[];
  errors: MigrationErrorItem[];
  stats: {
    multiValueConverted: number;
    answerLeakRemoved: number;
    singleShortAnswerCleaned: number;
    mcqComplexConverted: number;
    trueFalseMcqCount: number;
    originalMcqKeyDistribution: Record<string, number>;
    notationNormalizedItems: number;
    strippedHtmlItems: number;
    extraContentPtldvCount: number;
  };
}

export function transformImportXBundle(bundle: RawImportXBundle): TransformImportXResult {
  const activities: MigratedActivity[] = [];
  const questions: MigratedQuestion[] = [];
  const errors: MigrationErrorItem[] = [];

  // Deteksi judul lesson yang duplikat setelah normalisasi
  const lessonTitleCounts = new Map<string, number>();
  for (const row of bundle.lessons) {
    const key = normalizeTitleKey(String(row[2] ?? ''));
    lessonTitleCounts.set(key, (lessonTitleCounts.get(key) ?? 0) + 1);
  }

  const sortCountersByUnit = new Map<TargetUnitCode, number>();
  const nextSortForUnit = (unitCode: TargetUnitCode) => {
    const cur = (sortCountersByUnit.get(unitCode) ?? 0) + 1;
    sortCountersByUnit.set(unitCode, cur);
    return cur;
  };

  let notationNormalizedItems = 0;
  let strippedHtmlItems = 0;
  let extraContentPtldvCount = 0;

  // 1. Transformasi 27 materi (lessons)
  for (const row of bundle.lessons as RawImportXLessonRow[]) {
    const [id, legacyUnitId, rawTitle, rawSummary, rawBody, estMinutesRaw] = row;
    const legacyRef = `importx:lesson:${id}`;
    const title = String(rawTitle ?? '').trim();
    const summary = String(rawSummary ?? '').trim();
    const { unitCode, isPtldv } = mapLessonTargetUnit(legacyUnitId, id, title, summary);

    const parsedBody = htmlToContentDocument(String(rawBody ?? ''));
    const blocks: ContentBlock[] = [...parsedBody.document.blocks];

    if (summary) {
      const summaryInline = parseInlineHtmlWithMath(summary);
      if (summaryInline.latexErrors.length > 0) {
        for (const err of summaryInline.latexErrors) {
          errors.push({ legacyRef, entity: 'activity', message: err });
        }
      }
      if (summaryInline.notationChanged) parsedBody.notationChanged = true;
      blocks.unshift({
        type: 'callout',
        variant: 'important',
        title: 'Ringkasan materi',
        content: [summaryInline.nodes],
      });
    }

    if (isPtldv) {
      extraContentPtldvCount++;
      blocks.unshift({
        type: 'callout',
        variant: 'tip',
        title: 'Konten tambahan',
        content: [
          [
            {
              type: 'text',
              text: 'Materi PtLDV ini dipertahankan dari arsip lama sebagai konten tambahan dan dapat disunting atau dihapus oleh guru.',
            },
          ],
        ],
      });
    }

    if (parsedBody.latexErrors.length > 0) {
      for (const err of parsedBody.latexErrors) {
        errors.push({ legacyRef, entity: 'activity', message: err });
      }
    }

    if (parsedBody.notationChanged) notationNormalizedItems++;
    if (parsedBody.strippedHtml) strippedHtmlItems++;

    const reviewReasons: string[] = [];
    if (isPtldv) {
      reviewReasons.push('Konten tambahan PtLDV (periksa kesesuaian dengan unit X-05).');
    }
    if ((lessonTitleCounts.get(normalizeTitleKey(title)) ?? 0) > 1) {
      reviewReasons.push('Judul materi identik dengan materi lain (perlu peninjauan judul).');
    }
    if (title.toLowerCase().includes('aritmatika') && title.toLowerCase().includes('rasio')) {
      reviewReasons.push('Judul berpotensi typo konsep (menyebut aritmatika dan rasio sekaligus).');
    }
    if (parsedBody.notationChanged) {
      reviewReasons.push('Notasi matematika dinormalisasi otomatis (tinjau pratinjau KaTeX).');
    }

    const doc: ContentDocument = {
      version: 1,
      blocks,
    };

    activities.push({
      legacyRef,
      source: 'importx',
      unitCode,
      subunitCode: null,
      kind: 'MAT',
      title,
      sortOrder: nextSortForUnit(unitCode),
      estMinutes: Math.max(1, Number(estMinutesRaw) || 15),
      contentJson: doc,
      widgetKey: null,
      tags: isPtldv ? ['ptldv', 'konten-tambahan'] : [],
      needsReview: reviewReasons.length > 0,
      reviewReasons,
    });
  }

  // 2. Transformasi 221 soal (questions)
  let multiValueConverted = 0;
  let answerLeakRemoved = 0;
  let singleShortAnswerCleaned = 0;
  let mcqComplexConverted = 0;
  let trueFalseMcqCount = 0;
  const originalMcqKeyDistribution: Record<string, number> = { A: 0, B: 0, C: 0, D: 0, E: 0 };

  for (const row of bundle.questions as RawImportXQuestionRow[]) {
    const [
      id,
      legacyUnitId,
      legacyCode,
      difficulty,
      rawQType,
      rawPrompt,
      rawChoicesJson,
      rawCorrectAnswer,
      rawExplanation,
      pointsRaw,
    ] = row;

    const legacyRef = `importx:question:${id}`;
    const level: MasteryLevel = LEGACY_LEVEL_MAP[String(difficulty ?? '').toLowerCase()] ?? 'FND';
    const { unitCode, isPtldv } = mapQuestionTargetUnit(
      legacyUnitId,
      legacyCode,
      String(rawPrompt ?? ''),
      String(rawExplanation ?? ''),
    );

    if (isPtldv) {
      extraContentPtldvCount++;
    }

    const reviewReasons: string[] = [
      'Konten migrasi berstatus Konsep: kebenaran jawaban dan kunci perlu diperiksa guru.',
    ];
    if (isPtldv) {
      reviewReasons.push('Soal bertopik PtLDV (konten tambahan pada unit X-05).');
    }

    let promptWork = String(rawPrompt ?? '').trim();
    const correctAnswer = String(rawCorrectAnswer ?? '').trim();
    const choices = JSON.parse(String(rawChoicesJson || '[]')) as Array<{
      id?: string;
      label?: string;
      text?: string;
    }>;

    let type: QuestionType = 'mcq';
    let shuffleOptions = true;
    const partialCredit = false;
    const options: MigratedOption[] = [];
    let answerSpec: { fields: MigratedShortAnswerField[] } | null = null;
    let questionNotationChanged = false;
    let questionStrippedHtml = false;

    if (rawQType === 'multiple_choice' && choices.length > 0) {
      type = 'mcq';
      shuffleOptions = true;
      if (choices.length === 2) {
        trueFalseMcqCount++;
      }

      const upperCorrect = correctAnswer.toUpperCase();
      if (Object.prototype.hasOwnProperty.call(originalMcqKeyDistribution, upperCorrect)) {
        originalMcqKeyDistribution[upperCorrect] =
          (originalMcqKeyDistribution[upperCorrect] ?? 0) + 1;
      }

      for (const ch of choices) {
        const label = String(ch.id ?? ch.label ?? '')
          .trim()
          .toUpperCase();
        const cleanedOptText = cleanChoiceText(String(ch.text ?? ''));
        const optInline = parseInlineHtmlWithMath(cleanedOptText);
        for (const err of optInline.latexErrors) {
          errors.push({ legacyRef, entity: 'question', message: `Opsi ${label}: ${err}` });
        }
        if (optInline.notationChanged) questionNotationChanged = true;
        if (optInline.strippedHtml) questionStrippedHtml = true;

        options.push({
          contentJson: { children: optInline.nodes },
          isCorrect: label === upperCorrect,
        });
      }

      if (!options.some((o) => o.isCorrect)) {
        errors.push({
          legacyRef,
          entity: 'question',
          message: `Kunci pilihan ganda "${correctAnswer}" tidak cocok dengan opsi mana pun.`,
        });
      }
    } else if (rawQType === 'short_answer' && COMPLEX_MCQ_DIV_REGEX.test(promptWork)) {
      // Aturan 2: 25 soal PG kompleks tersamar
      const match = promptWork.match(COMPLEX_MCQ_DIV_REGEX)!;
      const optTexts = [match[1] ?? '', match[2] ?? '', match[3] ?? '', match[4] ?? ''];
      const correctLetters = new Set(
        correctAnswer
          .toUpperCase()
          .replace(/[^A-E]/g, '')
          .split('')
          .filter(Boolean),
      );

      if (correctLetters.size === 0) {
        errors.push({
          legacyRef,
          entity: 'question',
          message: `Kunci PG kompleks "${correctAnswer}" kosong atau tidak valid.`,
        });
      }

      type = 'mcq_complex';
      shuffleOptions = true;
      mcqComplexConverted++;
      questionStrippedHtml = true;
      promptWork = promptWork.slice(0, match.index).trim();

      const letters = ['A', 'B', 'C', 'D'] as const;
      for (let i = 0; i < 4; i++) {
        const optInline = parseInlineHtmlWithMath(optTexts[i]!.trim());
        for (const err of optInline.latexErrors) {
          errors.push({
            legacyRef,
            entity: 'question',
            message: `Opsi ${letters[i]}: ${err}`,
          });
        }
        if (optInline.notationChanged) questionNotationChanged = true;
        if (optInline.strippedHtml) questionStrippedHtml = true;

        options.push({
          contentJson: { children: optInline.nodes },
          isCorrect: correctLetters.has(letters[i]!),
        });
      }

      reviewReasons.push('Dikonversi dari isian tersamar menjadi pilihan ganda kompleks (A–D).');
    } else if (rawQType === 'short_answer' && MULTI_VALUE_SUFFIX_REGEX.test(promptWork)) {
      // Aturan 1: 28 soal isian multi-nilai berurutan + hapus bocoran `contoh: ...`
      const match = promptWork.match(MULTI_VALUE_SUFFIX_REGEX)!;
      const rawLabels = (match[1] ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const rawValues = correctAnswer
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      if (rawLabels.length !== rawValues.length || rawValues.length < 2) {
        errors.push({
          legacyRef,
          entity: 'question',
          message: `Jumlah label (${rawLabels.length}) tidak cocok dengan jumlah nilai kunci (${rawValues.length}).`,
        });
      }

      type = 'short_answer';
      shuffleOptions = false;
      multiValueConverted++;
      answerLeakRemoved++;
      questionStrippedHtml = true;
      promptWork = promptWork.slice(0, match.index).trim();

      const fields: MigratedShortAnswerField[] = rawValues.map((val, idx) => ({
        label: rawLabels[idx] ?? `Nilai ${idx + 1}`,
        answer_type: /^-?\d+(?:[.,]\d+)?$/.test(val) ? 'number' : 'text',
        accepted: [val],
        numeric_format: /^-?\d+$/.test(val) ? 'integer' : 'any',
        tolerance: 0,
      }));
      answerSpec = { fields };

      reviewReasons.push(
        'Dikonversi menjadi isian multi-kotak berurutan dan petunjuk contoh yang membocorkan jawaban telah dibuang.',
      );
    } else if (rawQType === 'short_answer') {
      // Isian tunggal (mis. 12 soal di U10-05)
      type = 'short_answer';
      shuffleOptions = false;
      let fieldLabel = 'Jawaban';

      const singleMatch = promptWork.match(SINGLE_SHORT_SUFFIX_REGEX);
      if (singleMatch) {
        fieldLabel = (singleMatch[1] ?? 'Jawaban').trim();
        promptWork = promptWork.slice(0, singleMatch.index).trim();
        singleShortAnswerCleaned++;
        questionStrippedHtml = true;
      }

      const isMultiFallback = correctAnswer.includes(',') && !/^-?\d+,\d+$/.test(correctAnswer);
      if (isMultiFallback) {
        const vals = correctAnswer
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        answerSpec = {
          fields: vals.map((val, idx) => ({
            label: `Nilai ${idx + 1}`,
            answer_type: /^-?\d+(?:[.,]\d+)?$/.test(val) ? 'number' : 'text',
            accepted: [val],
            numeric_format: /^-?\d+$/.test(val) ? 'integer' : 'any',
            tolerance: 0,
          })),
        };
        multiValueConverted++;
      } else {
        answerSpec = {
          fields: [
            {
              label: fieldLabel,
              answer_type: /^-?\d+(?:[.,]\d+)?$/.test(correctAnswer) ? 'number' : 'text',
              accepted: [correctAnswer],
              numeric_format: /^-?\d+$/.test(correctAnswer) ? 'integer' : 'any',
              tolerance: 0,
            },
          ],
        };
      }
    } else {
      errors.push({
        legacyRef,
        entity: 'question',
        message: `Tipe soal "${rawQType}" tidak didukung migrator.`,
      });
    }

    const stemParsed = htmlToContentDocument(promptWork);
    for (const err of stemParsed.latexErrors) {
      errors.push({ legacyRef, entity: 'question', message: `Stem: ${err}` });
    }
    if (stemParsed.notationChanged) questionNotationChanged = true;
    if (stemParsed.strippedHtml) questionStrippedHtml = true;

    const explParsed = htmlToContentDocument(String(rawExplanation ?? ''));
    for (const err of explParsed.latexErrors) {
      errors.push({ legacyRef, entity: 'question', message: `Pembahasan: ${err}` });
    }
    if (explParsed.notationChanged) questionNotationChanged = true;
    if (explParsed.strippedHtml) questionStrippedHtml = true;

    if (questionNotationChanged) {
      notationNormalizedItems++;
      reviewReasons.push('Notasi matematika dinormalisasi otomatis (perlu verifikasi tampilan).');
    }
    if (questionStrippedHtml) {
      strippedHtmlItems++;
    }

    const tags = inferTagsForQuestion(
      unitCode,
      legacyCode,
      promptWork,
      String(rawExplanation ?? ''),
      isPtldv,
    );

    questions.push({
      legacyRef,
      legacyCode,
      source: 'importx',
      unitCode,
      level,
      type,
      stemJson: stemParsed.document,
      maxPoints: Math.max(1, Number(pointsRaw) || 1),
      partialCredit,
      shuffleOptions,
      tags,
      options,
      answerSpec,
      explanationJson: explParsed.document,
      needsReview: true,
      reviewReasons,
    });
  }

  return {
    activities,
    questions,
    errors,
    stats: {
      multiValueConverted,
      answerLeakRemoved,
      singleShortAnswerCleaned,
      mcqComplexConverted,
      trueFalseMcqCount,
      originalMcqKeyDistribution,
      notationNormalizedItems,
      strippedHtmlItems,
      extraContentPtldvCount,
    },
  };
}
