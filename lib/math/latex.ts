import katex from 'katex';

const LEADING_OPERATOR_CHARS = new Set(['=', '+', '-', '*', '/', ',', ';', ':', '(', '[', '$']);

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
 * Menormalkan notasi LaTeX agar logaritma berbasis superskrip depan
 * selalu diawali grup kosong `{}^{b}\log` sesuai Spec.md 8.2.
 */
export function normalizeLatexNotation(raw: string): string {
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

const HTML_TAG_PATTERN =
  /<\/?(?:script|iframe|object|embed|svg|style|link|meta|img|a|div|span|p|br|hr|h[1-6]|ul|ol|li|table|thead|tbody|tr|td|th|strong|em|b|i|u|form|input|button|textarea|select|section|article|header|footer|nav|main|pre|code|blockquote)\b[^>]*>/i;
const CLOSING_HTML_TAG_PATTERN = /<\/[a-zA-Z][a-zA-Z0-9-]*\s*>/;
const ATTR_HTML_TAG_PATTERN =
  /<[a-zA-Z][a-zA-Z0-9-]*\s+[a-zA-Z_:.-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)[^>]*>/;
const SCRIPT_URI_PATTERN = /(?:javascript|vbscript|data\s*:\s*text\/html)\s*:/i;
const INLINE_EVENT_PATTERN =
  /\bon(?:click|dblclick|load|error|mouseover|mouseenter|focus|blur|submit|change|input|keydown|keyup)\s*=/i;

/**
 * Mendeteksi HTML mentah, tag skrip, atribut event inline, atau skema URI berbahaya.
 */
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

export type LatexValidationResult = { ok: true; normalized: string } | { ok: false; error: string };

/**
 * Memvalidasi sintaks rumus LaTeX menggunakan KaTeX (tanpa trust, throwOnError).
 */
export function validateLatex(raw: string): LatexValidationResult {
  const normalized = normalizeLatexNotation(raw);
  if (!normalized) {
    return {
      ok: false,
      error: 'Rumus belum diisi.',
    };
  }

  if (containsRawHtmlOrScript(normalized)) {
    return {
      ok: false,
      error: 'Rumus mengandung pola HTML atau skrip yang tidak diizinkan.',
    };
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
      error: 'Rumus belum bisa ditampilkan. Periksa tanda kurung pada rumus ini.',
    };
  }
}
