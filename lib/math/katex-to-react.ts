import katex from 'katex';
import { createElement, Fragment, type CSSProperties, type ReactNode } from 'react';

const ALLOWED_TAGS = new Set([
  'span',
  'br',
  'math',
  'semantics',
  'mrow',
  'msup',
  'msub',
  'msubsup',
  'mi',
  'mn',
  'mo',
  'mtext',
  'mspace',
  'msqrt',
  'mroot',
  'mfrac',
  'mtable',
  'mtr',
  'mtd',
  'mstyle',
  'mover',
  'munder',
  'munderover',
  'mpadded',
  'menclose',
  'mmultiscripts',
  'mprescripts',
  'none',
  'mphantom',
  'annotation',
  'svg',
  'path',
  'line',
  'rect',
  'circle',
  'g',
]);

const VOID_TAGS = new Set(['br']);

const ATTR_NAME_MAP: Record<string, string> = {
  class: 'className',
  for: 'htmlFor',
  tabindex: 'tabIndex',
  colspan: 'colSpan',
  rowspan: 'rowSpan',
  viewbox: 'viewBox',
  preserveaspectratio: 'preserveAspectRatio',
  'stroke-width': 'strokeWidth',
  'stroke-linecap': 'strokeLinecap',
  'stroke-linejoin': 'strokeLinejoin',
  'fill-rule': 'fillRule',
  'clip-rule': 'clipRule',
};

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
  minus: '−',
  times: '×',
  plusmn: '±',
};

function decodeHtmlEntities(raw: string): string {
  if (!raw.includes('&')) return raw;
  return raw.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (match, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const codePoint = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : match;
    }
    if (entity.startsWith('#')) {
      const codePoint = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : match;
    }
    return NAMED_ENTITIES[entity] ?? match;
  });
}

function cssPropToCamelCase(prop: string): string {
  const trimmed = prop.trim();
  if (trimmed.startsWith('--')) return trimmed;
  return trimmed.replace(/-([a-z])/g, (_, ch: string) => ch.toUpperCase());
}

function parseStyleString(rawStyle: string): CSSProperties | undefined {
  const styleObj: Record<string, string> = {};
  for (const decl of rawStyle.split(';')) {
    const colonIdx = decl.indexOf(':');
    if (colonIdx <= 0) continue;
    const rawProp = decl.slice(0, colonIdx).trim();
    const rawVal = decl.slice(colonIdx + 1).trim();
    if (!rawProp || !rawVal) continue;
    if (/url\s*\(|expression\s*\(/i.test(rawVal)) continue;
    styleObj[cssPropToCamelCase(rawProp)] = rawVal;
  }
  return Object.keys(styleObj).length > 0 ? (styleObj as CSSProperties) : undefined;
}

function parseAttributes(rawAttrs: string, keyValue: number): Record<string, unknown> {
  const props: Record<string, unknown> = { key: keyValue };
  const attrRegex =
    /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(rawAttrs)) !== null) {
    const rawName = match[1];
    if (!rawName) continue;
    const lowerName = rawName.toLowerCase();

    // Blokir event handler inline atau atribut berbahaya
    if (lowerName.startsWith('on') || lowerName === 'srcdoc') {
      continue;
    }

    const rawValue = match[2] ?? match[3] ?? match[4];
    const decodedValue = rawValue === undefined ? true : decodeHtmlEntities(rawValue);

    if (lowerName === 'style') {
      if (typeof decodedValue === 'string') {
        const parsedStyle = parseStyleString(decodedValue);
        if (parsedStyle) {
          props.style = parsedStyle;
        }
      }
      continue;
    }

    const reactPropName = ATTR_NAME_MAP[lowerName] ?? rawName;
    props[reactPropName] = decodedValue;
  }

  return props;
}

interface ElementFrame {
  tag: string;
  props: Record<string, unknown>;
  children: ReactNode[];
}

/**
 * Mengonversi HTML + MathML hasil `katex.renderToString` menjadi pohon elemen React
 * yang sinkron di SSR dan client tanpa memakai `dangerouslySetInnerHTML`.
 */
function katexMarkupToReact(markup: string): ReactNode {
  const rootChildren: ReactNode[] = [];
  const stack: ElementFrame[] = [];
  let keyCounter = 0;

  const appendChild = (node: ReactNode) => {
    const current = stack[stack.length - 1];
    if (current) {
      current.children.push(node);
    } else {
      rootChildren.push(node);
    }
  };

  let cursor = 0;
  while (cursor < markup.length) {
    const lt = markup.indexOf('<', cursor);
    if (lt === -1) {
      const trailing = markup.slice(cursor);
      if (trailing) {
        appendChild(decodeHtmlEntities(trailing));
      }
      break;
    }

    if (lt > cursor) {
      const textChunk = markup.slice(cursor, lt);
      if (textChunk) {
        appendChild(decodeHtmlEntities(textChunk));
      }
    }

    // Lewati komentar HTML jika ada
    if (markup.startsWith('<!--', lt)) {
      const commentEnd = markup.indexOf('-->', lt + 4);
      cursor = commentEnd === -1 ? markup.length : commentEnd + 3;
      continue;
    }

    const gt = markup.indexOf('>', lt + 1);
    if (gt === -1) {
      break;
    }

    const tagContent = markup.slice(lt + 1, gt).trim();
    cursor = gt + 1;
    if (!tagContent) continue;

    // Closing tag
    if (tagContent.startsWith('/')) {
      const closingName = tagContent.slice(1).trim().toLowerCase();
      for (let i = stack.length - 1; i >= 0; i--) {
        const candidate = stack[i];
        if (candidate && candidate.tag === closingName) {
          while (stack.length > i) {
            const frame = stack.pop();
            if (!frame) break;
            if (ALLOWED_TAGS.has(frame.tag)) {
              const el = createElement(frame.tag, frame.props, ...frame.children);
              appendChild(el);
            }
          }
          break;
        }
      }
      continue;
    }

    const selfClosing = tagContent.endsWith('/');
    const cleanBody = selfClosing ? tagContent.slice(0, -1).trim() : tagContent;
    const spaceIdx = cleanBody.search(/\s/);
    const rawTagName = spaceIdx === -1 ? cleanBody : cleanBody.slice(0, spaceIdx);
    const tagName = rawTagName.toLowerCase();
    const rawAttrs = spaceIdx === -1 ? '' : cleanBody.slice(spaceIdx + 1);

    const props = parseAttributes(rawAttrs, keyCounter++);

    if (selfClosing || VOID_TAGS.has(tagName)) {
      if (ALLOWED_TAGS.has(tagName)) {
        appendChild(createElement(tagName, props));
      }
    } else {
      stack.push({ tag: tagName, props, children: [] });
    }
  }

  // Tutup frame tersisa bila ada markup yang tidak seimbang
  while (stack.length > 0) {
    const frame = stack.pop();
    if (!frame) break;
    if (ALLOWED_TAGS.has(frame.tag)) {
      appendChild(createElement(frame.tag, frame.props, ...frame.children));
    }
  }

  if (rootChildren.length === 1) {
    return rootChildren[0];
  }
  return createElement(Fragment, null, ...rootChildren);
}

/**
 * Merender ekspresi LaTeX menjadi ReactNode secara sinkron menggunakan KaTeX.
 * Aman di Server Components maupun Client Components tanpa `dangerouslySetInnerHTML`.
 */
export function renderLatexToReact(
  normalizedLatex: string,
  displayMode: boolean,
): ReactNode | null {
  if (!normalizedLatex) return null;

  try {
    const markup = katex.renderToString(normalizedLatex, {
      displayMode,
      output: 'htmlAndMathml',
      throwOnError: true,
      strict: 'ignore',
      trust: false,
    });
    return katexMarkupToReact(markup);
  } catch {
    return null;
  }
}
