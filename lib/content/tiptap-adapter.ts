import type { JSONContent } from '@tiptap/react';
import {
  CONTENT_SCHEMA_VERSION,
  contentDocumentSchema,
  inlineNodeSchema,
  type CalloutVariant,
  type ContentBlock,
  type ContentDocument,
  type InlineNode,
} from '@/lib/content/schema';
import { containsRawHtmlOrScript, normalizeLatexNotation } from '@/lib/math/latex';

function sanitizePlainText(raw: string): string {
  if (containsRawHtmlOrScript(raw)) {
    throw new Error('Konten tidak boleh mengandung tag HTML atau skrip.');
  }
  return raw;
}

function inlineNodesToTipTapContent(nodes: InlineNode[]): JSONContent[] {
  const out: JSONContent[] = [];
  for (const node of nodes) {
    if (node.type === 'math') {
      out.push({
        type: 'inlineMath',
        attrs: { latex: normalizeLatexNotation(node.latex) },
      });
      continue;
    }

    if (!node.text) continue;
    const marks: Array<{ type: string }> = [];
    if (node.bold) marks.push({ type: 'bold' });
    if (node.italic) marks.push({ type: 'italic' });

    out.push(
      marks.length > 0
        ? { type: 'text', text: node.text, marks }
        : { type: 'text', text: node.text },
    );
  }
  return out;
}

function tipTapContentToInlineNodes(content?: JSONContent[]): InlineNode[] {
  if (!Array.isArray(content)) return [];
  const rawNodes: InlineNode[] = [];

  for (const node of content) {
    if (node.type === 'text' && typeof node.text === 'string') {
      const text = sanitizePlainText(node.text);
      if (!text) continue;
      const marks = Array.isArray(node.marks) ? node.marks : [];
      const bold = marks.some((m: { type?: string }) => m.type === 'bold');
      const italic = marks.some((m: { type?: string }) => m.type === 'italic');
      rawNodes.push({
        type: 'text',
        text,
        ...(bold ? { bold: true } : {}),
        ...(italic ? { italic: true } : {}),
      });
    } else if (node.type === 'inlineMath') {
      const rawLatex = typeof node.attrs?.latex === 'string' ? node.attrs.latex : '';
      const normalized = normalizeLatexNotation(sanitizePlainText(rawLatex));
      if (normalized) {
        rawNodes.push({ type: 'math', latex: normalized });
      }
    } else if (node.type === 'hardBreak') {
      rawNodes.push({ type: 'text', text: ' ' });
    }
  }

  // Merge adjacent plain text nodes with identical bold/italic flags
  const merged: InlineNode[] = [];
  for (const node of rawNodes) {
    const prev = merged[merged.length - 1];
    if (
      prev &&
      prev.type === 'text' &&
      node.type === 'text' &&
      Boolean(prev.bold) === Boolean(node.bold) &&
      Boolean(prev.italic) === Boolean(node.italic)
    ) {
      prev.text += node.text;
    } else {
      merged.push(node);
    }
  }

  return merged;
}

function normalizeInlineArray(raw: unknown): InlineNode[] {
  if (!Array.isArray(raw)) return [];
  const valid: InlineNode[] = [];
  for (const item of raw) {
    const parsed = inlineNodeSchema.safeParse(item);
    if (parsed.success) {
      if (parsed.data.type === 'text' && parsed.data.text === '') continue;
      valid.push(parsed.data);
    }
  }
  return valid;
}

/**
 * Mengonversi ContentDocument skema 9.1 ke dokumen JSON TipTap.
 */
export function contentDocumentToTipTapDoc(document: ContentDocument): JSONContent {
  const blocks = document.blocks.map((block): JSONContent => {
    switch (block.type) {
      case 'heading':
        return {
          type: 'heading',
          attrs: { level: block.level },
          content: [{ type: 'text', text: block.text }],
        };

      case 'paragraph':
        return {
          type: 'paragraph',
          content: inlineNodesToTipTapContent(block.children),
        };

      case 'list':
        return {
          type: block.style === 'ordered' ? 'orderedList' : 'bulletList',
          content: block.items.map((item) => ({
            type: 'listItem',
            content: [
              {
                type: 'paragraph',
                content: inlineNodesToTipTapContent(item),
              },
            ],
          })),
        };

      case 'math_block':
        return {
          type: 'mathBlock',
          attrs: {
            latex: normalizeLatexNotation(block.latex),
            caption: block.caption ?? null,
            alt: block.alt ?? null,
          },
        };

      case 'image':
        return {
          type: 'imageBlock',
          attrs: {
            asset_id: block.asset_id,
            alt: block.alt,
            caption: block.caption ?? null,
          },
        };

      case 'callout':
        return {
          type: 'calloutBlock',
          attrs: {
            variant: block.variant,
            title: block.title ?? null,
            content: block.content,
          },
        };

      case 'example':
        return {
          type: 'exampleBlock',
          attrs: {
            title: block.title,
            problem: block.problem ?? null,
            steps: block.steps,
            common_mistake: block.common_mistake ?? null,
          },
        };

      case 'table':
        return {
          type: 'tableBlock',
          attrs: {
            caption: block.caption ?? null,
            headers: block.headers,
            rows: block.rows,
          },
        };

      case 'widget':
        return {
          type: 'widgetBlock',
          attrs: {
            widget_key: block.widget_key,
            params: block.params ?? null,
          },
        };

      case 'divider':
        return { type: 'horizontalRule' };
    }
  });

  return {
    type: 'doc',
    content: blocks.length > 0 ? blocks : [{ type: 'paragraph' }],
  };
}

/**
 * Mengonversi dokumen JSON TipTap kembali ke ContentDocument skema 9.1 yang tervalidasi ketat.
 */
export function tipTapDocToContentDocument(doc: JSONContent): ContentDocument {
  const rawNodes = Array.isArray(doc.content) ? doc.content : [];
  const blocks: ContentBlock[] = [];

  for (const node of rawNodes) {
    switch (node.type) {
      case 'heading': {
        const level = node.attrs?.level === 2 ? 2 : 3;
        const inline = tipTapContentToInlineNodes(node.content);
        const text = inline
          .map((n) => (n.type === 'text' ? n.text : n.latex))
          .join('')
          .trim();
        if (text) {
          blocks.push({
            type: 'heading',
            level,
            text: sanitizePlainText(text),
          });
        }
        break;
      }

      case 'paragraph': {
        const children = tipTapContentToInlineNodes(node.content);
        const hasVisibleContent = children.some(
          (c) => c.type === 'math' || (c.type === 'text' && c.text.trim().length > 0),
        );
        if (hasVisibleContent) {
          blocks.push({
            type: 'paragraph',
            children,
          });
        }
        break;
      }

      case 'bulletList':
      case 'orderedList': {
        const style = node.type === 'orderedList' ? 'ordered' : 'bullet';
        const listItems = Array.isArray(node.content) ? node.content : [];
        const items: InlineNode[][] = [];

        for (const li of listItems) {
          if (li.type !== 'listItem') continue;
          const innerBlocks = Array.isArray(li.content) ? li.content : [];
          const collected: InlineNode[] = [];
          for (const inner of innerBlocks) {
            if (inner.type === 'paragraph' || inner.type === 'heading') {
              const part = tipTapContentToInlineNodes(inner.content);
              if (collected.length > 0 && part.length > 0) {
                collected.push({ type: 'text', text: ' ' });
              }
              collected.push(...part);
            }
          }
          if (
            collected.some(
              (c) => c.type === 'math' || (c.type === 'text' && c.text.trim().length > 0),
            )
          ) {
            items.push(collected);
          }
        }

        if (items.length > 0) {
          blocks.push({ type: 'list', style, items });
        }
        break;
      }

      case 'horizontalRule':
        blocks.push({ type: 'divider' });
        break;

      case 'mathBlock': {
        const latex = normalizeLatexNotation(
          sanitizePlainText(typeof node.attrs?.latex === 'string' ? node.attrs.latex : ''),
        );
        if (!latex) break;
        const caption =
          typeof node.attrs?.caption === 'string' && node.attrs.caption.trim()
            ? sanitizePlainText(node.attrs.caption.trim())
            : undefined;
        const alt =
          typeof node.attrs?.alt === 'string' && node.attrs.alt.trim()
            ? sanitizePlainText(node.attrs.alt.trim())
            : undefined;
        blocks.push({
          type: 'math_block',
          latex,
          ...(caption ? { caption } : {}),
          ...(alt ? { alt } : {}),
        });
        break;
      }

      case 'imageBlock': {
        const assetId = typeof node.attrs?.asset_id === 'string' ? node.attrs.asset_id.trim() : '';
        const alt = sanitizePlainText(
          typeof node.attrs?.alt === 'string' ? node.attrs.alt.trim() : '',
        );
        if (!assetId || !alt) break;
        const caption =
          typeof node.attrs?.caption === 'string' && node.attrs.caption.trim()
            ? sanitizePlainText(node.attrs.caption.trim())
            : undefined;
        blocks.push({
          type: 'image',
          asset_id: assetId,
          alt,
          ...(caption ? { caption } : {}),
        });
        break;
      }

      case 'calloutBlock': {
        const variantRaw = node.attrs?.variant;
        const variant: CalloutVariant =
          variantRaw === 'important' || variantRaw === 'warning' ? variantRaw : 'tip';
        const title =
          typeof node.attrs?.title === 'string' && node.attrs.title.trim()
            ? sanitizePlainText(node.attrs.title.trim())
            : undefined;
        const rawParagraphs = Array.isArray(node.attrs?.content) ? node.attrs.content : [];
        const content = rawParagraphs
          .map((p: unknown) => normalizeInlineArray(p))
          .filter((arr: InlineNode[]) => arr.length > 0);
        if (content.length > 0) {
          blocks.push({
            type: 'callout',
            variant,
            ...(title ? { title } : {}),
            content,
          });
        }
        break;
      }

      case 'exampleBlock': {
        const title = sanitizePlainText(
          typeof node.attrs?.title === 'string' && node.attrs.title.trim()
            ? node.attrs.title.trim()
            : 'Contoh terbimbing',
        );
        const problemRaw = normalizeInlineArray(node.attrs?.problem);
        const rawSteps = Array.isArray(node.attrs?.steps) ? node.attrs.steps : [];
        const steps = rawSteps
          .map((s: unknown) => {
            if (!s || typeof s !== 'object') return null;
            const rec = s as { content?: unknown; reason?: unknown };
            const content = normalizeInlineArray(rec.content);
            if (content.length === 0) return null;
            const reason =
              typeof rec.reason === 'string' && rec.reason.trim()
                ? sanitizePlainText(rec.reason.trim())
                : undefined;
            return {
              content,
              ...(reason ? { reason } : {}),
            };
          })
          .filter(
            (
              s: { content: InlineNode[]; reason?: string } | null,
            ): s is {
              content: InlineNode[];
              reason?: string;
            } => s !== null,
          );

        if (steps.length === 0) break;

        let commonMistake: { wrong: InlineNode[]; fix: InlineNode[] } | undefined;
        if (node.attrs?.common_mistake && typeof node.attrs.common_mistake === 'object') {
          const cm = node.attrs.common_mistake as { wrong?: unknown; fix?: unknown };
          const wrong = normalizeInlineArray(cm.wrong);
          const fix = normalizeInlineArray(cm.fix);
          if (wrong.length > 0 && fix.length > 0) {
            commonMistake = { wrong, fix };
          }
        }

        blocks.push({
          type: 'example',
          title,
          ...(problemRaw.length > 0 ? { problem: problemRaw } : {}),
          steps,
          ...(commonMistake ? { common_mistake: commonMistake } : {}),
        });
        break;
      }

      case 'tableBlock': {
        const caption =
          typeof node.attrs?.caption === 'string' && node.attrs.caption.trim()
            ? sanitizePlainText(node.attrs.caption.trim())
            : undefined;
        const rawHeaders = Array.isArray(node.attrs?.headers) ? node.attrs.headers : [];
        const headers = rawHeaders.map((cell: unknown) => {
          const norm = normalizeInlineArray(cell);
          return norm.length > 0 ? norm : [{ type: 'text' as const, text: '—' }];
        });
        if (headers.length === 0) break;

        const rawRows = Array.isArray(node.attrs?.rows) ? node.attrs.rows : [];
        const rows = rawRows
          .filter((r: unknown): r is unknown[] => Array.isArray(r))
          .map((row: unknown[]) =>
            headers.map((_: unknown, colIdx: number) => {
              const norm = normalizeInlineArray(row[colIdx]);
              return norm.length > 0 ? norm : [{ type: 'text' as const, text: '—' }];
            }),
          );
        if (rows.length === 0) break;

        blocks.push({
          type: 'table',
          ...(caption ? { caption } : {}),
          headers,
          rows,
        });
        break;
      }

      case 'widgetBlock': {
        const widgetKey =
          typeof node.attrs?.widget_key === 'string' ? node.attrs.widget_key.trim() : '';
        if (!widgetKey) break;
        const rawParams =
          node.attrs?.params && typeof node.attrs.params === 'object'
            ? (node.attrs.params as Record<string, unknown>)
            : undefined;
        const cleanParams: Record<string, string | number | boolean> = {};
        if (rawParams) {
          for (const [k, v] of Object.entries(rawParams)) {
            if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
              cleanParams[k] = typeof v === 'string' ? sanitizePlainText(v) : v;
            }
          }
        }
        blocks.push({
          type: 'widget',
          widget_key: widgetKey,
          ...(Object.keys(cleanParams).length > 0 ? { params: cleanParams } : {}),
        });
        break;
      }
    }
  }

  return contentDocumentSchema.parse({
    version: CONTENT_SCHEMA_VERSION,
    blocks,
  });
}

/**
 * Mengubah daftar InlineNode (opsi jawaban) ke dokumen TipTap satu paragraf dan sebaliknya.
 */
export function inlineNodesToTipTapDoc(nodes: InlineNode[]): JSONContent {
  return {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: inlineNodesToTipTapContent(nodes),
      },
    ],
  };
}

export function tipTapDocToInlineNodes(doc: JSONContent): InlineNode[] {
  const first = Array.isArray(doc.content) ? doc.content[0] : undefined;
  if (!first || first.type !== 'paragraph') return [];
  return tipTapContentToInlineNodes(first.content);
}
