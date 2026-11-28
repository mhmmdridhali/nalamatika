import katex from 'katex';
import type { ContentBlock, ContentDocument, InlineNode } from './types.ts';

const LEADING_OPERATOR_CHARS = new Set(['=', '+', '-', '*', '/', ',', ';', ':', '(', '[', '$']);

const HTML_TAG_PATTERN =
  /<\/?(?:script|iframe|object|embed|svg|style|link|meta|img|a|div|span|p|br|hr|h[1-6]|ul|ol|li|table|thead|tbody|tr|td|th|strong|em|b|i|u|form|input|button|textarea|select|section|article|header|footer|nav|main|pre|code|blockquote|sup|sub|small|details|summary)\b[^>]*>/i;
const CLOSING_HTML_TAG_PATTERN = /<\/[a-zA-Z][a-zA-Z0-9-]*\s*>/;
const ATTR_HTML_TAG_PATTERN =
  /<[a-zA-Z][a-zA-Z0-9-]*\s+[a-zA-Z_:.-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)[^>]*>/;
const SCRIPT_URI_PATTERN = /(?:javascript|vbscript|data\s*:\s*text\/html)\s*:/i;
const INLINE_EVENT_PATTERN =
  /\bon(?:click|dblclick|load|error|mouseover|mouseenter|focus|blur|submit|change|input|keydown|keyup)\s*=/i;

const SUPERSCRIPT_MAP: Record<string, string> = {
  '⁰': '0',
  '¹': '1',
  '²': '2',
  '³': '3',
  '⁴': '4',
  '⁵': '5',
  '⁶': '6',
  '⁷': '7',
  '⁸': '8',
  '⁹': '9',
  '⁻': '-',
  '⁺': '+',
  ⁿ: 'n',
};

const SUBSCRIPT_MAP: Record<string, string> = {
  '₀': '0',
  '₁': '1',
  '₂': '2',
  '₃': '3',
  '₄': '4',
  '₅': '5',
  '₆': '6',
  '₇': '7',
  '₈': '8',
  '₉': '9',
};

export function containsRawHtmlOrScript(text: string): boolean {
  if (!text) return false;
  return (
    HTML_TAG_PATTERN.test(text) ||
    CLOSING_HTML_TAG_PATTERN.test(text) ||
    ATTR_HTML_TAG_PATTERN.test(text) ||
    SCRIPT_URI_PATTERN.test(text) ||
    INLINE_EVENT_PATTERN.test(text)
  );
}

export function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&times;/gi, '×')
    .replace(/&divide;/gi, '÷')
    .replace(/&minus;/gi, '−')
    .replace(/&plusmn;/gi, '±')
    .replace(/&le;/gi, '≤')
    .replace(/&ge;/gi, '≥')
    .replace(/&ne;/gi, '≠')
    .replace(/&deg;/gi, '°')
    .replace(/&sup2;/gi, '²')
    .replace(/&sup3;/gi, '³');
}

function readBalancedGroup(src: string, openIdx: number): [string, number] | null {
  if (src[openIdx] !== '{') return null;
  let depth = 0;
  for (let i = openIdx; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}' && --depth === 0) {
      return [src.slice(openIdx, i + 1), i + 1];
    }
  }
  return null;
}

/**
 * Menormalkan penulisan `{}^{b}\log` sesuai Spec.md 8.2 dan aturan `lib/math/latex.ts`.
 */
export function ensureEmptyGroupLogBase(raw: string): string {
  const src = raw.trim();
  if (!src) return '';

  let out = '';
  for (let i = 0; i < src.length;) {
    if (src[i] === '^') {
      const prev = out[out.length - 1];
      const alreadyHasEmptyGroup =
        out.endsWith('{}') && (out.length === 2 || out[out.length - 3] !== '\\');
      const isLeadingBoundary =
        out.length === 0 || /\s/.test(prev ?? '') || LEADING_OPERATOR_CHARS.has(prev ?? '');

      if (!alreadyHasEmptyGroup && isLeadingBoundary) {
        let baseToken: string | null = null;
        let nextIdx = i + 1;

        if (src[nextIdx] === '{') {
          const grp = readBalancedGroup(src, nextIdx);
          if (grp) {
            baseToken = grp[0];
            nextIdx = grp[1];
          }
        } else if (/[A-Za-z0-9]/.test(src[nextIdx] ?? '')) {
          baseToken = `{${src[nextIdx]}}`;
          nextIdx += 1;
        }

        if (baseToken) {
          const rest = src.slice(nextIdx);
          const logMatch = rest.match(/^\s*(\\log\b)/);
          if (logMatch) {
            out += `{}^{${baseToken.slice(1, -1)}}\\log`;
            i = nextIdx + logMatch[0].length;
            continue;
          }
        }
      }
    }

    out += src[i]!;
    i++;
  }

  return out;
}

function replaceUnicodePowers(text: string): string {
  let out = text.replace(/([⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺ⁿ]+)/g, (sup) => {
    const mapped = [...sup].map((ch) => SUPERSCRIPT_MAP[ch] ?? ch).join('');
    return `^{${mapped}}`;
  });
  out = out.replace(/([₀₁₂₃₄₅₆₇₈₉]+)/g, (sub) => {
    const mapped = [...sub].map((ch) => SUBSCRIPT_MAP[ch] ?? ch).join('');
    return `_{${mapped}}`;
  });
  return out;
}

/**
 * Menormalkan satu string rumus LaTeX (tanpa delimiter `$`).
 */
export function normalizeLatexFormula(raw: string): { latex: string; changed: boolean } {
  const original = raw.trim();
  let s = decodeHtmlEntities(original);

  // Unicode & operator umum
  s = replaceUnicodePowers(s);
  s = s
    .replace(/×/g, '\\times ')
    .replace(/[·⋅]/g, '\\cdot ')
    .replace(/÷/g, '\\div ')
    .replace(/−/g, '-')
    .replace(/≤/g, '\\le ')
    .replace(/≥/g, '\\ge ')
    .replace(/≠/g, '\\neq ')
    .replace(/≈/g, '\\approx ')
    .replace(/±/g, '\\pm ')
    .replace(/π/g, '\\pi ')
    .replace(/θ/g, '\\theta ')
    .replace(/α/g, '\\alpha ')
    .replace(/β/g, '\\beta ')
    .replace(/°/g, '^{\\circ}')
    .replace(/⟺|⇔/g, '\\iff ')
    .replace(/⟹|⇒/g, '\\implies ')
    .replace(/→/g, '\\to ')
    .replace(/∞/g, '\\infty ')
    .replace(/!=/g, '\\neq ')
    .replace(/<=/g, '\\le ')
    .replace(/>=/g, '\\ge ');

  // Akar Unicode mentah di dalam rumus
  s = s.replace(/√\(([^()]+)\)/g, '\\sqrt{$1}');
  s = s.replace(/√([A-Za-z0-9]+)/g, '\\sqrt{$1}');

  // Perkalian huruf 'x' eksplisit (mis. "2 x 3", "a x a", "(a+1) x 2") tanpa menyentuh variabel aljabar
  s = s.replace(/(\d+|\))\s+x\s+(?=\d|\\frac|\\sqrt|\()/g, '$1 \\times ');
  s = s.replace(/\b([a-wyzA-WYZ0-9])\s+x\s+\1\b/g, '$1 \\times $1');

  // Logaritma: ^a log b -> {}^{a}\log b dan \log_a(x) -> {}^{a}\log(x)
  s = s.replace(/\^\{([^{}]+)\}\s*(?:\\)?log\b/g, '{}^{$1}\\log');
  s = s.replace(/\^([A-Za-z0-9])\s*(?:\\)?log\b/g, '{}^{$1}\\log');
  s = s.replace(/\\log_\{([^{}]+)\}/g, '{}^{$1}\\log');
  s = s.replace(/\\log_([A-Za-z0-9])/g, '{}^{$1}\\log');

  s = ensureEmptyGroupLogBase(s);
  s = s.replace(/\s{2,}/g, ' ').trim();

  return {
    latex: s,
    changed: s !== original,
  };
}

export function validateLatexStrict(
  raw: string,
): { ok: true; normalized: string } | { ok: false; error: string } {
  const { latex: normalized } = normalizeLatexFormula(raw);
  if (!normalized) {
    return { ok: false, error: 'Rumus belum diisi.' };
  }
  if (containsRawHtmlOrScript(normalized)) {
    return { ok: false, error: 'Rumus mengandung pola HTML atau skrip yang tidak diizinkan.' };
  }

  try {
    katex.renderToString(normalized, {
      displayMode: false,
      output: 'htmlAndMathml',
      throwOnError: true,
      strict: 'ignore',
      trust: false,
    });
    return { ok: true, normalized };
  } catch {
    return {
      ok: false,
      error: `Rumus KaTeX gagal dirender: ${normalized}`,
    };
  }
}

/**
 * Mengonversi sintaks `fx()` dari `EkspoLog.html` menjadi LaTeX `$...$` standar.
 */
export function convertEkspoLogSyntaxToLatex(raw: string): { text: string; changed: boolean } {
  const original = raw;
  let s = decodeHtmlEntities(raw);

  // 1. Ubah <span class="lg"><sup>a</sup>log b</span> menjadi token sementara agar tidak bertumpuk <sup>
  s = s.replace(
    /<span\s+class=["']lg["']>\s*<sup>([\s\S]*?)<\/sup>\s*log\b([\s\S]*?)<\/span>/gi,
    (_m, base: string, arg: string) => {
      const cleanBase = base.replace(/<[^>]+>/g, '').trim();
      const cleanArg = convertEkspoLogInnerExpr(arg);
      return `@@NALALOG(${cleanBase}@@${cleanArg})@@`;
    },
  );

  // 2. Pre-rendered <span class="f"><i>num</i><b>den</b></span>
  s = s.replace(
    /<span\s+class=["']f["']>\s*<i>([\s\S]*?)<\/i>\s*<b>([\s\S]*?)<\/b>\s*<\/span>/gi,
    (_m, num: string, den: string) =>
      `\$\\frac{${convertEkspoLogInnerExpr(num)}}{${convertEkspoLogInnerExpr(den)}}\$`,
  );

  // 3. Pre-rendered <span class="sq">√<span class="rd">expr</span></span>
  s = s.replace(
    /<span\s+class=["']sq["']>\s*√\s*<span\s+class=["']rd["']>([\s\S]*?)<\/span>\s*<\/span>/gi,
    (_m, inner: string) => `\$\\sqrt{${convertEkspoLogInnerExpr(inner)}}\$`,
  );

  // 4. Konversi <sup>, <sub>, {a|b}, √(...)
  s = convertInlineEkspoLogFragments(s);

  // 5. Pulihkan token @@NALALOG(...)@@ sesuai posisinya (di dalam atau di luar $...$)
  s = transformOutsideMathDelimiters(s, (plain) =>
    plain.replace(/@@NALALOG\(([^@]+)@@([^)]*)\)@@/g, (_m, base: string, arg: string) =>
      `\${}^{${base}}\\log ${arg}\$`.replace(/\s+\$/, '$'),
    ),
  );
  s = s.replace(/@@NALALOG\(([^@]+)@@([^)]*)\)@@/g, (_m, base: string, arg: string) =>
    `{}^{${base}}\\log ${arg}`.trim(),
  );

  return {
    text: s,
    changed: s !== original,
  };
}

function convertEkspoLogInnerExpr(rawInner: string): string {
  let inner = rawInner
    .replace(/@@NALALOG\(([^@]+)@@([^)]*)\)@@/g, (_m, b: string, a: string) =>
      `{}^{${b}}\\log ${a}`.trim(),
    )
    .replace(
      /<span\s+class=["']lg["']>\s*<sup>([\s\S]*?)<\/sup>\s*log\b([\s\S]*?)<\/span>/gi,
      (_m, b, a) =>
        `{}^{${String(b)
          .replace(/<[^>]+>/g, '')
          .trim()}}\\log ${convertEkspoLogInnerExpr(String(a))}`,
    )
    .replace(
      /<sup>([\s\S]*?)<\/sup>/gi,
      (_m, sup) =>
        `^{${String(sup)
          .replace(/<[^>]+>/g, '')
          .trim()}}`,
    )
    .replace(
      /<sub>([\s\S]*?)<\/sub>/gi,
      (_m, sub) =>
        `_{${String(sub)
          .replace(/<[^>]+>/g, '')
          .trim()}}`,
    )
    .replace(/\$/g, '')
    .replace(/<[^>]+>/g, '');

  // Pecahan {a|b} berulang (termasuk nested 1-2 tingkat)
  for (let pass = 0; pass < 3; pass++) {
    const next = inner.replace(/\{([^{}|]+)\|([^{}|]+)\}/g, '\\frac{$1}{$2}');
    if (next === inner) break;
    inner = next;
  }

  inner = inner.replace(/√\(([^()]+)\)/g, '\\sqrt{$1}').replace(/√(\d+|[A-Za-z])/g, '\\sqrt{$1}');

  return normalizeLatexFormula(inner).latex;
}

function transformOutsideMathDelimiters(
  input: string,
  fn: (plainSegment: string) => string,
): string {
  const parts: string[] = [];
  let i = 0;
  while (i < input.length) {
    const dollarIdx = input.indexOf('$', i);
    if (dollarIdx === -1) {
      parts.push(fn(input.slice(i)));
      break;
    }
    if (dollarIdx > i) {
      parts.push(fn(input.slice(i, dollarIdx)));
    }
    if (input[dollarIdx + 1] === '$') {
      const close = input.indexOf('$$', dollarIdx + 2);
      if (close !== -1) {
        parts.push(input.slice(dollarIdx, close + 2));
        i = close + 2;
        continue;
      }
    }
    let close = dollarIdx + 1;
    while (close < input.length) {
      if (input[close] === '$' && input[close - 1] !== '\\') break;
      close++;
    }
    if (close < input.length) {
      parts.push(input.slice(dollarIdx, close + 1));
      i = close + 1;
      continue;
    }
    parts.push(fn(input.slice(dollarIdx)));
    break;
  }
  return parts.join('');
}

function convertInlineEkspoLogFragments(input: string): string {
  let s = input;

  // 1. Konversi <sup>/<sub> yang menempel pada basis dengan mengonversi isi dalamnya via convertEkspoLogInnerExpr
  s = s.replace(
    /(\([A-Za-z0-9+\-−*/\s]+\)|[A-Za-z0-9]+)\s*<sup>([\s\S]*?)<\/sup>/g,
    (_m, base: string, sup: string) => {
      const cleanBase = convertEkspoLogInnerExpr(base.trim());
      const cleanSup = convertEkspoLogInnerExpr(sup.trim());
      return `$${cleanBase}^{${cleanSup}}$`;
    },
  );
  s = s.replace(/<sup>([\s\S]*?)<\/sup>/g, (_m, sup: string) => {
    const cleanSup = convertEkspoLogInnerExpr(sup.trim());
    return `$^{${cleanSup}}$`;
  });
  s = s.replace(/([A-Za-z0-9]+)\s*<sub>([\s\S]*?)<\/sub>/g, (_m, base: string, sub: string) => {
    const cleanBase = base.trim();
    const cleanSub = convertEkspoLogInnerExpr(sub.trim());
    return `$${cleanBase}_{${cleanSub}}$`;
  });
  s = s.replace(/<sub>([\s\S]*?)<\/sub>/g, (_m, sub: string) => {
    const cleanSub = convertEkspoLogInnerExpr(sub.trim());
    return `$_{${cleanSub}}$`;
  });

  // 2. Konversi {num|den} dan √(...) terlebih dahulu untuk bagian di luar $...$
  // (tanpa merusak $ yang sudah terbentuk dari <sup>)
  s = s.replace(
    /√\(([^()<>]+)\)/g,
    (_m, inner: string) => `$\\sqrt{${convertEkspoLogInnerExpr(inner)}}$`,
  );
  s = transformOutsideMathDelimiters(s, (plain) => {
    let out = plain.replace(/\{([^{}|<>]+)\|([^{}|<>]+)\}/g, (_m, num: string, den: string) => {
      const latex = `\\frac{${convertEkspoLogInnerExpr(num)}}{${convertEkspoLogInnerExpr(den)}}`;
      return `$${latex}$`;
    });
    out = out.replace(/√(\d+)/g, (_m, num: string) => `$\\sqrt{${num}}$`);
    return out;
  });

  // 3. Gabungkan segmen math yang menempel langsung seperti $a$$^{2}$ menjadi $a^{2}$
  s = s.replace(/\$\$/g, '');
  return s;
}

/**
 * Menormalkan notasi Unicode di teks biasa (di luar `$...$`) seperti `30°`, `√3`, `≤`, `≥`, `x²`
 * menjadi `$...$` baku agar konsisten di KaTeX (Spec.md 11.3 #4).
 */
export function normalizeUnicodeMathInPlainText(input: string): {
  text: string;
  normalized: boolean;
} {
  let changed = false;
  const parts: string[] = [];
  let i = 0;

  while (i < input.length) {
    const dollarIdx = input.indexOf('$', i);
    if (dollarIdx === -1) {
      const res = transformPlainSegment(input.slice(i));
      if (res.changed) changed = true;
      parts.push(res.text);
      break;
    }

    if (dollarIdx > i) {
      const res = transformPlainSegment(input.slice(i, dollarIdx));
      if (res.changed) changed = true;
      parts.push(res.text);
    }

    if (input[dollarIdx + 1] === '$') {
      const close = input.indexOf('$$', dollarIdx + 2);
      if (close !== -1) {
        const inner = input.slice(dollarIdx + 2, close);
        const norm = normalizeLatexFormula(inner);
        if (norm.changed) changed = true;
        parts.push(`$$${norm.latex}$$`);
        i = close + 2;
        continue;
      }
    }

    let close = dollarIdx + 1;
    while (close < input.length) {
      if (input[close] === '$' && input[close - 1] !== '\\') break;
      close++;
    }
    if (close < input.length) {
      const inner = input.slice(dollarIdx + 1, close);
      const norm = normalizeLatexFormula(inner);
      if (norm.changed) changed = true;
      parts.push(`$${norm.latex}$`);
      i = close + 1;
      continue;
    }

    const res = transformPlainSegment(input.slice(dollarIdx));
    if (res.changed) changed = true;
    parts.push(res.text);
    break;
  }

  return {
    text: parts.join(''),
    normalized: changed,
  };
}

function transformPlainSegment(segment: string): { text: string; changed: boolean } {
  let s = segment;

  // 30° atau 45,5° -> $30^{\circ}$
  s = s.replace(
    /(\d+(?:[.,]\d+)?)\s*°/g,
    (_m, deg: string) => `$${deg.replace(',', '.')}^{\\circ}$`,
  );
  // √(expr) atau √3 -> $\sqrt{3}$
  s = s.replace(
    /√\(([^()]+)\)/g,
    (_m, inner: string) => `$\\sqrt{${normalizeLatexFormula(inner).latex}}$`,
  );
  s = s.replace(/√(\d+|[A-Za-z])/g, (_m, atom: string) => `$\\sqrt{${atom}}$`);
  // Pangkat Unicode menempel ke huruf/angka (kecuali satuan cm², m², km² biar tetap terbaca alami atau ubah ke math)
  s = s.replace(/([A-Za-z0-9)])([⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+)/g, (_m, base: string, sup: string) => {
    const mapped = [...sup].map((ch) => SUPERSCRIPT_MAP[ch] ?? ch).join('');
    return `$${base}^{${mapped}}$`;
  });
  // Simbol tunggal Unicode matematika di luar math
  s = s
    .replace(/≤/g, '$\\le$')
    .replace(/≥/g, '$\\ge$')
    .replace(/≠/g, '$\\neq$')
    .replace(/≈/g, '$\\approx$')
    .replace(/±/g, '$\\pm$')
    .replace(/π/g, '$\\pi$')
    .replace(/θ/g, '$\\theta$')
    .replace(/α/g, '$\\alpha$')
    .replace(/β/g, '$\\beta$')
    .replace(/∞/g, '$\\infty$')
    .replace(/×/g, '$\\times$')
    .replace(/÷/g, '$\\div$')
    .replace(/⟺|⇔/g, '$\\iff$')
    .replace(/⟹|⇒/g, '$\\implies$');

  return { text: s, changed: s !== segment };
}

function stripResidualHtml(text: string): { clean: string; stripped: boolean } {
  const decoded = decodeHtmlEntities(text);
  const withoutScripts = decoded
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '');
  const withoutTags = withoutScripts.replace(/<\/?[a-zA-Z][^>]*>/g, '');
  const collapsed = withoutTags.replace(/\s+/g, ' ');
  return {
    clean: collapsed,
    stripped: withoutTags !== decoded || withoutScripts !== decoded,
  };
}

function pushInlineTextRuns(
  target: InlineNode[],
  rawHtmlFragment: string,
  bold: boolean,
  italic: boolean,
): { stripped: boolean } {
  // Pisahkan tag inline b/strong/i/em secara berurutan (sederhana dan aman)
  let stripped = false;
  const tagRegex = /<(\/?)(strong|b|em|i)\b[^>]*>/gi;
  let lastIdx = 0;
  let curBold = bold;
  let curItalic = italic;
  let match: RegExpExecArray | null;

  while ((match = tagRegex.exec(rawHtmlFragment)) !== null) {
    if (match.index > lastIdx) {
      const piece = rawHtmlFragment.slice(lastIdx, match.index);
      const res = stripResidualHtml(piece);
      if (res.stripped) stripped = true;
      if (res.clean) {
        appendInlineTextNode(target, res.clean, curBold, curItalic);
      }
    }

    const isClose = match[1] === '/';
    const tag = match[2]!.toLowerCase();
    if (tag === 'strong' || tag === 'b') {
      curBold = !isClose;
    } else {
      curItalic = !isClose;
    }
    lastIdx = match.index + match[0].length;
  }

  if (lastIdx < rawHtmlFragment.length) {
    const piece = rawHtmlFragment.slice(lastIdx);
    const res = stripResidualHtml(piece);
    if (res.stripped) stripped = true;
    if (res.clean) {
      appendInlineTextNode(target, res.clean, curBold, curItalic);
    }
  }

  return { stripped };
}

function appendInlineTextNode(target: InlineNode[], text: string, bold: boolean, italic: boolean) {
  if (!text) return;
  const prev = target[target.length - 1];
  if (
    prev &&
    prev.type === 'text' &&
    Boolean(prev.bold) === bold &&
    Boolean(prev.italic) === italic
  ) {
    prev.text += text;
    return;
  }
  const node: InlineNode = { type: 'text', text };
  if (bold) node.bold = true;
  if (italic) node.italic = true;
  target.push(node);
}

/**
 * Mengurai string HTML inline (berisi `$...$`, `<b>`, `<strong>`, `<i>`, `<em>`, atau tag sisa)
 * menjadi `InlineNode[]` bebas HTML mentah dan tervalidasi KaTeX.
 */
export function parseInlineHtmlWithMath(rawInput: string): {
  nodes: InlineNode[];
  latexErrors: string[];
  notationChanged: boolean;
  strippedHtml: boolean;
} {
  const pre = rawInput
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, ' ');

  const { text: unicodeNormalized, normalized } = normalizeUnicodeMathInPlainText(pre);
  const nodes: InlineNode[] = [];
  const latexErrors: string[] = [];
  let notationChanged = normalized;
  let strippedHtml = pre !== rawInput;

  let cursor = 0;
  while (cursor < unicodeNormalized.length) {
    const dollarIdx = unicodeNormalized.indexOf('$', cursor);
    if (dollarIdx === -1) {
      const res = pushInlineTextRuns(nodes, unicodeNormalized.slice(cursor), false, false);
      if (res.stripped) strippedHtml = true;
      break;
    }

    if (dollarIdx > 0 && unicodeNormalized[dollarIdx - 1] === '\\') {
      const res = pushInlineTextRuns(
        nodes,
        unicodeNormalized.slice(cursor, dollarIdx - 1) + '$',
        false,
        false,
      );
      if (res.stripped) strippedHtml = true;
      cursor = dollarIdx + 1;
      continue;
    }

    if (dollarIdx > cursor) {
      const res = pushInlineTextRuns(
        nodes,
        unicodeNormalized.slice(cursor, dollarIdx),
        false,
        false,
      );
      if (res.stripped) strippedHtml = true;
    }

    const isDouble = unicodeNormalized[dollarIdx + 1] === '$';
    let closeIdx = -1;
    if (isDouble) {
      closeIdx = unicodeNormalized.indexOf('$$', dollarIdx + 2);
    } else {
      let probe = dollarIdx + 1;
      while (probe < unicodeNormalized.length) {
        if (unicodeNormalized[probe] === '$' && unicodeNormalized[probe - 1] !== '\\') {
          closeIdx = probe;
          break;
        }
        probe++;
      }
    }

    if (closeIdx === -1) {
      const res = pushInlineTextRuns(nodes, unicodeNormalized.slice(dollarIdx), false, false);
      if (res.stripped) strippedHtml = true;
      break;
    }

    const rawFormula = unicodeNormalized
      .slice(dollarIdx + (isDouble ? 2 : 1), closeIdx)
      .replace(/<\/?[a-zA-Z][^>]*>/g, '');
    const norm = normalizeLatexFormula(rawFormula);
    if (norm.changed) notationChanged = true;

    const checked = validateLatexStrict(norm.latex);
    if (!checked.ok) {
      latexErrors.push(checked.error);
      appendInlineTextNode(nodes, rawFormula, false, false);
    } else {
      nodes.push({ type: 'math', latex: checked.normalized });
    }

    cursor = closeIdx + (isDouble ? 2 : 1);
  }

  // Rapikan spasi ujung tanpa mengosongkan node valid
  const trimmedNodes = nodes.filter((n) => (n.type === 'text' ? n.text.length > 0 : true));
  if (trimmedNodes.length === 0) {
    trimmedNodes.push({ type: 'text', text: '' });
  }

  return {
    nodes: trimmedNodes,
    latexErrors,
    notationChanged,
    strippedHtml,
  };
}

function splitBrLines(fragment: string): string[] {
  return fragment
    .split(/<br\s*\/?>/gi)
    .map((line) => line.trim())
    .filter(Boolean);
}

/**
 * Mengonversi HTML materi/soal/pembahasan menjadi `ContentDocument` skema JSON v1.
 * Membuang seluruh gaya inline, `<script>`, `<style>`, dan HTML mentah.
 */
export function htmlToContentDocument(rawHtml: string): {
  document: ContentDocument;
  latexErrors: string[];
  notationChanged: boolean;
  strippedHtml: boolean;
} {
  const latexErrors: string[] = [];
  let notationChanged = false;
  let strippedHtml = false;

  const cleaned = rawHtml
    .replace(/\r\n/g, '\n')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .trim();

  if (cleaned !== rawHtml.trim()) {
    strippedHtml = true;
  }

  const blocks: ContentBlock[] = [];
  const blockRegex = /<(h[2-4]|p|ul|ol)\b[^>]*>([\s\S]*?)<\/\1>|(\$\$[\s\S]*?\$\$)/gi;

  let cursor = 0;
  let match: RegExpExecArray | null;

  const pushLinesAsParagraphs = (rawChunk: string) => {
    const lines = splitBrLines(rawChunk);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (trimmed.startsWith('$$') && trimmed.endsWith('$$') && trimmed.length > 4) {
        const rawLatex = trimmed.slice(2, -2);
        const norm = normalizeLatexFormula(rawLatex);
        if (norm.changed) notationChanged = true;
        const checked = validateLatexStrict(norm.latex);
        if (!checked.ok) {
          latexErrors.push(checked.error);
        } else {
          blocks.push({ type: 'math_block', latex: checked.normalized });
          continue;
        }
      }

      const inlineRes = parseInlineHtmlWithMath(trimmed);
      latexErrors.push(...inlineRes.latexErrors);
      if (inlineRes.notationChanged) notationChanged = true;
      if (inlineRes.strippedHtml) strippedHtml = true;
      if (inlineRes.nodes.some((n) => n.type === 'math' || n.text.trim().length > 0)) {
        blocks.push({ type: 'paragraph', children: inlineRes.nodes });
      }
    }
  };

  while ((match = blockRegex.exec(cleaned)) !== null) {
    if (match.index > cursor) {
      pushLinesAsParagraphs(cleaned.slice(cursor, match.index));
    }

    if (match[3]) {
      // Standalone $$...$$ block
      const rawLatex = match[3].slice(2, -2);
      const norm = normalizeLatexFormula(rawLatex);
      if (norm.changed) notationChanged = true;
      const checked = validateLatexStrict(norm.latex);
      if (!checked.ok) {
        latexErrors.push(checked.error);
      } else {
        blocks.push({ type: 'math_block', latex: checked.normalized });
      }
    } else if (match[1]) {
      const tag = match[1].toLowerCase();
      const inner = match[2] ?? '';

      if (tag === 'h2' || tag === 'h3' || tag === 'h4') {
        const headingPlain = stripResidualHtml(inner).clean.trim();
        if (headingPlain) {
          blocks.push({
            type: 'heading',
            level: tag === 'h2' ? 2 : 3,
            text: headingPlain.slice(0, 240),
          });
        }
      } else if (tag === 'ul' || tag === 'ol') {
        const items: InlineNode[][] = [];
        const liRegex = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;
        let liMatch: RegExpExecArray | null;
        while ((liMatch = liRegex.exec(inner)) !== null) {
          const itemRes = parseInlineHtmlWithMath(liMatch[1] ?? '');
          latexErrors.push(...itemRes.latexErrors);
          if (itemRes.notationChanged) notationChanged = true;
          if (itemRes.strippedHtml) strippedHtml = true;
          if (itemRes.nodes.some((n) => n.type === 'math' || n.text.trim().length > 0)) {
            items.push(itemRes.nodes);
          }
        }
        if (items.length > 0) {
          blocks.push({
            type: 'list',
            style: tag === 'ol' ? 'ordered' : 'bullet',
            items,
          });
        }
      } else if (tag === 'p') {
        const trimmedInner = inner.trim();
        if (
          trimmedInner.startsWith('$$') &&
          trimmedInner.endsWith('$$') &&
          trimmedInner.indexOf('$$', 2) === trimmedInner.length - 2
        ) {
          const rawLatex = trimmedInner.slice(2, -2);
          const norm = normalizeLatexFormula(rawLatex);
          if (norm.changed) notationChanged = true;
          const checked = validateLatexStrict(norm.latex);
          if (!checked.ok) {
            latexErrors.push(checked.error);
          } else {
            blocks.push({ type: 'math_block', latex: checked.normalized });
          }
        } else {
          pushLinesAsParagraphs(inner);
        }
      }
    }

    cursor = match.index + match[0].length;
  }

  if (cursor < cleaned.length) {
    pushLinesAsParagraphs(cleaned.slice(cursor));
  }

  return {
    document: { version: 1, blocks },
    latexErrors,
    notationChanged,
    strippedHtml,
  };
}
