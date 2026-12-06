import { inlineNodesToPlainText, type InlineNode } from '@/lib/content/types';
import type { AnswerSpec, QuestionType, StudentResponse } from '@/lib/grading/types';
import { canonicalToLatex } from '@/lib/math/canonical';

export interface ReviewAnswerDisplay {
  yourAnswerText: string;
  correctAnswerText: string;
  yourAnswerNodes: InlineNode[];
  correctAnswerNodes: InlineNode[];
}

function joinInlineNodeGroups(groups: InlineNode[][], separator = ' · '): InlineNode[] {
  const nonEmpty = groups.filter((g) => g.length > 0);
  if (nonEmpty.length === 0) return [{ type: 'text', text: '—' }];

  const out: InlineNode[] = [];
  nonEmpty.forEach((group, idx) => {
    if (idx > 0) {
      out.push({ type: 'text', text: separator });
    }
    out.push(...group);
  });
  return out;
}

function isMathShortAnswerValue(
  raw: string,
  answerType: 'number' | 'expression' | 'text',
): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'kosong' || trimmed === '—') return false;
  if (answerType !== 'text') return true;
  if (/\s[a-zA-Z]{2,}\s/.test(trimmed)) return false;
  return /[0-9^/\\]|sqrt|log|pi/i.test(trimmed);
}

/**
 * Membangun representasi jawaban siswa & kunci dalam format teks ringkas sekaligus `InlineNode[]`
 * agar rumus matematika tetap ter-render rapi dengan KaTeX di halaman ringkasan kuis dan remedial.
 */
export function buildReviewAnswerDisplay(input: {
  questionType: QuestionType;
  optionNodesById: Map<string, InlineNode[]>;
  correctOptionIds: readonly string[];
  answerSpec: AnswerSpec | null;
  response: StudentResponse;
}): ReviewAnswerDisplay {
  const { questionType, optionNodesById, correctOptionIds, answerSpec, response } = input;

  if (questionType === 'mcq' && response.type === 'mcq') {
    const yourNodes = optionNodesById.get(response.selectedOptionId) ?? [
      { type: 'text' as const, text: '—' },
    ];
    const correctGroups = correctOptionIds.map(
      (id) => optionNodesById.get(id) ?? [{ type: 'text' as const, text: id }],
    );
    const correctNodes = joinInlineNodeGroups(correctGroups, ', ');
    return {
      yourAnswerText: inlineNodesToPlainText(yourNodes) || '—',
      correctAnswerText: correctGroups.map((g) => inlineNodesToPlainText(g)).join(', ') || '—',
      yourAnswerNodes: yourNodes,
      correctAnswerNodes: correctNodes,
    };
  }

  if (questionType === 'mcq_complex' && response.type === 'mcq_complex') {
    const yourGroups = response.selectedOptionIds.map(
      (id) => optionNodesById.get(id) ?? [{ type: 'text' as const, text: id }],
    );
    const correctGroups = correctOptionIds.map(
      (id) => optionNodesById.get(id) ?? [{ type: 'text' as const, text: id }],
    );
    const yourNodes =
      yourGroups.length > 0
        ? joinInlineNodeGroups(yourGroups, '; ')
        : [{ type: 'text' as const, text: 'Tidak ada' }];
    const correctNodes = joinInlineNodeGroups(correctGroups, '; ');
    return {
      yourAnswerText: yourGroups.map((g) => inlineNodesToPlainText(g)).join('; ') || 'Tidak ada',
      correctAnswerText: correctGroups.map((g) => inlineNodesToPlainText(g)).join('; ') || '—',
      yourAnswerNodes: yourNodes,
      correctAnswerNodes: correctNodes,
    };
  }

  if (questionType === 'short_answer' && response.type === 'short_answer' && answerSpec) {
    const yourGroups: InlineNode[][] = [];
    const correctGroups: InlineNode[][] = [];
    const yourTexts: string[] = [];
    const correctTexts: string[] = [];

    answerSpec.fields.forEach((field, idx) => {
      const rawYour = response.values[idx]?.trim() || 'kosong';
      const rawCorrect = field.accepted[0]?.trim() || '—';

      yourTexts.push(`${field.label}: ${rawYour}`);
      correctTexts.push(`${field.label}: ${rawCorrect}`);

      const yourValNode: InlineNode = isMathShortAnswerValue(rawYour, field.answer_type)
        ? { type: 'math', latex: canonicalToLatex(rawYour) }
        : { type: 'text', text: rawYour };
      const correctValNode: InlineNode = isMathShortAnswerValue(rawCorrect, field.answer_type)
        ? { type: 'math', latex: canonicalToLatex(rawCorrect) }
        : { type: 'text', text: rawCorrect };

      yourGroups.push([{ type: 'text', text: `${field.label}: ` }, yourValNode]);
      correctGroups.push([{ type: 'text', text: `${field.label}: ` }, correctValNode]);
    });

    return {
      yourAnswerText: yourTexts.join(' · ') || '—',
      correctAnswerText: correctTexts.join(' · ') || '—',
      yourAnswerNodes: joinInlineNodeGroups(yourGroups, ' · '),
      correctAnswerNodes: joinInlineNodeGroups(correctGroups, ' · '),
    };
  }

  return {
    yourAnswerText: '—',
    correctAnswerText: '—',
    yourAnswerNodes: [{ type: 'text', text: '—' }],
    correctAnswerNodes: [{ type: 'text', text: '—' }],
  };
}
