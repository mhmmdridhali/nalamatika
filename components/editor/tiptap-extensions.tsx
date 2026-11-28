'use client';

import {
  mergeAttributes,
  Node,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type NodeViewProps,
} from '@tiptap/react';
import { createContext, useContext, useState } from 'react';
import {
  AlertTriangle,
  BookMarked,
  Calculator,
  ImagePlus,
  Info,
  Lightbulb,
  Plus,
  SlidersHorizontal,
  Table2,
  Trash2,
} from 'lucide-react';
import { InlineNodesRenderer } from '@/components/content/content-renderer';
import { MathFormula } from '@/components/math/math-formula';
import { REGISTERED_WIDGETS } from '@/components/widgets/registry';
import type { CalloutVariant, InlineNode } from '@/lib/content/schema';

export interface OpenMathModalRequest {
  initialLatex: string;
  displayMode: boolean;
  title?: string;
  onSave: (normalizedLatex: string) => void;
}

export const EditorMathRequestContext = createContext<((req: OpenMathModalRequest) => void) | null>(
  null,
);

function useOpenMathModal() {
  const ctx = useContext(EditorMathRequestContext);
  return (req: OpenMathModalRequest) => {
    if (ctx) ctx(req);
  };
}

/**
 * Penyunting segmen teks + rumus visual (tanpa pernah menampilkan LaTeX mentah ke guru).
 * Dipakai di dalam node terstruktur (callout, contoh terbimbing, dan sel tabel).
 */
function InlineSequenceVisualEditor({
  nodes,
  onChange,
  disabled,
  placeholder,
  ariaLabel,
}: {
  nodes: InlineNode[];
  onChange: (next: InlineNode[]) => void;
  disabled: boolean;
  placeholder: string;
  ariaLabel: string;
}) {
  const openMath = useOpenMathModal();
  const [draftText, setDraftText] = useState('');

  const textValue = nodes
    .filter((n) => n.type === 'text')
    .map((n) => n.text)
    .join('');

  const mathNodes = nodes.filter((n): n is { type: 'math'; latex: string } => n.type === 'math');

  function updatePlainText(nextText: string) {
    const next: InlineNode[] = [];
    if (nextText) {
      next.push({ type: 'text', text: nextText });
    }
    for (const m of mathNodes) {
      if (next.length > 0) next.push({ type: 'text', text: ' ' });
      next.push(m);
    }
    onChange(next.length > 0 ? next : [{ type: 'text', text: '' }]);
  }

  function appendMath(latex: string) {
    const next: InlineNode[] = [...nodes.filter((n) => !(n.type === 'text' && n.text === ''))];
    if (next.length > 0) {
      next.push({ type: 'text', text: ' ' });
    }
    next.push({ type: 'math', latex });
    onChange(next);
  }

  function updateMathAt(mathIndex: number, latex: string) {
    let seen = 0;
    const next = nodes.map((n) => {
      if (n.type !== 'math') return n;
      const isTarget = seen === mathIndex;
      seen += 1;
      return isTarget ? { type: 'math' as const, latex } : n;
    });
    onChange(next);
  }

  function removeMathAt(mathIndex: number) {
    let seen = 0;
    const next = nodes.filter((n) => {
      if (n.type !== 'math') return true;
      const keep = seen !== mathIndex;
      seen += 1;
      return keep;
    });
    onChange(next.length > 0 ? next : [{ type: 'text', text: '' }]);
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
        <input
          type="text"
          disabled={disabled}
          value={textValue || draftText}
          onChange={(e) => {
            setDraftText(e.target.value);
            updatePlainText(e.target.value);
          }}
          placeholder={placeholder}
          aria-label={ariaLabel}
          className="min-h-[44px] w-full rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
        />

        {!disabled && (
          <button
            type="button"
            onClick={() =>
              openMath({
                initialLatex: '',
                displayMode: false,
                title: 'Sisipkan rumus ke bagian ini',
                onSave: appendMath,
              })
            }
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--paper)] px-3 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
          >
            <Calculator size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Rumus</span>
          </button>
        )}
      </div>

      {mathNodes.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-2.5 py-1.5">
          {mathNodes.map((m, idx) => (
            <span
              key={`inline-math-${idx}`}
              className="inline-flex items-center gap-1 rounded-[8px] border border-[var(--line)] bg-[var(--surface)] px-2 py-1 text-sm"
            >
              <button
                type="button"
                disabled={disabled}
                onClick={() =>
                  openMath({
                    initialLatex: m.latex,
                    displayMode: false,
                    title: 'Sunting rumus',
                    onSave: (nextLatex) => updateMathAt(idx, nextLatex),
                  })
                }
                aria-label={`Sunting rumus ${idx + 1}`}
                className="min-h-[32px] text-left"
              >
                <MathFormula latex={m.latex} />
              </button>
              {!disabled && (
                <button
                  type="button"
                  onClick={() => removeMathAt(idx)}
                  aria-label={`Hapus rumus ${idx + 1}`}
                  className="ml-0.5 inline-flex h-6 w-6 items-center justify-center rounded text-xs font-bold text-[var(--bad)] hover:bg-[var(--bad-soft)]"
                >
                  ×
                </button>
              )}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 1. Inline Math Node                                                        */
/* -------------------------------------------------------------------------- */

function InlineMathNodeView({ node, updateAttributes, editor }: NodeViewProps) {
  const openMath = useOpenMathModal();
  const latex = typeof node.attrs.latex === 'string' ? node.attrs.latex : '';
  const disabled = !editor.isEditable;

  return (
    <NodeViewWrapper as="span" className="mx-0.5 inline-block align-middle">
      <button
        type="button"
        disabled={disabled}
        onClick={() =>
          openMath({
            initialLatex: latex,
            displayMode: false,
            title: 'Sunting rumus inline',
            onSave: (nextLatex) => updateAttributes({ latex: nextLatex }),
          })
        }
        aria-label="Sunting rumus matematika"
        className="inline-flex min-h-[30px] items-center rounded-[8px] border border-[var(--forest)]/40 bg-[var(--forest-soft)] px-2 py-0.5 text-[var(--ink)] transition-colors hover:border-[var(--forest)]"
      >
        <MathFormula latex={latex || '?'} />
      </button>
    </NodeViewWrapper>
  );
}

export const InlineMathExtension = Node.create({
  name: 'inlineMath',
  group: 'inline',
  inline: true,
  atom: true,

  addAttributes() {
    return {
      latex: { default: '' },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-nala-inline-math]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes, { 'data-nala-inline-math': 'true' })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(InlineMathNodeView);
  },
});

/* -------------------------------------------------------------------------- */
/* 2. Math Block Node                                                         */
/* -------------------------------------------------------------------------- */

function MathBlockNodeView({ node, updateAttributes, deleteNode, editor }: NodeViewProps) {
  const openMath = useOpenMathModal();
  const latex = typeof node.attrs.latex === 'string' ? node.attrs.latex : '';
  const caption = typeof node.attrs.caption === 'string' ? node.attrs.caption : '';
  const alt = typeof node.attrs.alt === 'string' ? node.attrs.alt : '';
  const disabled = !editor.isEditable;

  return (
    <NodeViewWrapper className="my-3 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--forest)]">Blok rumus</span>
        {!disabled && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                openMath({
                  initialLatex: latex,
                  displayMode: true,
                  title: 'Sunting blok rumus',
                  onSave: (nextLatex) => updateAttributes({ latex: nextLatex }),
                })
              }
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
            >
              <Calculator size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Sunting rumus</span>
            </button>
            <button
              type="button"
              onClick={deleteNode}
              aria-label="Hapus blok rumus"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)]"
            >
              <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <div className="rounded-[12px] border border-[var(--line)] bg-[var(--surface)] px-3 py-3">
        <MathFormula latex={latex || '?'} displayMode alt={alt || undefined} />
      </div>

      <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input
          type="text"
          disabled={disabled}
          value={caption}
          onChange={(e) => updateAttributes({ caption: e.target.value || null })}
          placeholder="Keterangan rumus di bawah (opsional)"
          aria-label="Keterangan blok rumus"
          className="min-h-[44px] rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs text-[var(--ink)]"
        />
        <input
          type="text"
          disabled={disabled}
          value={alt}
          onChange={(e) => updateAttributes({ alt: e.target.value || null })}
          placeholder="Teks pembaca layar (opsional)"
          aria-label="Teks alternatif pembaca layar"
          className="min-h-[44px] rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs text-[var(--ink)]"
        />
      </div>
    </NodeViewWrapper>
  );
}

export const MathBlockExtension = Node.create({
  name: 'mathBlock',
  group: 'block',
  atom: true,

  addAttributes() {
    return {
      latex: { default: '' },
      caption: { default: null },
      alt: { default: null },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-nala-math-block]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-nala-math-block': 'true' })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(MathBlockNodeView);
  },
});

/* -------------------------------------------------------------------------- */
/* 3. Image Block Node (Upload ke StorageProvider /api/media/upload)          */
/* -------------------------------------------------------------------------- */

function ImageBlockNodeView({ node, updateAttributes, deleteNode, editor }: NodeViewProps) {
  const assetId = typeof node.attrs.asset_id === 'string' ? node.attrs.asset_id : '';
  const alt = typeof node.attrs.alt === 'string' ? node.attrs.alt : '';
  const caption = typeof node.attrs.caption === 'string' ? node.attrs.caption : '';
  const disabled = !editor.isEditable;

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append(
        'altText',
        alt.trim() || file.name.replace(/\.[^.]+$/, '') || 'Gambar materi',
      );

      const res = await fetch('/api/media/upload', {
        method: 'POST',
        body: formData,
      });
      const json = (await res.json()) as { assetId?: string; altText?: string; error?: string };
      if (!res.ok || !json.assetId) {
        setUploadError(json.error ?? 'Gagal mengunggah gambar.');
        return;
      }
      updateAttributes({
        asset_id: json.assetId,
        alt: alt.trim() || json.altText || 'Gambar materi',
      });
    } catch {
      setUploadError('Terjadi gangguan jaringan saat mengunggah gambar.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <NodeViewWrapper className="my-3 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--forest)]">
          <ImagePlus size={14} strokeWidth={1.75} aria-hidden="true" />
          <span>Gambar materi</span>
        </span>
        {!disabled && (
          <button
            type="button"
            onClick={deleteNode}
            aria-label="Hapus blok gambar"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)]"
          >
            <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>

      {assetId ? (
        <div className="mb-3 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/media/${assetId}`}
            alt={alt || 'Pratinjau gambar materi'}
            className="mx-auto max-h-[280px] w-auto max-w-full rounded-[8px] object-contain"
          />
        </div>
      ) : (
        <div className="mb-3 rounded-[12px] border border-dashed border-[var(--line-strong)] bg-[var(--surface)] p-4 text-center text-xs text-[var(--ink-muted)]">
          Unggah gambar PNG, JPG, atau WebP (maksimal 2 MB).
        </div>
      )}

      {!disabled && (
        <div className="mb-3">
          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]">
            <ImagePlus size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>
              {uploading ? 'Mengunggah...' : assetId ? 'Ganti gambar' : 'Pilih berkas gambar'}
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={uploading}
              onChange={handleFileSelect}
              className="sr-only"
            />
          </label>
          {uploadError && (
            <p className="mt-1.5 text-xs font-medium text-[var(--bad)]">{uploadError}</p>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input
          type="text"
          disabled={disabled}
          value={alt}
          onChange={(e) => updateAttributes({ alt: e.target.value })}
          placeholder="Deskripsi gambar wajib (alt text)"
          aria-label="Deskripsi gambar untuk pembaca layar"
          className="min-h-[44px] rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs text-[var(--ink)]"
        />
        <input
          type="text"
          disabled={disabled}
          value={caption}
          onChange={(e) => updateAttributes({ caption: e.target.value || null })}
          placeholder="Keterangan gambar (opsional)"
          aria-label="Keterangan gambar"
          className="min-h-[44px] rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs text-[var(--ink)]"
        />
      </div>
    </NodeViewWrapper>
  );
}

export const ImageBlockExtension = Node.create({
  name: 'imageBlock',
  group: 'block',
  atom: true,

  addAttributes() {
    return {
      asset_id: { default: '' },
      alt: { default: 'Ilustrasi materi' },
      caption: { default: null },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-nala-image-block]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-nala-image-block': 'true' })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ImageBlockNodeView);
  },
});

/* -------------------------------------------------------------------------- */
/* 4. Callout Block Node                                                      */
/* -------------------------------------------------------------------------- */

function CalloutBlockNodeView({ node, updateAttributes, deleteNode, editor }: NodeViewProps) {
  const variant = (node.attrs.variant as CalloutVariant) || 'tip';
  const title = typeof node.attrs.title === 'string' ? node.attrs.title : '';
  const content = Array.isArray(node.attrs.content)
    ? (node.attrs.content as InlineNode[][])
    : [[{ type: 'text' as const, text: 'Catatan penting' }]];
  const disabled = !editor.isEditable;

  const Icon = variant === 'warning' ? AlertTriangle : variant === 'important' ? Info : Lightbulb;

  return (
    <NodeViewWrapper className="my-3 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--forest)]">
          <Icon size={14} strokeWidth={1.75} aria-hidden="true" />
          <span>Catatan khusus</span>
        </span>

        {!disabled && (
          <button
            type="button"
            onClick={deleteNode}
            aria-label="Hapus blok catatan khusus"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)]"
          >
            <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="mb-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <select
          disabled={disabled}
          value={variant}
          onChange={(e) => updateAttributes({ variant: e.target.value as CalloutVariant })}
          aria-label="Jenis catatan khusus"
          className="min-h-[44px] rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)]"
        >
          <option value="tip">Tips cepat</option>
          <option value="important">Catatan penting</option>
          <option value="warning">Perhatian</option>
        </select>

        <input
          type="text"
          disabled={disabled}
          value={title}
          onChange={(e) => updateAttributes({ title: e.target.value || null })}
          placeholder="Judul catatan (opsional)"
          aria-label="Judul catatan khusus"
          className="min-h-[44px] rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)]"
        />
      </div>

      <div className="space-y-2">
        {content.map((para, pIdx) => (
          <div key={`callout-p-${pIdx}`} className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <InlineSequenceVisualEditor
                nodes={para}
                disabled={disabled}
                placeholder="Isi paragraf catatan..."
                ariaLabel={`Paragraf catatan ${pIdx + 1}`}
                onChange={(nextPara) => {
                  const next = [...content];
                  next[pIdx] = nextPara;
                  updateAttributes({ content: next });
                }}
              />
            </div>
            {!disabled && content.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  updateAttributes({ content: content.filter((_, idx) => idx !== pIdx) })
                }
                aria-label={`Hapus paragraf catatan ${pIdx + 1}`}
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[10px] border border-[var(--line)] bg-[var(--surface)] text-[var(--bad)]"
              >
                <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
          </div>
        ))}
      </div>

      {!disabled && (
        <button
          type="button"
          onClick={() =>
            updateAttributes({
              content: [...content, [{ type: 'text', text: '' }]],
            })
          }
          className="mt-2.5 inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)]"
        >
          <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
          <span>Tambah paragraf catatan</span>
        </button>
      )}
    </NodeViewWrapper>
  );
}

export const CalloutBlockExtension = Node.create({
  name: 'calloutBlock',
  group: 'block',
  atom: true,

  addAttributes() {
    return {
      variant: { default: 'tip' },
      title: { default: null },
      content: { default: [[{ type: 'text', text: 'Tuliskan catatan penting di sini.' }]] },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-nala-callout-block]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-nala-callout-block': 'true' })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(CalloutBlockNodeView);
  },
});

/* -------------------------------------------------------------------------- */
/* 5. Guided Example Block Node                                               */
/* -------------------------------------------------------------------------- */

interface ExampleStepAttr {
  content: InlineNode[];
  reason?: string;
}

function ExampleBlockNodeView({ node, updateAttributes, deleteNode, editor }: NodeViewProps) {
  const title = typeof node.attrs.title === 'string' ? node.attrs.title : 'Contoh terbimbing';
  const problem = Array.isArray(node.attrs.problem) ? (node.attrs.problem as InlineNode[]) : null;
  const steps = Array.isArray(node.attrs.steps)
    ? (node.attrs.steps as ExampleStepAttr[])
    : [{ content: [{ type: 'text' as const, text: 'Langkah penyelesaian' }], reason: '' }];
  const commonMistake =
    node.attrs.common_mistake && typeof node.attrs.common_mistake === 'object'
      ? (node.attrs.common_mistake as { wrong: InlineNode[]; fix: InlineNode[] })
      : null;
  const disabled = !editor.isEditable;

  return (
    <NodeViewWrapper className="my-3 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--forest)]">
          <BookMarked size={14} strokeWidth={1.75} aria-hidden="true" />
          <span>Contoh terbimbing</span>
        </span>
        {!disabled && (
          <button
            type="button"
            onClick={deleteNode}
            aria-label="Hapus blok contoh terbimbing"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)]"
          >
            <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="space-y-3">
        <input
          type="text"
          disabled={disabled}
          value={title}
          onChange={(e) => updateAttributes({ title: e.target.value })}
          placeholder="Judul contoh terbimbing"
          aria-label="Judul contoh terbimbing"
          className="min-h-[44px] w-full rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm font-semibold text-[var(--ink)]"
        />

        <div className="space-y-1">
          <p className="text-xs font-semibold text-[var(--ink-muted)]">
            Pertanyaan contoh (opsional)
          </p>
          <InlineSequenceVisualEditor
            nodes={problem ?? [{ type: 'text', text: '' }]}
            disabled={disabled}
            placeholder="Mis. Tentukan nilai x yang memenuhi..."
            ariaLabel="Pertanyaan contoh terbimbing"
            onChange={(nextProb) => {
              const hasContent = nextProb.some(
                (n) => n.type === 'math' || (n.type === 'text' && n.text.trim().length > 0),
              );
              updateAttributes({ problem: hasContent ? nextProb : null });
            }}
          />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-[var(--ink-muted)]">Langkah penyelesaian</p>
          {steps.map((step, sIdx) => (
            <div
              key={`ex-step-${sIdx}`}
              className="space-y-2 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--forest)]">Langkah {sIdx + 1}</span>
                {!disabled && steps.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      updateAttributes({ steps: steps.filter((_, idx) => idx !== sIdx) })
                    }
                    aria-label={`Hapus langkah ${sIdx + 1}`}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-[8px] px-2 text-xs font-semibold text-[var(--bad)] hover:bg-[var(--bad-soft)]"
                  >
                    <Trash2 size={13} strokeWidth={1.75} aria-hidden="true" />
                    <span>Hapus</span>
                  </button>
                )}
              </div>

              <InlineSequenceVisualEditor
                nodes={step.content}
                disabled={disabled}
                placeholder={`Isi langkah ${sIdx + 1}`}
                ariaLabel={`Isi langkah ${sIdx + 1}`}
                onChange={(nextContent) => {
                  const nextSteps = [...steps];
                  nextSteps[sIdx] = { ...step, content: nextContent };
                  updateAttributes({ steps: nextSteps });
                }}
              />

              <input
                type="text"
                disabled={disabled}
                value={step.reason ?? ''}
                onChange={(e) => {
                  const nextSteps = [...steps];
                  nextSteps[sIdx] = { ...step, reason: e.target.value || undefined };
                  updateAttributes({ steps: nextSteps });
                }}
                placeholder="Alasan pemilihan strategi (opsional)"
                aria-label={`Alasan strategi langkah ${sIdx + 1}`}
                className="min-h-[44px] w-full rounded-[10px] border border-[var(--line-strong)] bg-[var(--paper)] px-3 text-xs text-[var(--ink)]"
              />
            </div>
          ))}

          {!disabled && (
            <button
              type="button"
              onClick={() =>
                updateAttributes({
                  steps: [...steps, { content: [{ type: 'text', text: '' }], reason: '' }],
                })
              }
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)]"
            >
              <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Tambah langkah</span>
            </button>
          )}
        </div>

        {/* Kesalahan umum opsional */}
        <div className="space-y-2 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--ink)]">
              Kesalahan umum & perbaikan (opsional)
            </span>
            {!disabled && (
              <button
                type="button"
                onClick={() =>
                  updateAttributes({
                    common_mistake: commonMistake
                      ? null
                      : {
                          wrong: [{ type: 'text', text: '' }],
                          fix: [{ type: 'text', text: '' }],
                        },
                  })
                }
                className="inline-flex min-h-[36px] items-center rounded-[8px] border border-[var(--line)] px-2.5 text-xs font-semibold text-[var(--ink-muted)] hover:bg-[var(--paper)]"
              >
                {commonMistake ? 'Hapus bagian ini' : 'Tambahkan'}
              </button>
            )}
          </div>

          {commonMistake && (
            <div className="space-y-2">
              <InlineSequenceVisualEditor
                nodes={commonMistake.wrong}
                disabled={disabled}
                placeholder="Contoh kesalahan yang sering terjadi..."
                ariaLabel="Kesalahan umum"
                onChange={(wrong) =>
                  updateAttributes({ common_mistake: { ...commonMistake, wrong } })
                }
              />
              <InlineSequenceVisualEditor
                nodes={commonMistake.fix}
                disabled={disabled}
                placeholder="Cara memperbaiki langkah yang benar..."
                ariaLabel="Perbaikan kesalahan umum"
                onChange={(fix) => updateAttributes({ common_mistake: { ...commonMistake, fix } })}
              />
            </div>
          )}
        </div>
      </div>
    </NodeViewWrapper>
  );
}

export const ExampleBlockExtension = Node.create({
  name: 'exampleBlock',
  group: 'block',
  atom: true,

  addAttributes() {
    return {
      title: { default: 'Contoh terbimbing' },
      problem: { default: null },
      steps: {
        default: [
          {
            content: [{ type: 'text', text: 'Langkah penyelesaian pertama.' }],
            reason: 'Alasan pemilihan langkah ini.',
          },
        ],
      },
      common_mistake: { default: null },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-nala-example-block]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-nala-example-block': 'true' })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ExampleBlockNodeView);
  },
});

/* -------------------------------------------------------------------------- */
/* 6. Table Block Node                                                        */
/* -------------------------------------------------------------------------- */

function TableBlockNodeView({ node, updateAttributes, deleteNode, editor }: NodeViewProps) {
  const caption = typeof node.attrs.caption === 'string' ? node.attrs.caption : '';
  const headers = Array.isArray(node.attrs.headers)
    ? (node.attrs.headers as InlineNode[][])
    : [[{ type: 'text' as const, text: 'Kolom 1' }], [{ type: 'text' as const, text: 'Kolom 2' }]];
  const rows = Array.isArray(node.attrs.rows)
    ? (node.attrs.rows as InlineNode[][][])
    : [[[{ type: 'text' as const, text: 'Isi 1' }], [{ type: 'text' as const, text: 'Isi 2' }]]];
  const disabled = !editor.isEditable;

  function addColumn() {
    updateAttributes({
      headers: [...headers, [{ type: 'text', text: `Kolom ${headers.length + 1}` }]],
      rows: rows.map((row) => [...row, [{ type: 'text', text: '—' }]]),
    });
  }

  function removeLastColumn() {
    if (headers.length <= 1) return;
    updateAttributes({
      headers: headers.slice(0, -1),
      rows: rows.map((row) => row.slice(0, -1)),
    });
  }

  function addRow() {
    updateAttributes({
      rows: [...rows, headers.map(() => [{ type: 'text', text: '—' }])],
    });
  }

  function removeRow(rIdx: number) {
    if (rows.length <= 1) return;
    updateAttributes({
      rows: rows.filter((_, idx) => idx !== rIdx),
    });
  }

  return (
    <NodeViewWrapper className="my-3 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--forest)]">
          <Table2 size={14} strokeWidth={1.75} aria-hidden="true" />
          <span>Tabel terstruktur</span>
        </span>
        {!disabled && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={addColumn}
              className="inline-flex min-h-[38px] items-center rounded-[8px] border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--ink)]"
            >
              + Kolom
            </button>
            <button
              type="button"
              onClick={removeLastColumn}
              disabled={headers.length <= 1}
              className="inline-flex min-h-[38px] items-center rounded-[8px] border border-[var(--line)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--ink-muted)] disabled:opacity-40"
            >
              − Kolom
            </button>
            <button
              type="button"
              onClick={addRow}
              className="inline-flex min-h-[38px] items-center rounded-[8px] border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--ink)]"
            >
              + Baris
            </button>
            <button
              type="button"
              onClick={deleteNode}
              aria-label="Hapus blok tabel"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)]"
            >
              <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <div className="space-y-2 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3">
          <p className="text-xs font-semibold text-[var(--ink-muted)]">Header kolom</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {headers.map((hCell, cIdx) => (
              <InlineSequenceVisualEditor
                key={`th-${cIdx}`}
                nodes={hCell}
                disabled={disabled}
                placeholder={`Header ${cIdx + 1}`}
                ariaLabel={`Header kolom ${cIdx + 1}`}
                onChange={(nextCell) => {
                  const next = [...headers];
                  next[cIdx] = nextCell;
                  updateAttributes({ headers: next });
                }}
              />
            ))}
          </div>
        </div>

        <div className="space-y-2">
          {rows.map((row, rIdx) => (
            <div
              key={`tr-${rIdx}`}
              className="space-y-2 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--ink-muted)]">
                  Baris {rIdx + 1}
                </span>
                {!disabled && rows.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeRow(rIdx)}
                    className="text-xs font-semibold text-[var(--bad)] hover:underline"
                  >
                    Hapus baris
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {headers.map((headerCell, cIdx) => (
                  <div key={`td-${rIdx}-${cIdx}`} className="space-y-1">
                    <span className="block text-[11px] font-medium text-[var(--ink-muted)]">
                      <InlineNodesRenderer nodes={headerCell} keyPrefix={`lbl-${rIdx}-${cIdx}`} />
                    </span>
                    <InlineSequenceVisualEditor
                      nodes={row[cIdx] ?? [{ type: 'text', text: '' }]}
                      disabled={disabled}
                      placeholder={`Sel (${rIdx + 1}, ${cIdx + 1})`}
                      ariaLabel={`Baris ${rIdx + 1} kolom ${cIdx + 1}`}
                      onChange={(nextCell) => {
                        const nextRows = rows.map((r) => [...r]);
                        nextRows[rIdx]![cIdx] = nextCell;
                        updateAttributes({ rows: nextRows });
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <input
          type="text"
          disabled={disabled}
          value={caption}
          onChange={(e) => updateAttributes({ caption: e.target.value || null })}
          placeholder="Judul/keterangan tabel (opsional)"
          aria-label="Keterangan tabel"
          className="min-h-[44px] w-full rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs text-[var(--ink)]"
        />
      </div>
    </NodeViewWrapper>
  );
}

export const TableBlockExtension = Node.create({
  name: 'tableBlock',
  group: 'block',
  atom: true,

  addAttributes() {
    return {
      caption: { default: null },
      headers: {
        default: [[{ type: 'text', text: 'Kolom 1' }], [{ type: 'text', text: 'Kolom 2' }]],
      },
      rows: {
        default: [[[{ type: 'text', text: 'Nilai 1' }], [{ type: 'text', text: 'Nilai 2' }]]],
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-nala-table-block]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-nala-table-block': 'true' })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(TableBlockNodeView);
  },
});

/* -------------------------------------------------------------------------- */
/* 7. Widget Block Node (Registry Terbatas PRD 9.1)                           */
/* -------------------------------------------------------------------------- */

function WidgetBlockNodeView({ node, updateAttributes, deleteNode, editor }: NodeViewProps) {
  const widgetKey = typeof node.attrs.widget_key === 'string' ? node.attrs.widget_key : '';
  const disabled = !editor.isEditable;
  const widgetList = Object.values(REGISTERED_WIDGETS);
  const selectedMeta = REGISTERED_WIDGETS[widgetKey] ?? null;

  return (
    <NodeViewWrapper className="my-3 rounded-[14px] border border-[var(--line)] bg-[var(--forest-soft)] p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--forest)]">
          <SlidersHorizontal size={14} strokeWidth={1.75} aria-hidden="true" />
          <span>Widget interaktif terdaftar</span>
        </span>
        {!disabled && (
          <button
            type="button"
            onClick={deleteNode}
            aria-label="Hapus blok widget"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)]"
          >
            <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>

      <select
        disabled={disabled}
        value={widgetKey}
        onChange={(e) => updateAttributes({ widget_key: e.target.value })}
        aria-label="Pilih komponen interaktif"
        className="min-h-[44px] w-full rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm font-semibold text-[var(--ink)]"
      >
        {widgetList.map((item) => (
          <option key={item.key} value={item.key}>
            {item.title}
          </option>
        ))}
      </select>

      {selectedMeta && (
        <p className="mt-2 text-xs text-[var(--ink-muted)]">{selectedMeta.description}</p>
      )}
    </NodeViewWrapper>
  );
}

export const WidgetBlockExtension = Node.create({
  name: 'widgetBlock',
  group: 'block',
  atom: true,

  addAttributes() {
    return {
      widget_key: { default: 'exponent-growth-explorer' },
      params: { default: null },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-nala-widget-block]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-nala-widget-block': 'true' })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(WidgetBlockNodeView);
  },
});
