import {
  convertEkspoLogSyntaxToLatex,
  htmlToContentDocument,
  parseInlineHtmlWithMath,
} from './math-html.ts';
import type {
  ContentBlock,
  InlineNode,
  MasteryLevel,
  MigratedActivity,
  MigratedQuestion,
  MigrationErrorItem,
  TargetUnitCode,
} from './types.ts';

function extractBalancedTagBlock(html: string, idAttr: string): string | null {
  const startRegex = new RegExp(`<([a-zA-Z0-9]+)\\b[^>]*id=["']${idAttr}["'][^>]*>`, 'i');
  const startMatch = startRegex.exec(html);
  if (!startMatch) return null;

  const tagName = startMatch[1]!.toLowerCase();
  const openTagRe = new RegExp(`<${tagName}\\b[^>]*>`, 'gi');
  const closeTagRe = new RegExp(`</${tagName}\\s*>`, 'gi');
  const combinedRe = new RegExp(`<(/?)(${tagName})\\b[^>]*>`, 'gi');
  combinedRe.lastIndex = startMatch.index;

  let depth = 0;
  let m: RegExpExecArray | null;
  while ((m = combinedRe.exec(html)) !== null) {
    if (m[1] === '/') {
      depth--;
      if (depth === 0) {
        return html.slice(startMatch.index, m.index + m[0].length);
      }
    } else {
      const fullTag = m[0];
      if (!fullTag.endsWith('/>')) {
        depth++;
      }
    }
  }
  void openTagRe;
  void closeTagRe;
  return null;
}

function stripSvgBlocks(html: string): string {
  return html.replace(/<svg\b[\s\S]*?<\/svg>/gi, '');
}

function extractEqBlocksAsMath(html: string): string {
  return html.replace(/<div\s+class=["']eq["'][^>]*>([\s\S]*?)<\/div>/gi, (_m, inner: string) => {
    const conv = convertEkspoLogSyntaxToLatex(inner);
    // Hilangkan pemisah <br> menjadi teks berurutan atau baris paragraf
    const parts = conv.text
      .split(/<br\s*\/?>/gi)
      .map((p) => `<p>${p.trim()}</p>`)
      .join('\n');
    return parts;
  });
}

function extractTablesToBlocks(
  html: string,
  legacyRef: string,
  errors: MigrationErrorItem[],
): { remainingHtml: string; tables: ContentBlock[] } {
  const tables: ContentBlock[] = [];
  const tableRegex = /<table\b[^>]*>([\s\S]*?)<\/table>/gi;

  const remainingHtml = html.replace(tableRegex, (_m, inner: string) => {
    const rowsMatches = [...inner.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)];
    if (rowsMatches.length < 2) return '';

    const extractCells = (trInner: string, cellTag: 'th' | 'td'): InlineNode[][] => {
      const cellRe = new RegExp(`<${cellTag}\\b[^>]*>([\\s\\S]*?)<\\/${cellTag}>`, 'gi');
      const cells: InlineNode[][] = [];
      let cm: RegExpExecArray | null;
      while ((cm = cellRe.exec(trInner)) !== null) {
        const conv = convertEkspoLogSyntaxToLatex(cm[1] ?? '');
        const parsed = parseInlineHtmlWithMath(conv.text);
        for (const err of parsed.latexErrors) {
          errors.push({ legacyRef, entity: 'activity', message: `Tabel: ${err}` });
        }
        cells.push(parsed.nodes);
      }
      return cells;
    };

    let headers = extractCells(rowsMatches[0]![1] ?? '', 'th');
    if (headers.length === 0) {
      headers = extractCells(rowsMatches[0]![1] ?? '', 'td');
    }
    const rows: InlineNode[][][] = [];
    for (let r = 1; r < rowsMatches.length; r++) {
      const rowCells = extractCells(rowsMatches[r]![1] ?? '', 'td');
      if (rowCells.length === headers.length && rowCells.length > 0) {
        rows.push(rowCells);
      }
    }

    if (headers.length > 0 && rows.length > 0) {
      tables.push({ type: 'table', headers, rows });
    }
    return '';
  });

  return { remainingHtml, tables };
}

function parseMaterialPanelToBlocks(
  panelHtml: string,
  legacyRef: string,
  errors: MigrationErrorItem[],
): ContentBlock[] {
  let work = stripSvgBlocks(panelHtml);
  work = extractEqBlocksAsMath(work);
  const { remainingHtml, tables } = extractTablesToBlocks(work, legacyRef, errors);

  const conv = convertEkspoLogSyntaxToLatex(remainingHtml);
  const parsed = htmlToContentDocument(conv.text);
  for (const err of parsed.latexErrors) {
    errors.push({ legacyRef, entity: 'activity', message: err });
  }

  return [...parsed.document.blocks, ...tables];
}

function parseExamplesFromM6(
  m6Html: string,
  legacyRefPrefix: string,
  errors: MigrationErrorItem[],
): { x01Blocks: ContentBlock[]; x02Blocks: ContentBlock[] } {
  const x01Blocks: ContentBlock[] = [];
  const x02Blocks: ContentBlock[] = [];

  const cardRegex =
    /<div\s+class=["']card["'][^>]*>([\s\S]*?)<\/div>\s*(?=<div\s+class=["']card["']|<\/div>\s*$)/gi;
  const detailsMatches = [...m6Html.matchAll(/<details\b[^>]*>([\s\S]*?)<\/details>/gi)];

  // Cari judul & soal sebelum tiap <details>
  const cards: string[] = [];
  let searchPos = 0;
  for (const detMatch of detailsMatches) {
    const startIdx = m6Html.lastIndexOf('<div class="card"', detMatch.index);
    const sliceStart = startIdx >= searchPos ? startIdx : searchPos;
    const sliceEnd = (detMatch.index ?? 0) + detMatch[0].length;
    cards.push(m6Html.slice(sliceStart, sliceEnd));
    searchPos = sliceEnd;
  }
  void cardRegex;

  cards.forEach((cardHtml, idx) => {
    const exNum = idx + 1;
    const isX02 = exNum >= 6;
    const target = isX02 ? x02Blocks : x01Blocks;
    const ref = `${legacyRefPrefix}:ex-${exNum}`;

    const h3Match = cardHtml.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i);
    const titleRaw = h3Match ? h3Match[1]!.replace(/<[^>]+>/g, '').trim() : `Contoh ${exNum}`;

    const detailsMatch = cardHtml.match(/<details\b[^>]*>([\s\S]*?)<\/details>/i);
    const beforeDetails = detailsMatch ? cardHtml.slice(0, detailsMatch.index) : cardHtml;
    const problemRaw = beforeDetails.replace(/<h3[^>]*>[\s\S]*?<\/h3>/i, '');
    const problemConv = convertEkspoLogSyntaxToLatex(problemRaw);
    const problemInline = parseInlineHtmlWithMath(problemConv.text);
    for (const err of problemInline.latexErrors) {
      errors.push({ legacyRef: ref, entity: 'activity', message: `Contoh ${exNum} soal: ${err}` });
    }

    const detailsInner = detailsMatch
      ? detailsMatch[1]!.replace(/<summary[^>]*>[\s\S]*?<\/summary>/i, '')
      : '';
    const stepFragments = detailsInner
      .split(/<\/p>|<br\s*\/?>|<\/li>/gi)
      .map((s) => s.replace(/<\/?(?:p|ol|ul|li|div)\b[^>]*>/gi, '').trim())
      .filter(Boolean);

    const steps: Array<{ content: InlineNode[] }> = [];
    for (const frag of stepFragments) {
      const conv = convertEkspoLogSyntaxToLatex(frag);
      const parsed = parseInlineHtmlWithMath(conv.text);
      for (const err of parsed.latexErrors) {
        errors.push({
          legacyRef: ref,
          entity: 'activity',
          message: `Contoh ${exNum} langkah: ${err}`,
        });
      }
      if (parsed.nodes.some((n) => n.type === 'math' || n.text.trim().length > 0)) {
        steps.push({ content: parsed.nodes });
      }
    }

    if (steps.length > 0) {
      target.push({
        type: 'example',
        title: titleRaw,
        problem: problemInline.nodes.some((n) => n.type === 'math' || n.text.trim().length > 0)
          ? problemInline.nodes
          : undefined,
        steps,
      });
    }
  });

  return { x01Blocks, x02Blocks };
}

interface RawJsQuestion {
  prompt: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

function readJsStringLiteral(src: string, startIdx: number): [string, number] {
  const quote = src[startIdx];
  if (quote !== "'" && quote !== '"' && quote !== '`') {
    throw new Error(`Expected JS string quote at index ${startIdx}`);
  }
  let out = '';
  let i = startIdx + 1;
  while (i < src.length) {
    const ch = src[i]!;
    if (ch === '\\') {
      const next = src[i + 1];
      if (next === 'n') out += '\n';
      else if (next === 't') out += '\t';
      else if (next === 'r') out += '\r';
      else if (next !== undefined) out += next;
      i += 2;
      continue;
    }
    if (ch === quote) {
      return [out, i + 1];
    }
    out += ch;
    i++;
  }
  return [out, i];
}

function skipWs(src: string, idx: number): number {
  let i = idx;
  while (i < src.length && /\s/.test(src[i]!)) i++;
  return i;
}

/**
 * Mengekstrak pemanggilan helper `Q('prompt', 'opt0;opt1;opt2;opt3', ansIdx, 'expl')`
 * tanpa mengeksekusi JS.
 */
function extractQCalls(scriptSection: string): RawJsQuestion[] {
  const results: RawJsQuestion[] = [];
  const callRegex = /\bQ\s*\(/g;
  let match: RegExpExecArray | null;

  while ((match = callRegex.exec(scriptSection)) !== null) {
    let i = skipWs(scriptSection, match.index + match[0].length);
    if (scriptSection[i] !== "'" && scriptSection[i] !== '"') continue;
    const [prompt, afterPrompt] = readJsStringLiteral(scriptSection, i);
    i = skipWs(scriptSection, afterPrompt);
    if (scriptSection[i] !== ',') continue;
    i = skipWs(scriptSection, i + 1);
    const [optsRaw, afterOpts] = readJsStringLiteral(scriptSection, i);
    i = skipWs(scriptSection, afterOpts);
    if (scriptSection[i] !== ',') continue;
    i = skipWs(scriptSection, i + 1);
    const numMatch = scriptSection.slice(i).match(/^(\d+)/);
    if (!numMatch) continue;
    const answerIndex = Number(numMatch[1]);
    i = skipWs(scriptSection, i + numMatch[1]!.length);
    if (scriptSection[i] !== ',') continue;
    i = skipWs(scriptSection, i + 1);
    const [explanation] = readJsStringLiteral(scriptSection, i);

    results.push({
      prompt,
      options: optsRaw.split(';').map((s) => s.trim()),
      answerIndex,
      explanation,
    });
  }

  return results;
}

/**
 * Mengekstrak array objek kuis teori `{q:'...', o:[...], a:N, e:'...'}` dari `build('kq', [...])` atau `const KQ = [...]`.
 */
function extractKqObjects(scriptSection: string): RawJsQuestion[] {
  const results: RawJsQuestion[] = [];
  const kqCallIdx = scriptSection.search(/build\s*\(\s*['"]kq['"]\s*,\s*\[/);
  let body = '';

  if (kqCallIdx !== -1) {
    const bracketStart = scriptSection.indexOf('[', kqCallIdx);
    let depth = 0;
    let inQuote: string | null = null;
    for (let k = bracketStart; k < scriptSection.length; k++) {
      const ch = scriptSection[k]!;
      if (inQuote) {
        if (ch === '\\') {
          k++;
          continue;
        }
        if (ch === inQuote) inQuote = null;
        continue;
      }
      if (ch === "'" || ch === '"' || ch === '`') {
        inQuote = ch;
        continue;
      }
      if (ch === '[') depth++;
      else if (ch === ']') {
        depth--;
        if (depth === 0) {
          body = scriptSection.slice(bracketStart + 1, k);
          break;
        }
      }
    }
  } else {
    const blockMatch = scriptSection.match(/const\s+KQ\s*=\s*\[([\s\S]*?)\];/);
    body = blockMatch?.[1] ?? '';
  }

  if (!body) return results;
  let i = 0;
  while (i < body.length) {
    const objStart = body.indexOf('{', i);
    if (objStart === -1) break;

    const qKey = body.indexOf('q:', objStart);
    if (qKey === -1) break;
    let pos = skipWs(body, qKey + 2);
    const [prompt, afterQ] = readJsStringLiteral(body, pos);

    const oKey = body.indexOf('o:', afterQ);
    pos = skipWs(body, oKey + 2);
    if (body[pos] !== '[') {
      i = afterQ;
      continue;
    }
    pos++;
    const options: string[] = [];
    while (pos < body.length) {
      pos = skipWs(body, pos);
      if (body[pos] === ']') {
        pos++;
        break;
      }
      if (body[pos] === ',') {
        pos++;
        continue;
      }
      const [optStr, afterOpt] = readJsStringLiteral(body, pos);
      options.push(optStr.trim());
      pos = afterOpt;
    }

    const aKey = body.indexOf('a:', pos);
    pos = skipWs(body, aKey + 2);
    const aMatch = body.slice(pos).match(/^(\d+)/);
    const answerIndex = aMatch ? Number(aMatch[1]) : 0;
    pos += aMatch ? aMatch[1]!.length : 1;

    const eKey = body.indexOf('e:', pos);
    pos = skipWs(body, eKey + 2);
    const [explanation, afterE] = readJsStringLiteral(body, pos);

    results.push({ prompt, options, answerIndex, explanation });
    i = afterE;
  }

  return results;
}

function classifyEkspoLogUnit(text: string): TargetUnitCode {
  const lower = text.toLowerCase();
  if (
    lower.includes('log') ||
    lower.includes('numerus') ||
    lower.includes('invers') ||
    lower.includes('pencerminan')
  ) {
    return 'X-02';
  }
  return 'X-01';
}

function buildEkspoLogQuestion(input: {
  legacyRef: string;
  unitCode: TargetUnitCode;
  level: MasteryLevel;
  tags: string[];
  raw: RawJsQuestion;
  errors: MigrationErrorItem[];
}): MigratedQuestion {
  const promptConv = convertEkspoLogSyntaxToLatex(input.raw.prompt);
  const stemParsed = htmlToContentDocument(promptConv.text);
  for (const err of stemParsed.latexErrors) {
    input.errors.push({ legacyRef: input.legacyRef, entity: 'question', message: `Stem: ${err}` });
  }

  const explConv = convertEkspoLogSyntaxToLatex(input.raw.explanation);
  const explParsed = htmlToContentDocument(explConv.text);
  for (const err of explParsed.latexErrors) {
    input.errors.push({
      legacyRef: input.legacyRef,
      entity: 'question',
      message: `Pembahasan: ${err}`,
    });
  }

  const options = input.raw.options.map((optRaw, idx) => {
    const optConv = convertEkspoLogSyntaxToLatex(optRaw);
    const optInline = parseInlineHtmlWithMath(optConv.text);
    for (const err of optInline.latexErrors) {
      input.errors.push({
        legacyRef: input.legacyRef,
        entity: 'question',
        message: `Opsi ${idx + 1}: ${err}`,
      });
    }
    return {
      contentJson: { children: optInline.nodes },
      isCorrect: idx === input.raw.answerIndex,
    };
  });

  if (!options.some((o) => o.isCorrect)) {
    input.errors.push({
      legacyRef: input.legacyRef,
      entity: 'question',
      message: `Indeks kunci ${input.raw.answerIndex} di luar jumlah opsi (${options.length}).`,
    });
  }

  return {
    legacyRef: input.legacyRef,
    legacyCode: null,
    source: 'ekspolog',
    unitCode: input.unitCode,
    level: input.level,
    type: 'mcq',
    stemJson: stemParsed.document,
    maxPoints: 1,
    partialCredit: false,
    shuffleOptions: true,
    tags: input.tags,
    options,
    answerSpec: null,
    explanationJson: explParsed.document,
    needsReview: true,
    reviewReasons: [
      'Hasil konversi EkspoLog.html berstatus Konsep: tinjau ketepatan notasi dan kunci sebelum terbit.',
    ],
  };
}

export interface ParseEkspoLogResult {
  activities: MigratedActivity[];
  questions: MigratedQuestion[];
  errors: MigrationErrorItem[];
  widgetsEmbedded: string[];
}

/**
 * Mengurai `legacy/EkspoLog.html` menjadi aktivitas terstruktur (MAT/EX/REF + widget resmi)
 * serta 48 soal terpisah pada unit X-01 (Eksponen) dan X-02 (Logaritma).
 */
export function parseEkspoLogHtml(html: string): ParseEkspoLogResult {
  const activities: MigratedActivity[] = [];
  const questions: MigratedQuestion[] = [];
  const errors: MigrationErrorItem[] = [];
  const widgetsEmbedded = new Set<string>();

  // 1. Aktivitas X-01
  const m1 = extractBalancedTagBlock(html, 'm1');
  if (m1) {
    const blocks = parseMaterialPanelToBlocks(m1, 'ekspolog:mat:x01-konsep-sifat-eksponen', errors);
    blocks.push({
      type: 'widget',
      widget_key: 'exponent-division-tree',
      params: { initialBase: 2, initialStage: 2 },
    });
    widgetsEmbedded.add('exponent-division-tree');
    activities.push({
      legacyRef: 'ekspolog:mat:x01-konsep-sifat-eksponen',
      source: 'ekspolog',
      unitCode: 'X-01',
      subunitCode: 'X-01.01',
      kind: 'MAT',
      title: 'Konsep dan Sifat Eksponen',
      sortOrder: 1,
      estMinutes: 15,
      contentJson: { version: 1, blocks },
      widgetKey: 'exponent-division-tree',
      tags: ['konsep-eksponen', 'sifat-eksponen'],
      needsReview: true,
      reviewReasons: ['Konversi dari EkspoLog.html (#m1), siap ditinjau guru.'],
    });
  }

  const m2 = extractBalancedTagBlock(html, 'm2');
  if (m2) {
    const blocks = parseMaterialPanelToBlocks(m2, 'ekspolog:mat:x01-bentuk-akar', errors);
    activities.push({
      legacyRef: 'ekspolog:mat:x01-bentuk-akar',
      source: 'ekspolog',
      unitCode: 'X-01',
      subunitCode: 'X-01.02',
      kind: 'MAT',
      title: 'Bentuk Akar dan Merasionalkan Penyebut',
      sortOrder: 2,
      estMinutes: 15,
      contentJson: { version: 1, blocks },
      widgetKey: null,
      tags: ['bentuk-akar', 'rasionalisasi'],
      needsReview: true,
      reviewReasons: ['Konversi dari EkspoLog.html (#m2), siap ditinjau guru.'],
    });
  }

  const m3 = extractBalancedTagBlock(html, 'm3');
  if (m3) {
    const blocks = parseMaterialPanelToBlocks(m3, 'ekspolog:mat:x01-pertumbuhan-peluruhan', errors);
    blocks.push({
      type: 'widget',
      widget_key: 'exponent-growth-explorer',
      params: { initialBase: 2, initialX: 1, initialScale: 1 },
    });
    widgetsEmbedded.add('exponent-growth-explorer');
    activities.push({
      legacyRef: 'ekspolog:mat:x01-pertumbuhan-peluruhan',
      source: 'ekspolog',
      unitCode: 'X-01',
      subunitCode: 'X-01.03',
      kind: 'MAT',
      title: 'Fungsi Eksponen, Pertumbuhan, dan Peluruhan',
      sortOrder: 3,
      estMinutes: 15,
      contentJson: { version: 1, blocks },
      widgetKey: 'exponent-growth-explorer',
      tags: ['fungsi-eksponen', 'pertumbuhan-peluruhan'],
      needsReview: true,
      reviewReasons: ['Konversi dari EkspoLog.html (#m3 + #m5), siap ditinjau guru.'],
    });
  }

  // 2. Aktivitas X-02 (Logaritma)
  const m4 = extractBalancedTagBlock(html, 'm4');
  if (m4) {
    const blocks = parseMaterialPanelToBlocks(
      m4,
      'ekspolog:mat:x02-konsep-sifat-logaritma',
      errors,
    );
    activities.push({
      legacyRef: 'ekspolog:mat:x02-konsep-sifat-logaritma',
      source: 'ekspolog',
      unitCode: 'X-02',
      subunitCode: 'X-02.01',
      kind: 'MAT',
      title: 'Konsep dan Sifat Logaritma',
      sortOrder: 1,
      estMinutes: 15,
      contentJson: { version: 1, blocks },
      widgetKey: null,
      tags: ['konsep-logaritma', 'sifat-logaritma'],
      needsReview: true,
      reviewReasons: ['Konversi dari EkspoLog.html (#m4), siap ditinjau guru.'],
    });

    widgetsEmbedded.add('exponent-log-bridge');
    widgetsEmbedded.add('logarithm-inverse-explorer');
    activities.push({
      legacyRef: 'ekspolog:ex:x02-eksplorasi-eksponen-logaritma',
      source: 'ekspolog',
      unitCode: 'X-02',
      subunitCode: 'X-02.02',
      kind: 'EX',
      title: 'Eksplorasi Hubungan Eksponen dan Logaritma',
      sortOrder: 2,
      estMinutes: 10,
      contentJson: {
        version: 1,
        blocks: [
          {
            type: 'paragraph',
            children: [
              {
                type: 'text',
                text: 'Gunakan dua eksplorasi interaktif berikut untuk memahami kesetaraan bentuk pangkat dan logaritma serta pencerminan grafiknya terhadap garis ',
              },
              { type: 'math', latex: 'y = x' },
              { type: 'text', text: '.' },
            ],
          },
          {
            type: 'widget',
            widget_key: 'exponent-log-bridge',
            params: { initialBase: 2, initialExponent: 3 },
          },
          {
            type: 'widget',
            widget_key: 'logarithm-inverse-explorer',
            params: { initialBase: 2, initialT: 1 },
          },
        ],
      },
      widgetKey: 'exponent-log-bridge',
      tags: ['hubungan-eksponen-logaritma'],
      needsReview: true,
      reviewReasons: ['Konversi widget interaktif dari EkspoLog.html (#m4/#m5).'],
    });
  }

  // 3. Contoh Soal Terbimbing (#m6)
  const m6 = extractBalancedTagBlock(html, 'm6');
  if (m6) {
    const { x01Blocks, x02Blocks } = parseExamplesFromM6(m6, 'ekspolog:m6', errors);
    if (x01Blocks.length > 0) {
      activities.push({
        legacyRef: 'ekspolog:ex:x01-contoh-terbimbing',
        source: 'ekspolog',
        unitCode: 'X-01',
        subunitCode: 'X-01.04',
        kind: 'EX',
        title: 'Contoh Soal Eksponen dan Bentuk Akar',
        sortOrder: 4,
        estMinutes: 15,
        contentJson: { version: 1, blocks: x01Blocks },
        widgetKey: null,
        tags: ['contoh-eksponen'],
        needsReview: true,
        reviewReasons: ['Konversi 5 contoh soal EkspoLog.html (#m6), siap ditinjau guru.'],
      });
    }
    if (x02Blocks.length > 0) {
      activities.push({
        legacyRef: 'ekspolog:ex:x02-contoh-terbimbing',
        source: 'ekspolog',
        unitCode: 'X-02',
        subunitCode: 'X-02.03',
        kind: 'EX',
        title: 'Contoh Soal Logaritma',
        sortOrder: 3,
        estMinutes: 12,
        contentJson: { version: 1, blocks: x02Blocks },
        widgetKey: null,
        tags: ['contoh-logaritma'],
        needsReview: true,
        reviewReasons: ['Konversi 3 contoh soal EkspoLog.html (#m6), siap ditinjau guru.'],
      });
    }
  }

  // 4. Refleksi (#refleksi) untuk X-01 & X-02
  activities.push({
    legacyRef: 'ekspolog:ref:x01-refleksi',
    source: 'ekspolog',
    unitCode: 'X-01',
    subunitCode: null,
    kind: 'REF',
    title: 'Refleksi Eksponen dan Bentuk Akar',
    sortOrder: 5,
    estMinutes: 5,
    contentJson: {
      version: 1,
      blocks: [
        {
          type: 'heading',
          level: 3,
          text: 'Cek pemahaman akhir unit X-01',
        },
        {
          type: 'list',
          style: 'ordered',
          items: [
            [
              {
                type: 'text',
                text: 'Kapan sifat penjumlahan atau pengurangan pangkat boleh diterapkan pada dua bilangan berpangkat?',
              },
            ],
            [
              {
                type: 'text',
                text: 'Bagaimana menentukan faktor sekawan saat merasionalkan penyebut berbentuk ',
              },
              { type: 'math', latex: '\\sqrt{a} + \\sqrt{b}' },
              { type: 'text', text: '?' },
            ],
            [
              {
                type: 'text',
                text: 'Apa perbedaan ciri basis pada model pertumbuhan eksponensial dan peluruhan eksponensial?',
              },
            ],
          ],
        },
      ],
    },
    widgetKey: null,
    tags: ['refleksi-eksponen'],
    needsReview: true,
    reviewReasons: ['Refleksi hasil pemecahan EkspoLog.html untuk unit X-01.'],
  });

  activities.push({
    legacyRef: 'ekspolog:ref:x02-refleksi',
    source: 'ekspolog',
    unitCode: 'X-02',
    subunitCode: null,
    kind: 'REF',
    title: 'Refleksi Logaritma',
    sortOrder: 4,
    estMinutes: 5,
    contentJson: {
      version: 1,
      blocks: [
        {
          type: 'heading',
          level: 3,
          text: 'Cek pemahaman akhir unit X-02',
        },
        {
          type: 'list',
          style: 'ordered',
          items: [
            [
              {
                type: 'text',
                text: 'Jelaskan mengapa pada bentuk ',
              },
              { type: 'math', latex: '{}^{a}\\log(b)' },
              {
                type: 'text',
                text: ' disyaratkan ',
              },
              { type: 'math', latex: 'a > 0, a \\neq 1' },
              { type: 'text', text: ' dan ' },
              { type: 'math', latex: 'b > 0' },
              { type: 'text', text: '.' },
            ],
            [
              {
                type: 'text',
                text: 'Bagaimana cara menyederhanakan penjumlahan atau pengurangan logaritma dengan basis yang sama?',
              },
            ],
            [
              {
                type: 'text',
                text: 'Mengapa grafik fungsi logaritma merupakan pencerminan grafik fungsi eksponen terhadap garis ',
              },
              { type: 'math', latex: 'y = x' },
              { type: 'text', text: '?' },
            ],
          ],
        },
      ],
    },
    widgetKey: null,
    tags: ['refleksi-logaritma'],
    needsReview: true,
    reviewReasons: ['Refleksi hasil pemecahan EkspoLog.html untuk unit X-02.'],
  });

  // 5. Soal latihan & kuis dari <script>
  const scriptMatches = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
  const scriptText =
    scriptMatches.length > 0 ? (scriptMatches[scriptMatches.length - 1]![1] ?? '') : '';

  const extractBankGroup = (groupName: string): RawJsQuestion[] => {
    const declRe = new RegExp(
      `(?:const|let|var)\\s+${groupName}\\s*=\\s*\\[|\\b${groupName}\\s*:\\s*\\[`,
    );
    const dm = declRe.exec(scriptText);
    if (!dm) return [];
    const bracketStart = dm.index + dm[0].length - 1;
    let depth = 0;
    let inQuote: string | null = null;
    for (let k = bracketStart; k < scriptText.length; k++) {
      const ch = scriptText[k]!;
      if (inQuote) {
        if (ch === '\\') {
          k++;
          continue;
        }
        if (ch === inQuote) inQuote = null;
        continue;
      }
      if (ch === "'" || ch === '"' || ch === '`') {
        inQuote = ch;
        continue;
      }
      if (ch === '[') depth++;
      else if (ch === ']') {
        depth--;
        if (depth === 0) {
          return extractQCalls(scriptText.slice(bracketStart + 1, k));
        }
      }
    }
    return [];
  };

  const bankSpecs: Array<{
    group: string;
    defaultUnit: TargetUnitCode | 'AUTO';
    levelForIndex: (idx: number) => MasteryLevel;
    tags: (unit: TargetUnitCode) => string[];
  }> = [
    {
      group: 'L1',
      defaultUnit: 'X-01',
      levelForIndex: (idx) => (idx < 3 ? 'FND' : 'APP'),
      tags: () => ['sifat-eksponen'],
    },
    {
      group: 'L2',
      defaultUnit: 'X-01',
      levelForIndex: (idx) => (idx < 3 ? 'FND' : 'APP'),
      tags: () => ['bentuk-akar'],
    },
    {
      group: 'L3',
      defaultUnit: 'X-01',
      levelForIndex: (idx) => (idx < 2 ? 'FND' : idx < 4 ? 'APP' : 'ADV'),
      tags: () => ['pertumbuhan-peluruhan'],
    },
    {
      group: 'L4',
      defaultUnit: 'X-02',
      levelForIndex: (idx) => (idx < 3 ? 'FND' : idx < 5 ? 'APP' : 'ADV'),
      tags: () => ['sifat-logaritma'],
    },
    {
      group: 'L5',
      defaultUnit: 'AUTO',
      levelForIndex: (idx) => (idx < 3 ? 'APP' : 'ADV'),
      tags: (unit) => (unit === 'X-02' ? ['persamaan-logaritma'] : ['persamaan-eksponen']),
    },
    {
      group: 'SM',
      defaultUnit: 'AUTO',
      levelForIndex: (idx) => (idx < 4 ? 'FND' : idx < 7 ? 'APP' : 'ADV'),
      tags: (unit) => (unit === 'X-02' ? ['logaritma'] : ['eksponen']),
    },
  ];

  for (const spec of bankSpecs) {
    const rawList = extractBankGroup(spec.group);
    rawList.forEach((raw, idx) => {
      const unitCode =
        spec.defaultUnit === 'AUTO'
          ? classifyEkspoLogUnit(`${raw.prompt} ${raw.explanation}`)
          : spec.defaultUnit;
      questions.push(
        buildEkspoLogQuestion({
          legacyRef: `ekspolog:q:${spec.group}-${idx + 1}`,
          unitCode,
          level: spec.levelForIndex(idx),
          tags: spec.tags(unitCode),
          raw,
          errors,
        }),
      );
    });
  }

  const kqList = extractKqObjects(scriptText);
  kqList.forEach((raw, idx) => {
    const unitCode = classifyEkspoLogUnit(`${raw.prompt} ${raw.explanation}`);
    questions.push(
      buildEkspoLogQuestion({
        legacyRef: `ekspolog:q:KQ-${idx + 1}`,
        unitCode,
        level: idx < 4 ? 'FND' : 'APP',
        tags: unitCode === 'X-02' ? ['konsep-logaritma'] : ['konsep-eksponen'],
        raw,
        errors,
      }),
    );
  });

  return {
    activities,
    questions,
    errors,
    widgetsEmbedded: [...widgetsEmbedded],
  };
}
