import { describe, expect, it } from 'vitest';
import {
  CONTENT_SCHEMA_VERSION,
  contentDocumentSchema,
  parseContentDocument,
  safeVideoUrlSchema,
} from '../schema';

describe('content schema 9.1', () => {
  it('validates all 10 top-level block types and inline math', () => {
    const doc = {
      version: CONTENT_SCHEMA_VERSION,
      blocks: [
        { type: 'heading', level: 2, text: 'Pengertian Eksponen' },
        {
          type: 'paragraph',
          children: [
            { type: 'text', text: 'Bentuk ', bold: false },
            { type: 'math', latex: '^2\\log(8) = 3' },
            { type: 'text', text: ' penting dipahami.', italic: true },
          ],
        },
        {
          type: 'list',
          style: 'ordered',
          items: [[{ type: 'text', text: 'Langkah satu' }]],
        },
        {
          type: 'math_block',
          latex: '\\frac{a}{b} = \\sqrt{c}',
          caption: 'Persamaan contoh',
          alt: 'a per b sama dengan akar c',
        },
        {
          type: 'image',
          asset_id: 'unit-x01-grafik',
          alt: 'Grafik pertumbuhan eksponen',
        },
        {
          type: 'callout',
          variant: 'tip',
          title: 'Tips cepat',
          content: [[{ type: 'text', text: 'Samakan basis lebih dulu.' }]],
        },
        {
          type: 'example',
          title: 'Contoh 1',
          problem: [{ type: 'text', text: 'Hitung 2^3' }],
          steps: [
            {
              content: [{ type: 'math', latex: '2 \\times 2 \\times 2 = 8' }],
              reason: 'Definisi pangkat tiga.',
            },
          ],
          common_mistake: {
            wrong: [{ type: 'text', text: 'Mengalikan 2 dengan 3 menjadi 6.' }],
            fix: [{ type: 'text', text: 'Kalikan 2 sebanyak 3 kali.' }],
          },
        },
        {
          type: 'table',
          headers: [[{ type: 'text', text: 'n' }], [{ type: 'text', text: '2^n' }]],
          rows: [[[{ type: 'text', text: '3' }], [{ type: 'text', text: '8' }]]],
        },
        {
          type: 'widget',
          widget_key: 'exponent-growth-explorer',
          params: { base: 2 },
        },
        { type: 'divider' },
      ],
    };

    const parsed = contentDocumentSchema.safeParse(doc);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      const para = parsed.data.blocks[1];
      if (para?.type === 'paragraph' && para.children[1]?.type === 'math') {
        expect(para.children[1].latex).toBe('{}^{2}\\log(8) = 3');
      }
    }
  });

  it('rejects raw HTML tags and unsafe video URLs', () => {
    const htmlDoc = contentDocumentSchema.safeParse({
      version: 1,
      blocks: [
        {
          type: 'paragraph',
          children: [{ type: 'text', text: '<script>alert(1)</script>' }],
        },
      ],
    });
    expect(htmlDoc.success).toBe(false);

    expect(safeVideoUrlSchema.safeParse('https://example.com/video').success).toBe(true);
    expect(safeVideoUrlSchema.safeParse('javascript:alert(1)').success).toBe(false);
    expect(safeVideoUrlSchema.safeParse('http://insecure.local/v').success).toBe(false);
  });

  it('parses legacy M1 simplified paragraph fixture safely', () => {
    const parsed = parseContentDocument({
      blocks: [{ type: 'paragraph', text: '2^3 = ?' }],
    });
    expect(parsed).not.toBeNull();
    expect(parsed?.blocks[0]).toEqual({
      type: 'paragraph',
      children: [{ type: 'text', text: '2^3 = ?' }],
    });
  });
});
