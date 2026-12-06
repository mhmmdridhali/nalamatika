import { describe, expect, it } from 'vitest';
import {
  CONTENT_SCHEMA_VERSION,
  createEmptyContentDocument,
  normalizeContentDocument,
} from '@/lib/content/types';

describe('normalizeContentDocument', () => {
  it('menerima dokumen konten valid dan menormalkan rumus LaTeX', () => {
    const doc = normalizeContentDocument({
      version: CONTENT_SCHEMA_VERSION,
      blocks: [
        { type: 'heading', level: 2, text: 'Persamaan Linear' },
        {
          type: 'paragraph',
          children: [
            { type: 'text', text: 'Nilai ' },
            { type: 'math', latex: 'x + 2 = 5' },
          ],
        },
        { type: 'divider' },
      ],
    });

    expect(doc).not.toBeNull();
    expect(doc?.blocks).toHaveLength(3);
  });

  it('menoleransi format paragraf sederhana dari fixture', () => {
    const doc = normalizeContentDocument({
      blocks: [{ type: 'paragraph', text: 'Halo matematika' }],
    });

    expect(doc).toEqual({
      version: 1,
      blocks: [{ type: 'paragraph', children: [{ type: 'text', text: 'Halo matematika' }] }],
    });
  });

  it('menolak blok mengandung HTML/skrip berbahaya atau tipe tak dikenal', () => {
    expect(
      normalizeContentDocument({
        blocks: [{ type: 'paragraph', text: '<script>alert(1)</script>' }],
      }),
    ).toBeNull();

    expect(normalizeContentDocument(createEmptyContentDocument())).toEqual({
      version: 1,
      blocks: [],
    });
  });
});
