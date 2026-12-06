import { containsRawHtmlOrScript, normalizeLatexNotation } from '@/lib/math/latex';

export const CONTENT_SCHEMA_VERSION = 1 as const;

export interface InlineTextNode {
  type: 'text';
  text: string;
  bold?: boolean;
  italic?: boolean;
}

export interface InlineMathNode {
  type: 'math';
  latex: string;
}

export type InlineNode = InlineTextNode | InlineMathNode;

export type CalloutVariant = 'tip' | 'important' | 'warning';

export interface HeadingBlock {
  type: 'heading';
  level: 2 | 3;
  text: string;
}

export interface ParagraphBlock {
  type: 'paragraph';
  children: InlineNode[];
}

export interface ListBlock {
  type: 'list';
  style: 'bullet' | 'ordered';
  items: InlineNode[][];
}

export interface MathBlock {
  type: 'math_block';
  latex: string;
  caption?: string;
  alt?: string;
}

export interface ImageBlock {
  type: 'image';
  asset_id: string;
  alt: string;
  caption?: string;
}

export interface CalloutBlock {
  type: 'callout';
  variant: CalloutVariant;
  title?: string;
  content: InlineNode[][];
}

export interface ExampleStep {
  content: InlineNode[];
  reason?: string;
}

export interface ExampleBlock {
  type: 'example';
  title: string;
  problem?: InlineNode[];
  steps: ExampleStep[];
  common_mistake?: {
    wrong: InlineNode[];
    fix: InlineNode[];
  };
}

export interface TableBlock {
  type: 'table';
  caption?: string;
  headers: InlineNode[][];
  rows: InlineNode[][][];
}

export interface WidgetBlock {
  type: 'widget';
  widget_key: string;
  params?: Record<string, string | number | boolean>;
}

export interface DividerBlock {
  type: 'divider';
}

export type ContentBlock =
  | HeadingBlock
  | ParagraphBlock
  | ListBlock
  | MathBlock
  | ImageBlock
  | CalloutBlock
  | ExampleBlock
  | TableBlock
  | WidgetBlock
  | DividerBlock;

export interface ContentDocument {
  version: typeof CONTENT_SCHEMA_VERSION;
  blocks: ContentBlock[];
}

export interface QuestionOptionContent {
  children: InlineNode[];
}

export function createEmptyContentDocument(): ContentDocument {
  return {
    version: CONTENT_SCHEMA_VERSION,
    blocks: [],
  };
}

export function inlineNodesFromText(text: string): InlineNode[] {
  return [{ type: 'text', text }];
}

export function inlineNodesToPlainText(nodes: InlineNode[]): string {
  return nodes
    .map((node) => (node.type === 'text' ? node.text : node.latex))
    .join('')
    .trim();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function parseSafeText(value: unknown, maxLen: number): string | null {
  if (typeof value !== 'string' || value.length > maxLen || containsRawHtmlOrScript(value)) {
    return null;
  }
  return value;
}

function parseNonEmptySafeText(value: unknown, maxLen: number): string | null {
  const safe = parseSafeText(value, maxLen);
  if (safe === null || safe.trim().length === 0) return null;
  return safe;
}

function parseSafeLatex(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2000 || containsRawHtmlOrScript(trimmed)) {
    return null;
  }
  return normalizeLatexNotation(trimmed);
}

function parseInlineNode(input: unknown): InlineNode | null {
  if (!isRecord(input)) return null;
  if (input.type === 'text') {
    const text = parseSafeText(input.text, 4000);
    if (text === null) return null;
    const node: InlineTextNode = { type: 'text', text };
    if (typeof input.bold === 'boolean') node.bold = input.bold;
    if (typeof input.italic === 'boolean') node.italic = input.italic;
    return node;
  }
  if (input.type === 'math') {
    const latex = parseSafeLatex(input.latex);
    if (latex === null) return null;
    return { type: 'math', latex };
  }
  return null;
}

function parseInlineArray(input: unknown): InlineNode[] | null {
  if (!Array.isArray(input) || input.length === 0) return null;
  const out: InlineNode[] = [];
  for (const item of input) {
    const node = parseInlineNode(item);
    if (!node) return null;
    out.push(node);
  }
  return out;
}

function parseContentBlock(input: unknown): ContentBlock | null {
  if (!isRecord(input) || typeof input.type !== 'string') return null;

  switch (input.type) {
    case 'heading': {
      if (input.level !== 2 && input.level !== 3) return null;
      const text = parseNonEmptySafeText(input.text, 240);
      if (!text) return null;
      return { type: 'heading', level: input.level, text };
    }
    case 'paragraph': {
      if (!Array.isArray(input.children) && typeof input.text === 'string') {
        const safe = parseSafeText(input.text, 4000);
        if (safe === null) return null;
        return { type: 'paragraph', children: [{ type: 'text', text: safe }] };
      }
      const children = parseInlineArray(input.children);
      return children ? { type: 'paragraph', children } : null;
    }
    case 'list': {
      if (input.style !== 'bullet' && input.style !== 'ordered') return null;
      if (!Array.isArray(input.items) || input.items.length === 0) return null;
      const items: InlineNode[][] = [];
      for (const item of input.items) {
        const parsed = parseInlineArray(item);
        if (!parsed) return null;
        items.push(parsed);
      }
      return { type: 'list', style: input.style, items };
    }
    case 'math_block': {
      const latex = parseSafeLatex(input.latex);
      if (!latex) return null;
      const block: MathBlock = { type: 'math_block', latex };
      if (input.caption !== undefined) {
        const caption = parseSafeText(input.caption, 300);
        if (caption === null) return null;
        block.caption = caption;
      }
      if (input.alt !== undefined) {
        const alt = parseSafeText(input.alt, 300);
        if (alt === null) return null;
        block.alt = alt;
      }
      return block;
    }
    case 'image': {
      if (typeof input.asset_id !== 'string') return null;
      const assetId = input.asset_id.trim();
      if (!assetId || assetId.length > 200) return null;
      const alt = parseNonEmptySafeText(input.alt, 300);
      if (!alt) return null;
      const block: ImageBlock = { type: 'image', asset_id: assetId, alt };
      if (input.caption !== undefined) {
        const caption = parseSafeText(input.caption, 300);
        if (caption === null) return null;
        block.caption = caption;
      }
      return block;
    }
    case 'callout': {
      if (input.variant !== 'tip' && input.variant !== 'important' && input.variant !== 'warning') {
        return null;
      }
      if (!Array.isArray(input.content) || input.content.length === 0) return null;
      const content: InlineNode[][] = [];
      for (const para of input.content) {
        const parsed = parseInlineArray(para);
        if (!parsed) return null;
        content.push(parsed);
      }
      const block: CalloutBlock = { type: 'callout', variant: input.variant, content };
      if (input.title !== undefined) {
        const title = parseSafeText(input.title, 160);
        if (title === null) return null;
        block.title = title;
      }
      return block;
    }
    case 'example': {
      const title = parseNonEmptySafeText(input.title, 200);
      if (!title || !Array.isArray(input.steps) || input.steps.length === 0) return null;
      let problem: InlineNode[] | undefined;
      if (input.problem !== undefined) {
        const parsedProblem = parseInlineArray(input.problem);
        if (!parsedProblem) return null;
        problem = parsedProblem;
      }
      const steps: ExampleStep[] = [];
      for (const rawStep of input.steps) {
        if (!isRecord(rawStep)) return null;
        const stepContent = parseInlineArray(rawStep.content);
        if (!stepContent) return null;
        const step: ExampleStep = { content: stepContent };
        if (rawStep.reason !== undefined) {
          const reason = parseSafeText(rawStep.reason, 600);
          if (reason === null) return null;
          step.reason = reason;
        }
        steps.push(step);
      }
      const block: ExampleBlock = { type: 'example', title, steps };
      if (problem) block.problem = problem;
      if (input.common_mistake !== undefined) {
        if (!isRecord(input.common_mistake)) return null;
        const wrong = parseInlineArray(input.common_mistake.wrong);
        const fix = parseInlineArray(input.common_mistake.fix);
        if (!wrong || !fix) return null;
        block.common_mistake = { wrong, fix };
      }
      return block;
    }
    case 'table': {
      if (!Array.isArray(input.headers) || input.headers.length === 0) return null;
      if (!Array.isArray(input.rows) || input.rows.length === 0) return null;
      const headers: InlineNode[][] = [];
      for (const headerCell of input.headers) {
        const parsed = parseInlineArray(headerCell);
        if (!parsed) return null;
        headers.push(parsed);
      }
      const rows: InlineNode[][][] = [];
      for (const rawRow of input.rows) {
        if (!Array.isArray(rawRow) || rawRow.length !== headers.length) return null;
        const row: InlineNode[][] = [];
        for (const cell of rawRow) {
          const parsed = parseInlineArray(cell);
          if (!parsed) return null;
          row.push(parsed);
        }
        rows.push(row);
      }
      const block: TableBlock = { type: 'table', headers, rows };
      if (input.caption !== undefined) {
        const caption = parseSafeText(input.caption, 240);
        if (caption === null) return null;
        block.caption = caption;
      }
      return block;
    }
    case 'widget': {
      if (typeof input.widget_key !== 'string') return null;
      const widgetKey = input.widget_key.trim();
      if (!/^[a-z0-9-]+$/.test(widgetKey) || widgetKey.length > 80) return null;
      let params: Record<string, string | number | boolean> | undefined;
      if (input.params !== undefined) {
        if (!isRecord(input.params)) return null;
        params = {};
        for (const [k, v] of Object.entries(input.params)) {
          if (typeof v !== 'string' && typeof v !== 'number' && typeof v !== 'boolean') {
            return null;
          }
          params[k] = v;
        }
      }
      return params
        ? { type: 'widget', widget_key: widgetKey, params }
        : { type: 'widget', widget_key: widgetKey };
    }
    case 'divider':
      return { type: 'divider' };
    default:
      return null;
  }
}

/**
 * Mengurai `content_json` / `stem_json` / `explanation_json` menjadi ContentDocument v1
 * di komponen klien tanpa membawa bundle `zod` ke browser.
 */
export function normalizeContentDocument(input: unknown): ContentDocument | null {
  if (!isRecord(input) || !Array.isArray(input.blocks)) {
    return null;
  }
  if (input.version !== undefined && input.version !== CONTENT_SCHEMA_VERSION) {
    return null;
  }

  const blocks: ContentBlock[] = [];
  for (const rawBlock of input.blocks) {
    const parsed = parseContentBlock(rawBlock);
    if (!parsed) return null;
    blocks.push(parsed);
  }

  return {
    version: CONTENT_SCHEMA_VERSION,
    blocks,
  };
}
