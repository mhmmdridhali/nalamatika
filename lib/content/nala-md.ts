import {
  CONTENT_SCHEMA_VERSION,
  type CalloutVariant,
  type ContentBlock,
  type ContentDocument,
  type InlineNode,
} from '@/lib/content/schema';
import { containsRawHtmlOrScript, validateLatex } from '@/lib/math/latex';

export type NalaMdActivityKind = 'MAT' | 'EX' | 'REF';
export type NalaMdLevel = 'FND' | 'APP' | 'ADV' | 'MST';
export type NalaMdQuestionType = 'mcq' | 'mcq_complex' | 'short_answer' | 'essay';
export type NalaMdFieldAnswerType = 'number' | 'text' | 'expression';

export interface NalaMdIssue {
  blockIndex: number;
  line: number;
  severity: 'error' | 'warning';
  message: string;
  hint?: string;
}

export interface NalaMdUnitMeta {
  code: string;
  grade?: 10 | 11 | 12;
  title?: string;
  summary?: string;
  estMinutes?: number;
  learningObjectives: string[];
  line: number;
}

export interface NalaMdActivityItem {
  blockIndex: number;
  line: number;
  unitCode: string;
  kind: NalaMdActivityKind;
  title: string;
  subunitCode?: string;
  estMinutes: number;
  content: ContentDocument;
}

export interface NalaMdQuestionOption {
  content: InlineNode[];
  isCorrect: boolean;
}

export interface NalaMdShortAnswerField {
  label: string;
  answerType: NalaMdFieldAnswerType;
  accepted: string[];
}

export interface NalaMdRubricItem {
  score: 1 | 2 | 3;
  criteria: string;
}

export interface NalaMdQuestionItem {
  blockIndex: number;
  line: number;
  unitCode: string;
  level: NalaMdLevel;
  type: NalaMdQuestionType;
  tags: string[];
  partialCredit: boolean;
  shuffleOptions: boolean;
  maxPoints: number;
  stem: ContentDocument;
  options: NalaMdQuestionOption[];
  fields: NalaMdShortAnswerField[];
  explanation: ContentDocument | null;
  hint: ContentDocument | null;
  rubric: NalaMdRubricItem[];
}

export interface NalaMdParseResult {
  ok: boolean;
  units: NalaMdUnitMeta[];
  activities: NalaMdActivityItem[];
  questions: NalaMdQuestionItem[];
  issues: NalaMdIssue[];
}

const QUESTION_TYPE_MAP: Record<string, NalaMdQuestionType> = {
  pilihan_ganda: 'mcq',
  mcq: 'mcq',
  pilihan_ganda_kompleks: 'mcq_complex',
  mcq_complex: 'mcq_complex',
  isian: 'short_answer',
  short_answer: 'short_answer',
  uraian: 'essay',
  essay: 'essay',
};

const FIELD_TYPE_MAP: Record<string, NalaMdFieldAnswerType> = {
  angka: 'number',
  number: 'number',
  teks: 'text',
  text: 'text',
  ekspresi: 'expression',
  expression: 'expression',
};

const VALID_LEVELS = new Set<NalaMdLevel>(['FND', 'APP', 'ADV', 'MST']);

interface ParseCtx {
  blockIndex: number;
  issues: NalaMdIssue[];
}

function addIssue(
  ctx: ParseCtx,
  line: number,
  severity: 'error' | 'warning',
  message: string,
  hint?: string,
) {
  ctx.issues.push({ blockIndex: ctx.blockIndex, line, severity, message, hint });
}

function parseFormattedText(segment: string, line: number, ctx: ParseCtx): InlineNode[] {
  if (!segment) return [];
  if (containsRawHtmlOrScript(segment)) {
    addIssue(
      ctx,
      line,
      'error',
      'Ditemukan tag HTML atau skrip yang tidak diizinkan.',
      'Hapus tag HTML mentah dan gunakan format teks biasa atau rumus $...$.',
    );
    return [{ type: 'text', text: segment }];
  }

  const nodes: InlineNode[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(segment)) !== null) {
    if (match.index > lastIndex) {
      nodes.push({ type: 'text', text: segment.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push({ type: 'text', text: token.slice(2, -2), bold: true });
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push({ type: 'text', text: token.slice(1, -1), italic: true });
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < segment.length) {
    nodes.push({ type: 'text', text: segment.slice(lastIndex) });
  }

  return nodes;
}

/**
 * Mengurai baris teks menjadi node inline (teks tebal/miring dan rumus $...$).
 */
export function parseInlineNalaMd(text: string, line: number, ctx: ParseCtx): InlineNode[] {
  const nodes: InlineNode[] = [];
  let cursor = 0;

  while (cursor < text.length) {
    const dollarIdx = text.indexOf('$', cursor);
    if (dollarIdx === -1) {
      nodes.push(...parseFormattedText(text.slice(cursor), line, ctx));
      break;
    }

    if (dollarIdx > 0 && text[dollarIdx - 1] === '\\') {
      const before = text.slice(cursor, dollarIdx - 1) + '$';
      nodes.push(...parseFormattedText(before, line, ctx));
      cursor = dollarIdx + 1;
      continue;
    }

    if (text[dollarIdx + 1] === '$') {
      const closeDouble = text.indexOf('$$', dollarIdx + 2);
      if (closeDouble === -1) {
        addIssue(
          ctx,
          line,
          'error',
          'Tanda $$ pembuka rumus tidak memiliki penutup $$ yang cocok.',
          'Pastikan setiap rumus ditutup dengan $ atau $$.',
        );
        nodes.push({ type: 'text', text: text.slice(cursor) });
        break;
      }
      if (dollarIdx > cursor) {
        nodes.push(...parseFormattedText(text.slice(cursor, dollarIdx), line, ctx));
      }
      const rawFormula = text.slice(dollarIdx + 2, closeDouble);
      const checked = validateLatex(rawFormula);
      if (!checked.ok) {
        addIssue(ctx, line, 'error', checked.error, `Periksa rumus: $$${rawFormula}$$`);
      } else {
        nodes.push({ type: 'math', latex: checked.normalized });
      }
      cursor = closeDouble + 2;
      continue;
    }

    let closeIdx = dollarIdx + 1;
    while (closeIdx < text.length) {
      if (text[closeIdx] === '$' && text[closeIdx - 1] !== '\\') {
        break;
      }
      closeIdx++;
    }

    if (closeIdx >= text.length) {
      addIssue(
        ctx,
        line,
        'error',
        'Tanda $ pembuka rumus tidak memiliki pasangan penutup.',
        'Periksa kembali pasangan tanda $ pada kalimat ini.',
      );
      nodes.push(...parseFormattedText(text.slice(cursor), line, ctx));
      break;
    }

    if (dollarIdx > cursor) {
      nodes.push(...parseFormattedText(text.slice(cursor, dollarIdx), line, ctx));
    }

    const rawFormula = text.slice(dollarIdx + 1, closeIdx);
    const checked = validateLatex(rawFormula);
    if (!checked.ok) {
      addIssue(ctx, line, 'error', checked.error, `Periksa rumus: $${rawFormula}$`);
    } else {
      nodes.push({ type: 'math', latex: checked.normalized });
    }
    cursor = closeIdx + 1;
  }

  return nodes.length > 0 ? nodes : [{ type: 'text', text: '' }];
}

function splitTableCells(rowLine: string): string[] {
  return rowLine
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function isTableDividerLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.startsWith('|')) return false;
  const cells = splitTableCells(trimmed);
  return cells.length > 0 && cells.every((cell) => /^:?-{2,}:?$/.test(cell));
}

function parseBodyToContentDocument(
  lines: Array<{ text: string; lineNo: number }>,
  ctx: ParseCtx,
): ContentDocument {
  const blocks: ContentBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const { text, lineNo } = lines[i]!;
    const trimmed = text.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    if (containsRawHtmlOrScript(trimmed)) {
      addIssue(
        ctx,
        lineNo,
        'error',
        'Ditemukan tag HTML atau skrip yang tidak diizinkan.',
        'Gunakan sintaks Nala-MD tanpa HTML mentah.',
      );
      i++;
      continue;
    }

    // Divider
    if (/^-{3,}$/.test(trimmed)) {
      blocks.push({ type: 'divider' });
      i++;
      continue;
    }

    // Heading ###
    if (trimmed.startsWith('### ')) {
      const headingText = trimmed.slice(4).trim();
      if (headingText) {
        blocks.push({ type: 'heading', level: 3, text: headingText });
      }
      i++;
      continue;
    }

    // Math block $$...$$ (single line or multi-line)
    if (trimmed.startsWith('$$')) {
      if (trimmed.length > 4 && trimmed.endsWith('$$')) {
        const inner = trimmed.slice(2, -2).trim();
        const checked = validateLatex(inner);
        if (!checked.ok) {
          addIssue(ctx, lineNo, 'error', checked.error);
        } else {
          blocks.push({ type: 'math_block', latex: checked.normalized });
        }
        i++;
        continue;
      }

      const startLine = lineNo;
      const formulaLines: string[] = [];
      const firstRest = trimmed.slice(2).trim();
      if (firstRest) formulaLines.push(firstRest);
      i++;
      let closed = false;
      while (i < lines.length) {
        const cur = lines[i]!.text.trim();
        if (cur.endsWith('$$')) {
          const beforeClose = cur.slice(0, -2).trim();
          if (beforeClose) formulaLines.push(beforeClose);
          closed = true;
          i++;
          break;
        }
        formulaLines.push(cur);
        i++;
      }

      if (!closed) {
        addIssue(
          ctx,
          startLine,
          'error',
          'Blok rumus $$ belum ditutup dengan $$.',
          'Tambahkan baris $$ setelah baris terakhir rumus.',
        );
      } else {
        const checked = validateLatex(formulaLines.join('\n'));
        if (!checked.ok) {
          addIssue(ctx, startLine, 'error', checked.error);
        } else {
          blocks.push({ type: 'math_block', latex: checked.normalized });
        }
      }
      continue;
    }

    // Callout :::tip | :::penting | :::peringatan
    const calloutMatch = trimmed.match(/^:::(tip|penting|peringatan)(?:\s+(.*))?$/i);
    if (calloutMatch) {
      const startLine = lineNo;
      const variantRaw = calloutMatch[1]!.toLowerCase();
      const variant: CalloutVariant =
        variantRaw === 'penting' ? 'important' : variantRaw === 'peringatan' ? 'warning' : 'tip';
      const title = calloutMatch[2]?.trim() || undefined;
      i++;
      const innerLines: Array<{ text: string; lineNo: number }> = [];
      let closed = false;
      while (i < lines.length) {
        if (lines[i]!.text.trim() === ':::') {
          closed = true;
          i++;
          break;
        }
        innerLines.push(lines[i]!);
        i++;
      }

      if (!closed) {
        addIssue(ctx, startLine, 'error', `Blok :::${variantRaw} belum ditutup dengan :::.`);
      }

      const contentParas = innerLines
        .filter((l) => l.text.trim().length > 0)
        .map((l) => parseInlineNalaMd(l.text.trim(), l.lineNo, ctx));

      if (contentParas.length === 0) {
        addIssue(ctx, startLine, 'error', 'Blok catatan khusus tidak boleh kosong.');
      } else {
        blocks.push({ type: 'callout', variant, title, content: contentParas });
      }
      continue;
    }

    // Guided example :::contoh Judul
    const exampleMatch = trimmed.match(/^:::contoh(?:\s+(.*))?$/i);
    if (exampleMatch) {
      const startLine = lineNo;
      const title = exampleMatch[1]?.trim() || 'Contoh terbimbing';
      i++;
      const steps: Array<{ content: InlineNode[]; reason?: string }> = [];
      let problem: InlineNode[] | undefined;
      let wrong: InlineNode[] | undefined;
      let fix: InlineNode[] | undefined;
      let closed = false;

      while (i < lines.length) {
        const curLine = lines[i]!;
        const cur = curLine.text.trim();
        if (cur === ':::') {
          closed = true;
          i++;
          break;
        }
        if (/^masalah\s*:/i.test(cur)) {
          problem = parseInlineNalaMd(cur.replace(/^masalah\s*:/i, '').trim(), curLine.lineNo, ctx);
        } else if (/^langkah\s*:/i.test(cur)) {
          const stepText = cur.replace(/^langkah\s*:/i, '').trim();
          steps.push({ content: parseInlineNalaMd(stepText, curLine.lineNo, ctx) });
        } else if (/^alasan\s*:/i.test(cur)) {
          const reasonText = cur.replace(/^alasan\s*:/i, '').trim();
          const lastStep = steps[steps.length - 1];
          if (lastStep) {
            lastStep.reason = reasonText;
          }
        } else if (/^kesalahan\s*:/i.test(cur)) {
          wrong = parseInlineNalaMd(cur.replace(/^kesalahan\s*:/i, '').trim(), curLine.lineNo, ctx);
        } else if (/^perbaikan\s*:/i.test(cur)) {
          fix = parseInlineNalaMd(cur.replace(/^perbaikan\s*:/i, '').trim(), curLine.lineNo, ctx);
        } else if (cur.length > 0) {
          steps.push({ content: parseInlineNalaMd(cur, curLine.lineNo, ctx) });
        }
        i++;
      }

      if (!closed) {
        addIssue(ctx, startLine, 'error', 'Blok :::contoh belum ditutup dengan :::.');
      }

      if (steps.length === 0) {
        addIssue(ctx, startLine, 'error', 'Blok :::contoh harus memiliki minimal satu langkah.');
      } else {
        blocks.push({
          type: 'example',
          title,
          problem,
          steps,
          common_mistake: wrong && fix ? { wrong, fix } : undefined,
        });
      }
      continue;
    }

    // Markdown table
    if (trimmed.startsWith('|') && i + 1 < lines.length && isTableDividerLine(lines[i + 1]!.text)) {
      const startLine = lineNo;
      const headerCells = splitTableCells(trimmed);
      i += 2; // skip header & divider
      const rows: InlineNode[][][] = [];
      while (i < lines.length && lines[i]!.text.trim().startsWith('|')) {
        const rowLine = lines[i]!;
        const cells = splitTableCells(rowLine.text);
        if (cells.length !== headerCells.length) {
          addIssue(
            ctx,
            rowLine.lineNo,
            'error',
            `Jumlah kolom baris tabel (${cells.length}) tidak cocok dengan header (${headerCells.length}).`,
          );
        } else {
          rows.push(cells.map((c) => parseInlineNalaMd(c, rowLine.lineNo, ctx)));
        }
        i++;
      }

      if (rows.length === 0) {
        addIssue(ctx, startLine, 'error', 'Tabel harus memiliki minimal 1 baris data.');
      } else {
        blocks.push({
          type: 'table',
          headers: headerCells.map((h) => parseInlineNalaMd(h, startLine, ctx)),
          rows,
        });
      }
      continue;
    }

    // Bullet list
    if (/^-\s+/.test(trimmed)) {
      const items: InlineNode[][] = [];
      while (i < lines.length && /^-\s+/.test(lines[i]!.text.trim())) {
        const itemLine = lines[i]!;
        items.push(
          parseInlineNalaMd(itemLine.text.trim().replace(/^-\s+/, ''), itemLine.lineNo, ctx),
        );
        i++;
      }
      blocks.push({ type: 'list', style: 'bullet', items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: InlineNode[][] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i]!.text.trim())) {
        const itemLine = lines[i]!;
        items.push(
          parseInlineNalaMd(itemLine.text.trim().replace(/^\d+\.\s+/, ''), itemLine.lineNo, ctx),
        );
        i++;
      }
      blocks.push({ type: 'list', style: 'ordered', items });
      continue;
    }

    // Paragraph (join contiguous plain lines)
    const paraLines: Array<{ text: string; lineNo: number }> = [];
    while (i < lines.length) {
      const cur = lines[i]!;
      const curTrim = cur.text.trim();
      if (
        !curTrim ||
        /^-{3,}$/.test(curTrim) ||
        curTrim.startsWith('### ') ||
        curTrim.startsWith('$$') ||
        curTrim.startsWith(':::') ||
        /^-\s+/.test(curTrim) ||
        /^\d+\.\s+/.test(curTrim) ||
        (curTrim.startsWith('|') && i + 1 < lines.length && isTableDividerLine(lines[i + 1]!.text))
      ) {
        break;
      }
      paraLines.push(cur);
      i++;
    }

    const joined = paraLines.map((l) => l.text.trim()).join(' ');
    const startLine = paraLines[0]?.lineNo ?? lineNo;
    blocks.push({
      type: 'paragraph',
      children: parseInlineNalaMd(joined, startLine, ctx),
    });
  }

  return {
    version: CONTENT_SCHEMA_VERSION,
    blocks,
  };
}

function parseAttributes(parts: string[]): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const part of parts) {
    const colonIdx = part.indexOf(':');
    if (colonIdx <= 0) continue;
    const key = part.slice(0, colonIdx).trim().toLowerCase();
    const val = part.slice(colonIdx + 1).trim();
    attrs[key] = val;
  }
  return attrs;
}

function parseGrade(raw?: string): 10 | 11 | 12 | undefined {
  if (!raw) return undefined;
  const norm = raw.trim().toUpperCase();
  if (norm === '10' || norm === 'X') return 10;
  if (norm === '11' || norm === 'XI') return 11;
  if (norm === '12' || norm === 'XII') return 12;
  return undefined;
}

export function parseTextToContentDocument(
  rawBody: string,
  startLine = 1,
  blockIndex = 1,
): { document: ContentDocument; issues: NalaMdIssue[] } {
  const issues: NalaMdIssue[] = [];
  const ctx: ParseCtx = { blockIndex, issues };
  const lines = rawBody
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((text, idx) => ({ text, lineNo: startLine + idx }));
  const document = parseBodyToContentDocument(lines, ctx);
  return { document, issues };
}

/**
 * Mengurai teks format baku Nala-MD menjadi daftar unit, aktivitas (MAT/EX/REF), dan soal
 * beserta daftar kesalahan bernomor blok dan nomor baris dalam Bahasa Indonesia awam.
 */
export function parseNalaMd(source: string): NalaMdParseResult {
  if (source.length > 200_000) {
    return {
      ok: false,
      units: [],
      activities: [],
      questions: [],
      issues: [
        {
          blockIndex: 0,
          line: 1,
          severity: 'error',
          message: 'Teks Nala-MD melebihi batas panjang wajar (maksimal 200.000 karakter).',
          hint: 'Bagi konten menjadi beberapa unit atau beberapa kali impor.',
        },
      ],
    };
  }

  const rawLines = source.replace(/\r\n/g, '\n').split('\n');
  const issues: NalaMdIssue[] = [];
  const units: NalaMdUnitMeta[] = [];
  const activities: NalaMdActivityItem[] = [];
  const questions: NalaMdQuestionItem[] = [];

  let currentUnit = null as NalaMdUnitMeta | null;
  let blockCounter = 0;

  interface RawSection {
    blockIndex: number;
    headerLine: number;
    headerText: string;
    unitCode: string;
    lines: Array<{ text: string; lineNo: number }>;
  }

  const sections: RawSection[] = [];
  let activeSection: RawSection | null = null;
  let readingObjectives = false;

  for (let idx = 0; idx < rawLines.length; idx++) {
    const lineNo = idx + 1;
    const line = rawLines[idx] ?? '';
    const trimmed = line.trim();

    // Unit directive `# unit: CODE`
    if (/^#\s*unit\s*:/i.test(trimmed)) {
      if (activeSection) {
        sections.push(activeSection);
        activeSection = null;
      }
      readingObjectives = false;
      const code = trimmed
        .replace(/^#\s*unit\s*:/i, '')
        .trim()
        .toUpperCase();
      if (!code) {
        issues.push({
          blockIndex: 0,
          line: lineNo,
          severity: 'error',
          message: 'Kode unit setelah "# unit:" belum diisi.',
          hint: 'Contoh: # unit: X-02',
        });
        continue;
      }

      if (!/^[A-Z0-9-]{2,24}$/.test(code)) {
        issues.push({
          blockIndex: 0,
          line: lineNo,
          severity: 'error',
          message: `Kode unit "${code}" tidak valid (gunakan 2–24 huruf, angka, atau tanda hubung).`,
          hint: 'Contoh kode unit yang benar: X-02 atau UTBK-PK-01.',
        });
        continue;
      }

      currentUnit = {
        code,
        learningObjectives: [],
        line: lineNo,
      };
      units.push(currentUnit);
      continue;
    }

    // Block directive `## ...`
    if (trimmed.startsWith('## ')) {
      readingObjectives = false;
      if (activeSection) {
        sections.push(activeSection);
      }
      blockCounter++;
      if (!currentUnit) {
        issues.push({
          blockIndex: blockCounter,
          line: lineNo,
          severity: 'error',
          message: 'Blok ditemukan sebelum deklarasi "# unit: KODE".',
          hint: 'Tambahkan baris "# unit: X-01" di bagian atas dokumen.',
        });
      }
      activeSection = {
        blockIndex: blockCounter,
        headerLine: lineNo,
        headerText: trimmed.slice(3).trim(),
        unitCode: currentUnit?.code ?? 'TANPA-UNIT',
        lines: [],
      };
      continue;
    }

    // Metadata inside `# unit:` before first `##`
    if (currentUnit && !activeSection) {
      if (!trimmed) {
        continue;
      }
      if (/^judul\s*:/i.test(trimmed)) {
        readingObjectives = false;
        currentUnit.title = trimmed.replace(/^judul\s*:/i, '').trim();
      } else if (/^kelas\s*:/i.test(trimmed)) {
        readingObjectives = false;
        const parsedGrade = parseGrade(trimmed.replace(/^kelas\s*:/i, ''));
        if (!parsedGrade) {
          issues.push({
            blockIndex: 0,
            line: lineNo,
            severity: 'error',
            message: 'Nilai kelas pada metadata unit tidak dikenali.',
            hint: 'Gunakan kelas 10, 11, 12 (atau X, XI, XII).',
          });
        } else {
          currentUnit.grade = parsedGrade;
        }
      } else if (/^ringkasan\s*:/i.test(trimmed)) {
        readingObjectives = false;
        currentUnit.summary = trimmed.replace(/^ringkasan\s*:/i, '').trim();
      } else if (/^menit\s*:/i.test(trimmed)) {
        readingObjectives = false;
        const mins = Number(trimmed.replace(/^menit\s*:/i, '').trim());
        if (Number.isFinite(mins) && mins > 0) {
          currentUnit.estMinutes = Math.round(mins);
        }
      } else if (/^tujuan\s*:/i.test(trimmed)) {
        const inlineVal = trimmed.replace(/^tujuan\s*:/i, '').trim();
        if (inlineVal) {
          currentUnit.learningObjectives.push(
            ...inlineVal
              .split(';')
              .map((s) => s.trim())
              .filter(Boolean),
          );
        }
        readingObjectives = true;
      } else if (readingObjectives && /^-\s+/.test(trimmed)) {
        const item = trimmed.replace(/^-\s+/, '').trim();
        if (item) currentUnit.learningObjectives.push(item);
      }
      continue;
    }

    if (activeSection) {
      activeSection.lines.push({ text: line, lineNo });
    }
  }

  if (activeSection) {
    sections.push(activeSection);
  }

  if (sections.length === 0) {
    issues.push({
      blockIndex: 0,
      line: 1,
      severity: 'error',
      message: 'Tidak ada blok materi atau soal (diawali "## ") yang ditemukan.',
      hint: 'Awali setiap bagian materi atau soal dengan "## materi:", "## contoh:", "## refleksi:", atau "## soal | ...".',
    });
  }

  for (const section of sections) {
    const ctx: ParseCtx = { blockIndex: section.blockIndex, issues };
    const pipeParts = section.headerText.split('|').map((p) => p.trim());
    const headPart = pipeParts[0] ?? '';
    const attrs = parseAttributes(pipeParts.slice(1));

    // Activity section: materi / contoh / refleksi
    const actMatch = headPart.match(/^(materi|contoh|refleksi)\s*:\s*(.*)$/i);
    if (actMatch) {
      const kindWord = actMatch[1]!.toLowerCase();
      const title = actMatch[2]?.trim() ?? '';
      const kind: NalaMdActivityKind =
        kindWord === 'contoh' ? 'EX' : kindWord === 'refleksi' ? 'REF' : 'MAT';

      if (!title) {
        addIssue(
          ctx,
          section.headerLine,
          'error',
          `Judul untuk blok "${kindWord}" belum diisi.`,
          `Contoh: ## ${kindWord}: Pengertian Logaritma`,
        );
      }

      const content = parseBodyToContentDocument(section.lines, ctx);
      if (content.blocks.length === 0) {
        addIssue(
          ctx,
          section.headerLine,
          'error',
          `Blok "${title || kindWord}" belum memiliki isi materi.`,
        );
      }

      const estMinutesRaw = attrs.menit ? Number(attrs.menit) : 10;
      const estMinutes =
        Number.isFinite(estMinutesRaw) && estMinutesRaw > 0 ? Math.round(estMinutesRaw) : 10;

      activities.push({
        blockIndex: section.blockIndex,
        line: section.headerLine,
        unitCode: section.unitCode,
        kind,
        title: title || 'Tanpa judul',
        subunitCode: attrs.subtopik || attrs.subunit || undefined,
        estMinutes,
        content,
      });
      continue;
    }

    // Question section: ## soal | level: ... | tipe: ...
    if (/^soal\b/i.test(headPart)) {
      const levelRaw = (attrs.level ?? '').toUpperCase() as NalaMdLevel;
      if (!VALID_LEVELS.has(levelRaw)) {
        addIssue(
          ctx,
          section.headerLine,
          'error',
          `Level soal tidak valid atau belum diisi ("${attrs.level ?? ''}").`,
          'Gunakan salah satu: FND, APP, ADV, atau MST.',
        );
      }

      const tipeRaw = (attrs.tipe ?? attrs.type ?? '').toLowerCase();
      const qType = QUESTION_TYPE_MAP[tipeRaw];
      if (!qType) {
        addIssue(
          ctx,
          section.headerLine,
          'error',
          `Tipe soal tidak dikenali ("${attrs.tipe ?? attrs.type ?? ''}").`,
          'Gunakan: pilihan_ganda, pilihan_ganda_kompleks, isian, atau uraian.',
        );
      }

      const tags = (attrs.tag ?? attrs.tags ?? '')
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);

      if (tags.length === 0) {
        addIssue(
          ctx,
          section.headerLine,
          'warning',
          'Soal belum memiliki tag topik.',
          'Tambahkan minimal 1 tag huruf kecil dengan tanda hubung, mis. tag: sifat-logaritma.',
        );
      }

      const stemLines: Array<{ text: string; lineNo: number }> = [];
      const options: NalaMdQuestionOption[] = [];
      const fields: NalaMdShortAnswerField[] = [];
      const explanationLines: Array<{ text: string; lineNo: number }> = [];
      const hintLines: Array<{ text: string; lineNo: number }> = [];
      const rubricItems: NalaMdRubricItem[] = [];

      let sectionMode: 'stem' | 'body' | 'explanation' | 'hint' | 'rubric' = 'stem';

      for (const lineItem of section.lines) {
        const trimmed = lineItem.text.trim();

        // Option line: - [ ] ... or - [x] ...
        const optMatch = trimmed.match(/^-\s*\[([ xX])\]\s*(.+)$/);
        if (optMatch) {
          sectionMode = 'body';
          const isCorrect = optMatch[1]!.toLowerCase() === 'x';
          const optContent = parseInlineNalaMd(optMatch[2]!.trim(), lineItem.lineNo, ctx);
          options.push({ content: optContent, isCorrect });
          continue;
        }

        // Sequential box: kotak: label | jawaban || alternatif [| tipe: angka|teks|ekspresi]
        if (/^kotak\s*:/i.test(trimmed)) {
          sectionMode = 'body';
          const rawSpec = trimmed.replace(/^kotak\s*:/i, '').trim();
          const specParts = rawSpec.split('|');
          const label = (specParts[0] ?? '').trim();
          const restJoined = specParts.slice(1).join('|').trim();
          const typeSuffixMatch = restJoined.match(/\|\s*tipe\s*:\s*([a-z]+)\s*$/i);
          const answersRaw = typeSuffixMatch
            ? restJoined.slice(0, typeSuffixMatch.index).trim()
            : restJoined;
          const fieldTypeWord = typeSuffixMatch?.[1]?.toLowerCase() ?? 'angka';
          const answerType = FIELD_TYPE_MAP[fieldTypeWord] ?? 'number';

          const accepted = answersRaw
            .split('||')
            .map((a) => a.trim())
            .filter(Boolean);

          if (!label || accepted.length === 0) {
            addIssue(
              ctx,
              lineItem.lineNo,
              'error',
              'Format baris "kotak:" belum lengkap.',
              'Gunakan format: kotak: x | 2 || 2,0',
            );
          } else {
            fields.push({ label, answerType, accepted });
          }
          continue;
        }

        // Blockquotes: > pembahasan:, > petunjuk:, > rubrik:
        if (/^>\s*pembahasan\s*:/i.test(trimmed)) {
          sectionMode = 'explanation';
          const first = trimmed.replace(/^>\s*pembahasan\s*:/i, '').trim();
          if (first) explanationLines.push({ text: first, lineNo: lineItem.lineNo });
          continue;
        }

        if (/^>\s*petunjuk\s*:/i.test(trimmed)) {
          sectionMode = 'hint';
          const first = trimmed.replace(/^>\s*petunjuk\s*:/i, '').trim();
          if (first) hintLines.push({ text: first, lineNo: lineItem.lineNo });
          continue;
        }

        if (/^>\s*rubrik\s*:/i.test(trimmed)) {
          sectionMode = 'rubric';
          const first = trimmed.replace(/^>\s*rubrik\s*:/i, '').trim();
          const rMatch = first.match(/^([123])\s*:\s*(.+)$/);
          if (rMatch) {
            rubricItems.push({
              score: Number(rMatch[1]) as 1 | 2 | 3,
              criteria: rMatch[2]!.trim(),
            });
          }
          continue;
        }

        if (trimmed.startsWith('>')) {
          const inner = trimmed.replace(/^>\s?/, '');
          if (sectionMode === 'explanation') {
            explanationLines.push({ text: inner, lineNo: lineItem.lineNo });
            continue;
          }
          if (sectionMode === 'hint') {
            hintLines.push({ text: inner, lineNo: lineItem.lineNo });
            continue;
          }
          if (sectionMode === 'rubric') {
            const rMatch = inner.trim().match(/^([123])\s*:\s*(.+)$/);
            if (rMatch) {
              rubricItems.push({
                score: Number(rMatch[1]) as 1 | 2 | 3,
                criteria: rMatch[2]!.trim(),
              });
            }
            continue;
          }
        }

        if (sectionMode === 'rubric') {
          const rMatch = trimmed.match(/^[-*]?\s*([123])\s*:\s*(.+)$/);
          if (rMatch) {
            rubricItems.push({
              score: Number(rMatch[1]) as 1 | 2 | 3,
              criteria: rMatch[2]!.trim(),
            });
            continue;
          }
        }

        if (sectionMode === 'stem') {
          stemLines.push(lineItem);
        }
      }

      const stem = parseBodyToContentDocument(stemLines, ctx);
      if (stem.blocks.length === 0) {
        addIssue(ctx, section.headerLine, 'error', 'Teks pertanyaan soal masih kosong.');
      }

      // Validate options/fields against question type
      if (qType === 'mcq') {
        if (options.length < 2) {
          addIssue(
            ctx,
            section.headerLine,
            'error',
            'Soal pilihan ganda minimal memiliki 2 pilihan jawaban.',
          );
        }
        const correctCount = options.filter((o) => o.isCorrect).length;
        if (correctCount !== 1) {
          addIssue(
            ctx,
            section.headerLine,
            'error',
            `Soal pilihan ganda harus memiliki tepat 1 jawaban benar ([x]), ditemukan ${correctCount}.`,
          );
        }
      } else if (qType === 'mcq_complex') {
        if (options.length < 2) {
          addIssue(
            ctx,
            section.headerLine,
            'error',
            'Soal pilihan ganda kompleks minimal memiliki 2 pernyataan.',
          );
        }
        const correctCount = options.filter((o) => o.isCorrect).length;
        if (correctCount < 1) {
          addIssue(
            ctx,
            section.headerLine,
            'error',
            'Soal pilihan ganda kompleks harus memiliki minimal 1 jawaban benar ([x]).',
          );
        }
      } else if (qType === 'short_answer') {
        if (fields.length === 0) {
          addIssue(
            ctx,
            section.headerLine,
            'error',
            'Soal isian wajib memiliki minimal satu baris "kotak: label | jawaban".',
          );
        }
        if (options.length > 0) {
          addIssue(
            ctx,
            section.headerLine,
            'error',
            'Soal isian tidak boleh menggunakan opsi "- [ ]".',
          );
        }
      } else if (qType === 'essay') {
        if (rubricItems.length < 3) {
          addIssue(
            ctx,
            section.headerLine,
            'error',
            'Soal uraian wajib menyertakan rubrik tiga tingkat (1, 2, dan 3).',
            'Tambahkan > rubrik: lalu baris > 1: ..., > 2: ..., > 3: ...',
          );
        }
      }

      const explanation =
        explanationLines.length > 0 ? parseBodyToContentDocument(explanationLines, ctx) : null;
      if (qType && qType !== 'essay' && (!explanation || explanation.blocks.length === 0)) {
        addIssue(
          ctx,
          section.headerLine,
          'error',
          'Soal non-uraian wajib memiliki bagian "> pembahasan:".',
        );
      }

      const hint = hintLines.length > 0 ? parseBodyToContentDocument(hintLines, ctx) : null;
      const partialCredit = (attrs.parsial ?? '').toLowerCase() === 'ya';
      const shuffleOptions = (attrs.acak ?? 'ya').toLowerCase() !== 'tidak';
      const maxPointsRaw = attrs.poin ? Number(attrs.poin) : 1;
      const maxPoints = Number.isFinite(maxPointsRaw) && maxPointsRaw >= 0 ? maxPointsRaw : 1;

      if (VALID_LEVELS.has(levelRaw) && qType) {
        questions.push({
          blockIndex: section.blockIndex,
          line: section.headerLine,
          unitCode: section.unitCode,
          level: levelRaw,
          type: qType,
          tags,
          partialCredit,
          shuffleOptions,
          maxPoints,
          stem,
          options,
          fields,
          explanation,
          hint,
          rubric: rubricItems,
        });
      }
      continue;
    }

    addIssue(
      ctx,
      section.headerLine,
      'error',
      `Judul blok tidak dikenali: "## ${section.headerText}".`,
      'Awali blok dengan "## materi:", "## contoh:", "## refleksi:", atau "## soal | ...".',
    );
  }

  const hasErrors = issues.some((issue) => issue.severity === 'error');
  return {
    ok: !hasErrors,
    units,
    activities,
    questions,
    issues,
  };
}
