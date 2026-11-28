import { describe, expect, it } from 'vitest';
import {
  CONTENT_SCHEMA_VERSION,
  type ContentDocument,
  type InlineNode,
} from '@/lib/content/schema';
import {
  contentDocumentToTipTapDoc,
  inlineNodesToTipTapDoc,
  tipTapDocToContentDocument,
  tipTapDocToInlineNodes,
} from '@/lib/content/tiptap-adapter';

describe('TipTap <-> ContentDocument v1 adapter (M7)', () => {
  it('round-trips all 10 top-level blocks and inline bold/italic/math with log normalization', () => {
    const sample: ContentDocument = {
      version: CONTENT_SCHEMA_VERSION,
      blocks: [
        { type: 'heading', level: 2, text: 'Konsep Logaritma' },
        { type: 'heading', level: 3, text: 'Definisi Dasar' },
        {
          type: 'paragraph',
          children: [
            { type: 'text', text: 'Diketahui ' },
            { type: 'text', text: 'penting', bold: true },
            { type: 'text', text: ' dan ' },
            { type: 'text', text: 'miring', italic: true },
            { type: 'text', text: ': ' },
            { type: 'math', latex: '^2\\log(8) = 3' },
          ],
        },
        {
          type: 'list',
          style: 'ordered',
          items: [
            [{ type: 'text', text: 'Langkah satu' }],
            [{ type: 'math', latex: '\\frac{1}{2}' }],
          ],
        },
        {
          type: 'math_block',
          latex: '^a\\log(b) = c',
          caption: 'Definisi logaritma',
          alt: 'a log b sama dengan c',
        },
        {
          type: 'image',
          asset_id: '11111111-1111-4111-8111-111111111111',
          alt: 'Grafik fungsi eksponen',
          caption: 'Kurva naik',
        },
        {
          type: 'callout',
          variant: 'tip',
          title: 'Tips cepat',
          content: [
            [
              { type: 'text', text: 'Periksa syarat basis ' },
              { type: 'math', latex: 'a > 0' },
            ],
          ],
        },
        {
          type: 'example',
          title: 'Contoh 1',
          problem: [
            { type: 'text', text: 'Hitung ' },
            { type: 'math', latex: '^2\\log(16)' },
          ],
          steps: [
            {
              content: [
                { type: 'text', text: 'Ubah ' },
                { type: 'math', latex: '16 = 2^4' },
              ],
              reason: 'Samakan basis',
            },
          ],
          common_mistake: {
            wrong: [{ type: 'text', text: 'Membagi 16 dengan 2' }],
            fix: [{ type: 'text', text: 'Cari eksponennya' }],
          },
        },
        {
          type: 'table',
          caption: 'Nilai pangkat',
          headers: [[{ type: 'text', text: 'n' }], [{ type: 'text', text: '2^n' }]],
          rows: [
            [[{ type: 'text', text: '3' }], [{ type: 'text', text: '8' }]],
            [[{ type: 'text', text: '4' }], [{ type: 'text', text: '16' }]],
          ],
        },
        {
          type: 'widget',
          widget_key: 'logarithm-inverse-explorer',
          params: { base: 2 },
        },
        { type: 'divider' },
      ],
    };

    const tiptapJson = contentDocumentToTipTapDoc(sample);
    const restored = tipTapDocToContentDocument(tiptapJson);

    expect(restored.version).toBe(1);
    expect(restored.blocks).toHaveLength(11);

    const para = restored.blocks[2];
    expect(para?.type).toBe('paragraph');
    if (para?.type === 'paragraph') {
      const mathNode = para.children.find((n) => n.type === 'math');
      expect(mathNode).toEqual({ type: 'math', latex: '{}^{2}\\log(8) = 3' });
    }

    const mathBlk = restored.blocks[4];
    expect(mathBlk).toEqual({
      type: 'math_block',
      latex: '{}^{a}\\log(b) = c',
      caption: 'Definisi logaritma',
      alt: 'a log b sama dengan c',
    });

    expect(restored.blocks[5]).toEqual(sample.blocks[5]);
    expect(restored.blocks[6]).toEqual(sample.blocks[6]);
    expect(restored.blocks[7]?.type).toBe('example');
    expect(restored.blocks[8]).toEqual(sample.blocks[8]);
    expect(restored.blocks[9]).toEqual(sample.blocks[9]);
    expect(restored.blocks[10]).toEqual({ type: 'divider' });
  });

  it('rejects raw HTML or script patterns inside TipTap text nodes', () => {
    expect(() =>
      tipTapDocToContentDocument({
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: '<script>alert(1)</script>' }],
          },
        ],
      }),
    ).toThrow(/HTML|skrip/i);
  });

  it('skips completely empty trailing paragraphs safely', () => {
    const doc = tipTapDocToContentDocument({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Paragraf isi' }] },
        { type: 'paragraph' },
      ],
    });
    expect(doc.blocks).toHaveLength(1);
  });

  it('round-trips option InlineNode[] cleanly', () => {
    const nodes: InlineNode[] = [
      { type: 'text', text: 'Nilai ' },
      { type: 'math', latex: '^3\\log(9)' },
    ];
    const restored = tipTapDocToInlineNodes(inlineNodesToTipTapDoc(nodes));
    expect(restored).toEqual([
      { type: 'text', text: 'Nilai ' },
      { type: 'math', latex: '{}^{3}\\log(9)' },
    ]);
  });
});
