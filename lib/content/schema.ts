import { z } from 'zod';
import { containsRawHtmlOrScript, normalizeLatexNotation } from '@/lib/math/latex';

export const CONTENT_SCHEMA_VERSION = 1 as const;

const safeTextString = (maxLen = 4000) =>
  z
    .string()
    .max(maxLen, `Teks maksimal ${maxLen} karakter.`)
    .refine((val) => !containsRawHtmlOrScript(val), {
      message: 'Konten tidak boleh mengandung tag HTML atau skrip.',
    });

const nonEmptySafeText = (label: string, maxLen = 2000) =>
  safeTextString(maxLen).refine((val) => val.trim().length > 0, {
    message: `${label} tidak boleh kosong.`,
  });

const safeLatexString = z
  .string()
  .trim()
  .min(1, 'Rumus matematika tidak boleh kosong.')
  .max(2000, 'Rumus maksimal 2000 karakter.')
  .refine((val) => !containsRawHtmlOrScript(val), {
    message: 'Rumus tidak boleh mengandung HTML atau skrip.',
  })
  .transform((val) => normalizeLatexNotation(val));

export const inlineTextNodeSchema = z.object({
  type: z.literal('text'),
  text: safeTextString(4000),
  bold: z.boolean().optional(),
  italic: z.boolean().optional(),
});

export const inlineMathNodeSchema = z.object({
  type: z.literal('math'),
  latex: safeLatexString,
});

export const inlineNodeSchema = z.discriminatedUnion('type', [
  inlineTextNodeSchema,
  inlineMathNodeSchema,
]);

export type InlineTextNode = z.infer<typeof inlineTextNodeSchema>;
export type InlineMathNode = z.infer<typeof inlineMathNodeSchema>;
export type InlineNode = z.infer<typeof inlineNodeSchema>;

const inlineArraySchema = z
  .array(inlineNodeSchema)
  .min(1, 'Paragraf atau butir tidak boleh kosong.');

export const headingBlockSchema = z.object({
  type: z.literal('heading'),
  level: z.union([z.literal(2), z.literal(3)]),
  text: nonEmptySafeText('Judul bagian', 240),
});

export const paragraphBlockSchema = z.object({
  type: z.literal('paragraph'),
  children: inlineArraySchema,
});

export const listBlockSchema = z.object({
  type: z.literal('list'),
  style: z.enum(['bullet', 'ordered']),
  items: z.array(inlineArraySchema).min(1, 'Daftar minimal memiliki 1 butir.'),
});

export const mathBlockSchema = z.object({
  type: z.literal('math_block'),
  latex: safeLatexString,
  caption: safeTextString(300).optional(),
  alt: safeTextString(300).optional(),
});

export const imageBlockSchema = z.object({
  type: z.literal('image'),
  asset_id: z.string().trim().min(1, 'ID aset gambar wajib diisi.').max(200),
  alt: nonEmptySafeText('Teks alternatif gambar', 300),
  caption: safeTextString(300).optional(),
});

export const calloutBlockSchema = z.object({
  type: z.literal('callout'),
  variant: z.enum(['tip', 'important', 'warning']),
  title: safeTextString(160).optional(),
  content: z.array(inlineArraySchema).min(1, 'Isi catatan khusus tidak boleh kosong.'),
});

export const exampleStepSchema = z.object({
  content: inlineArraySchema,
  reason: safeTextString(600).optional(),
});

export const exampleBlockSchema = z.object({
  type: z.literal('example'),
  title: nonEmptySafeText('Judul contoh', 200),
  problem: inlineArraySchema.optional(),
  steps: z.array(exampleStepSchema).min(1, 'Contoh terbimbing minimal memiliki 1 langkah.'),
  common_mistake: z
    .object({
      wrong: inlineArraySchema,
      fix: inlineArraySchema,
    })
    .optional(),
});

export const tableBlockSchema = z
  .object({
    type: z.literal('table'),
    caption: safeTextString(240).optional(),
    headers: z.array(inlineArraySchema).min(1, 'Tabel minimal memiliki 1 kolom.'),
    rows: z.array(z.array(inlineArraySchema)).min(1, 'Tabel minimal memiliki 1 baris.'),
  })
  .refine((tbl) => tbl.rows.every((row) => row.length === tbl.headers.length), {
    message: 'Jumlah sel pada setiap baris tabel harus sama dengan jumlah kolom header.',
  });

export const widgetBlockSchema = z.object({
  type: z.literal('widget'),
  widget_key: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/, 'Kunci widget hanya boleh huruf kecil, angka, dan tanda hubung.')
    .max(80),
  params: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
});

export const dividerBlockSchema = z.object({
  type: z.literal('divider'),
});

export const contentBlockSchema = z.discriminatedUnion('type', [
  headingBlockSchema,
  paragraphBlockSchema,
  listBlockSchema,
  mathBlockSchema,
  imageBlockSchema,
  calloutBlockSchema,
  exampleBlockSchema,
  tableBlockSchema,
  widgetBlockSchema,
  dividerBlockSchema,
]);

export type ContentBlock = z.infer<typeof contentBlockSchema>;
export type CalloutVariant = z.infer<typeof calloutBlockSchema>['variant'];

export const contentDocumentSchema = z.object({
  version: z.literal(CONTENT_SCHEMA_VERSION).default(CONTENT_SCHEMA_VERSION),
  blocks: z.array(contentBlockSchema),
});

export type ContentDocument = z.infer<typeof contentDocumentSchema>;

export const questionOptionContentSchema = z.object({
  children: inlineArraySchema,
});

export type QuestionOptionContent = z.infer<typeof questionOptionContentSchema>;

export const safeVideoUrlSchema = z
  .string()
  .trim()
  .url('Masukkan URL video yang valid.')
  .refine((url) => url.startsWith('https://'), {
    message: 'URL video harus menggunakan protokol HTTPS.',
  })
  .refine((url) => !containsRawHtmlOrScript(url), {
    message: 'URL video mengandung karakter tidak aman.',
  });

export function createEmptyContentDocument(): ContentDocument {
  return {
    version: CONTENT_SCHEMA_VERSION,
    blocks: [],
  };
}

/**
 * Mengurai `content_json` / `stem_json` / `explanation_json` menjadi ContentDocument v1.
 * Juga menoleransi format uji sederhana `{ blocks: [{ type: 'paragraph', text: '...' }] }` dari seed/tes M1.
 */
export function parseContentDocument(input: unknown): ContentDocument | null {
  if (!input || typeof input !== 'object') {
    return null;
  }

  const direct = contentDocumentSchema.safeParse(input);
  if (direct.success) {
    return direct.data;
  }

  const record = input as Record<string, unknown>;
  if (Array.isArray(record.blocks)) {
    const normalizedBlocks: unknown[] = record.blocks.map((block) => {
      if (
        block &&
        typeof block === 'object' &&
        (block as Record<string, unknown>).type === 'paragraph' &&
        typeof (block as Record<string, unknown>).text === 'string' &&
        !Array.isArray((block as Record<string, unknown>).children)
      ) {
        return {
          type: 'paragraph',
          children: [{ type: 'text', text: (block as Record<string, unknown>).text }],
        };
      }
      return block;
    });

    const fallback = contentDocumentSchema.safeParse({
      version: typeof record.version === 'number' ? record.version : CONTENT_SCHEMA_VERSION,
      blocks: normalizedBlocks,
    });
    if (fallback.success) {
      return fallback.data;
    }
  }

  return null;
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

/**
 * Mengurai `question_options.content_json` menjadi daftar InlineNode v1.
 * Menoleransi format fixture `{ text: "..." }` dari seed/tes M1.
 */
export function parseQuestionOptionContent(input: unknown): InlineNode[] {
  if (!input || typeof input !== 'object') {
    return [{ type: 'text', text: '' }];
  }

  const parsed = questionOptionContentSchema.safeParse(input);
  if (parsed.success) {
    return parsed.data.children;
  }

  const record = input as Record<string, unknown>;
  if (typeof record.text === 'string') {
    return [{ type: 'text', text: record.text }];
  }

  return [{ type: 'text', text: '' }];
}
