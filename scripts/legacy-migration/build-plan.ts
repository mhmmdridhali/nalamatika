import { decodeImportXSource, extractDroppedU1001SeedRefs } from './decode-importx.ts';
import { containsRawHtmlOrScript, validateLatexStrict } from './math-html.ts';
import { parseEkspoLogHtml } from './parse-ekspolog.ts';
import { transformImportXBundle } from './transform-importx.ts';
import type {
  ContentBlock,
  ContentDocument,
  InlineNode,
  MasteryLevel,
  MigratedActivity,
  MigratedQuestion,
  MigrationErrorItem,
  MigrationPlan,
  MigrationReviewFlag,
  MigrationSummaryReport,
  QuestionType,
} from './types.ts';

function verifyInlineNodes(
  nodes: InlineNode[],
  legacyRef: string,
  entity: 'activity' | 'question',
  label: string,
  errors: MigrationErrorItem[],
) {
  for (const node of nodes) {
    if (node.type === 'text') {
      if (containsRawHtmlOrScript(node.text)) {
        errors.push({
          legacyRef,
          entity,
          message: `${label}: terdeteksi sisa tag HTML/skrip.`,
        });
      }
    } else if (node.type === 'math') {
      const checked = validateLatexStrict(node.latex);
      if (!checked.ok) {
        errors.push({
          legacyRef,
          entity,
          message: `${label}: ${checked.error}`,
        });
      }
    }
  }
}

function verifyBlock(
  block: ContentBlock,
  legacyRef: string,
  entity: 'activity' | 'question',
  errors: MigrationErrorItem[],
) {
  switch (block.type) {
    case 'heading':
      if (!block.text.trim() || containsRawHtmlOrScript(block.text)) {
        errors.push({ legacyRef, entity, message: 'Heading kosong atau mengandung HTML.' });
      }
      break;
    case 'paragraph':
      verifyInlineNodes(block.children, legacyRef, entity, 'Paragraf', errors);
      break;
    case 'list':
      for (const item of block.items) {
        verifyInlineNodes(item, legacyRef, entity, 'Butir daftar', errors);
      }
      break;
    case 'math_block': {
      const checked = validateLatexStrict(block.latex);
      if (!checked.ok) {
        errors.push({ legacyRef, entity, message: `Math block: ${checked.error}` });
      }
      break;
    }
    case 'callout':
      for (const para of block.content) {
        verifyInlineNodes(para, legacyRef, entity, 'Callout', errors);
      }
      break;
    case 'example':
      if (block.problem) {
        verifyInlineNodes(block.problem, legacyRef, entity, 'Masalah contoh', errors);
      }
      for (const step of block.steps) {
        verifyInlineNodes(step.content, legacyRef, entity, 'Langkah contoh', errors);
      }
      if (block.common_mistake) {
        verifyInlineNodes(block.common_mistake.wrong, legacyRef, entity, 'Kesalahan umum', errors);
        verifyInlineNodes(block.common_mistake.fix, legacyRef, entity, 'Perbaikan contoh', errors);
      }
      break;
    case 'table':
      for (const h of block.headers) {
        verifyInlineNodes(h, legacyRef, entity, 'Header tabel', errors);
      }
      for (const row of block.rows) {
        if (row.length !== block.headers.length) {
          errors.push({
            legacyRef,
            entity,
            message: 'Jumlah sel baris tabel tidak sama dengan header.',
          });
        }
        for (const cell of row) {
          verifyInlineNodes(cell, legacyRef, entity, 'Sel tabel', errors);
        }
      }
      break;
    case 'widget':
    case 'divider':
      break;
  }
}

function verifyDocument(
  doc: ContentDocument,
  legacyRef: string,
  entity: 'activity' | 'question',
  errors: MigrationErrorItem[],
) {
  if (doc.blocks.length === 0) {
    errors.push({ legacyRef, entity, message: 'Dokumen konten kosong (0 blok).' });
    return;
  }
  for (const block of doc.blocks) {
    verifyBlock(block, legacyRef, entity, errors);
  }
}

export function buildMigrationPlan(sources: {
  importXSource: string;
  ekspoLogHtml: string;
  kodeJsSource?: string;
}): MigrationPlan {
  const bundle = decodeImportXSource(sources.importXSource);
  const importxRes = transformImportXBundle(bundle);
  const ekspologRes = parseEkspoLogHtml(sources.ekspoLogHtml);
  const droppedItems = extractDroppedU1001SeedRefs(sources.kodeJsSource);

  const activities: MigratedActivity[] = [...importxRes.activities, ...ekspologRes.activities];
  const questions: MigratedQuestion[] = [...importxRes.questions, ...ekspologRes.questions];
  const errors: MigrationErrorItem[] = [...importxRes.errors, ...ekspologRes.errors];

  // Validasi akhir seluruh dokumen, opsi, dan kunci jawaban
  const seenRefs = new Set<string>();
  for (const act of activities) {
    if (seenRefs.has(act.legacyRef)) {
      errors.push({
        legacyRef: act.legacyRef,
        entity: 'activity',
        message: `Duplikasi legacy_ref aktivitas: ${act.legacyRef}`,
      });
    }
    seenRefs.add(act.legacyRef);
    verifyDocument(act.contentJson, act.legacyRef, 'activity', errors);
  }

  for (const q of questions) {
    if (seenRefs.has(q.legacyRef)) {
      errors.push({
        legacyRef: q.legacyRef,
        entity: 'question',
        message: `Duplikasi legacy_ref soal: ${q.legacyRef}`,
      });
    }
    seenRefs.add(q.legacyRef);
    verifyDocument(q.stemJson, q.legacyRef, 'question', errors);
    verifyDocument(q.explanationJson, q.legacyRef, 'question', errors);

    if (q.type === 'mcq' || q.type === 'mcq_complex') {
      if (q.options.length < 2) {
        errors.push({ legacyRef: q.legacyRef, entity: 'question', message: 'Opsi kurang dari 2.' });
      }
      if (!q.options.some((o) => o.isCorrect)) {
        errors.push({
          legacyRef: q.legacyRef,
          entity: 'question',
          message: 'Tidak ada opsi benar.',
        });
      }
      for (const opt of q.options) {
        verifyInlineNodes(opt.contentJson.children, q.legacyRef, 'question', 'Opsi soal', errors);
      }
    } else if (q.type === 'short_answer') {
      if (!q.answerSpec || q.answerSpec.fields.length === 0) {
        errors.push({
          legacyRef: q.legacyRef,
          entity: 'question',
          message: 'Isian singkat tidak memiliki fields[].',
        });
      }
    }
  }

  const reviewFlags: MigrationReviewFlag[] = [
    ...activities
      .filter((a) => a.needsReview)
      .map((a) => ({
        legacyRef: a.legacyRef,
        entity: 'activity' as const,
        unitCode: a.unitCode,
        reasons: a.reviewReasons,
      })),
    ...questions
      .filter((q) => q.needsReview)
      .map((q) => ({
        legacyRef: q.legacyRef,
        entity: 'question' as const,
        unitCode: q.unitCode,
        reasons: q.reviewReasons,
      })),
  ];

  const importxByUnit: Record<string, { activities: number; questions: number }> = {};
  for (const a of importxRes.activities) {
    importxByUnit[a.unitCode] ??= { activities: 0, questions: 0 };
    importxByUnit[a.unitCode]!.activities++;
  }
  for (const q of importxRes.questions) {
    importxByUnit[q.unitCode] ??= { activities: 0, questions: 0 };
    importxByUnit[q.unitCode]!.questions++;
  }

  const byQuestionType: Record<QuestionType, number> = {
    mcq: 0,
    mcq_complex: 0,
    short_answer: 0,
    essay: 0,
  };
  const byLevel: Record<MasteryLevel, number> = {
    FND: 0,
    APP: 0,
    ADV: 0,
    MST: 0,
  };
  for (const q of importxRes.questions) {
    byQuestionType[q.type]++;
    byLevel[q.level]++;
  }

  const ekspologByUnit: Record<string, { activities: number; questions: number }> = {};
  const ekspologByLevel: Record<MasteryLevel, number> = { FND: 0, APP: 0, ADV: 0, MST: 0 };
  for (const a of ekspologRes.activities) {
    ekspologByUnit[a.unitCode] ??= { activities: 0, questions: 0 };
    ekspologByUnit[a.unitCode]!.activities++;
  }
  for (const q of ekspologRes.questions) {
    ekspologByUnit[q.unitCode] ??= { activities: 0, questions: 0 };
    ekspologByUnit[q.unitCode]!.questions++;
    ekspologByLevel[q.level]++;
  }

  const summary: MigrationSummaryReport = {
    generatedAt: new Date().toISOString(),
    importx: {
      lessonsTotal: importxRes.activities.length,
      questionsTotal: importxRes.questions.length,
      byTargetUnit: importxByUnit,
      byQuestionType,
      byLevel,
      ...importxRes.stats,
    },
    ekspolog: {
      activitiesTotal: ekspologRes.activities.length,
      questionsTotal: ekspologRes.questions.length,
      byTargetUnit: ekspologByUnit,
      byLevel: ekspologByLevel,
      widgetsEmbedded: ekspologRes.widgetsEmbedded,
    },
    droppedCount: droppedItems.length,
    needsReviewActivitiesCount: activities.filter((a) => a.needsReview).length,
    needsReviewQuestionsCount: questions.filter((q) => q.needsReview).length,
    validationErrorsCount: errors.length,
  };

  return {
    activities,
    questions,
    reviewFlags,
    droppedItems,
    errors,
    summary,
  };
}
