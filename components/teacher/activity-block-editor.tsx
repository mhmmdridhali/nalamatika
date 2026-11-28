'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp, Calculator, Plus, Trash2 } from 'lucide-react';
import { MathFormula } from '@/components/math/math-formula';
import { Button } from '@/components/ui/button';
import {
  inlineNodesFromText,
  inlineNodesToPlainText,
  type CalloutVariant,
  type ContentBlock,
  type ContentDocument,
  type InlineNode,
} from '@/lib/content/schema';
import { canonicalToLatex } from '@/lib/math/canonical';
import { validateLatex } from '@/lib/math/latex';

export interface ActivityBlockEditorProps {
  value: ContentDocument;
  onChange: (next: ContentDocument) => void;
  disabled?: boolean;
}

const FORMULA_TEMPLATES: Array<{ label: string; snippet: string }> = [
  { label: 'Pecahan', snippet: 'a/b' },
  { label: 'Akar', snippet: 'sqrt(x)' },
  { label: 'Akar pangkat n', snippet: 'nthroot(3, 27)' },
  { label: 'Pangkat', snippet: 'x^2' },
  { label: 'Logaritma berbasis', snippet: 'log_2(8)' },
  { label: 'Pi', snippet: 'pi' },
];

export function ActivityBlockEditor({
  value,
  onChange,
  disabled = false,
}: ActivityBlockEditorProps) {
  const [formulaTargetBlockIdx, setFormulaTargetBlockIdx] = useState<number | null | undefined>(
    undefined,
  );
  const [canonicalInput, setCanonicalInput] = useState('');
  const [formulaAlt, setFormulaAlt] = useState('');

  const previewLatex = canonicalInput.trim() ? canonicalToLatex(canonicalInput) : '';
  const latexCheck = previewLatex ? validateLatex(previewLatex) : null;

  function updateBlocks(nextBlocks: ContentBlock[]) {
    onChange({
      version: 1,
      blocks: nextBlocks,
    });
  }

  function moveBlock(index: number, direction: 'up' | 'down') {
    const swapIdx = direction === 'up' ? index - 1 : index + 1;
    if (swapIdx < 0 || swapIdx >= value.blocks.length) return;
    const copy = [...value.blocks];
    const [item] = copy.splice(index, 1);
    copy.splice(swapIdx, 0, item!);
    updateBlocks(copy);
  }

  function removeBlock(index: number) {
    updateBlocks(value.blocks.filter((_, i) => i !== index));
  }

  function addBlock(block: ContentBlock) {
    updateBlocks([...value.blocks, block]);
  }

  function openVisualFormulaModal(targetBlockIdx: number | null) {
    setFormulaTargetBlockIdx(targetBlockIdx);
    if (targetBlockIdx !== null) {
      setCanonicalInput('');
      setFormulaAlt('');
    } else {
      setCanonicalInput('log_2(8) = 3');
      setFormulaAlt('');
    }
  }

  function insertFormulaBlockOrInline() {
    if (!latexCheck || !latexCheck.ok) return;

    if (formulaTargetBlockIdx === null) {
      addBlock({
        type: 'math_block',
        latex: latexCheck.normalized,
        alt: formulaAlt.trim() || undefined,
      });
    } else if (typeof formulaTargetBlockIdx === 'number') {
      const target = value.blocks[formulaTargetBlockIdx];
      if (target && target.type === 'paragraph') {
        const nextBlocks = [...value.blocks];
        nextBlocks[formulaTargetBlockIdx] = {
          ...target,
          children: [
            ...target.children,
            { type: 'text', text: ' ' },
            { type: 'math', latex: latexCheck.normalized },
          ],
        };
        updateBlocks(nextBlocks);
      }
    }

    setCanonicalInput('');
    setFormulaAlt('');
    setFormulaTargetBlockIdx(undefined);
  }

  function updateParagraphText(idx: number, text: string) {
    const target = value.blocks[idx];
    if (!target || target.type !== 'paragraph') return;
    const mathNodes = target.children.filter((node) => node.type === 'math');
    const nextChildren: InlineNode[] = [{ type: 'text', text }];
    for (const m of mathNodes) {
      nextChildren.push({ type: 'text', text: ' ' }, m);
    }
    const nextBlocks = [...value.blocks];
    nextBlocks[idx] = { type: 'paragraph', children: nextChildren };
    updateBlocks(nextBlocks);
  }

  return (
    <div className="space-y-4">
      {value.blocks.length === 0 ? (
        <div className="rounded-[12px] border border-dashed border-[var(--line-strong)] bg-[var(--paper)] p-5 text-center text-sm text-[var(--ink-muted)]">
          Belum ada blok konten. Gunakan tombol tambah di bawah untuk menyusun materi atau contoh.
        </div>
      ) : (
        <div className="space-y-3">
          {value.blocks.map((block, idx) => (
            <div
              key={`editor-block-${idx}`}
              className="space-y-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-2">
                <span className="text-xs font-semibold text-[var(--forest)]">
                  Blok {idx + 1} · {blockTypeLabel(block.type)}
                </span>

                {!disabled && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveBlock(idx, 'up')}
                      disabled={idx === 0}
                      aria-label={`Naikkan blok ${idx + 1}`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--line)] text-[var(--ink)] disabled:opacity-40"
                    >
                      <ArrowUp size={15} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveBlock(idx, 'down')}
                      disabled={idx === value.blocks.length - 1}
                      aria-label={`Turunkan blok ${idx + 1}`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--line)] text-[var(--ink)] disabled:opacity-40"
                    >
                      <ArrowDown size={15} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeBlock(idx)}
                      aria-label={`Hapus blok ${idx + 1}`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)]"
                    >
                      <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              {block.type === 'heading' && (
                <input
                  type="text"
                  disabled={disabled}
                  value={block.text}
                  onChange={(e) => {
                    const next = [...value.blocks];
                    next[idx] = { ...block, text: e.target.value };
                    updateBlocks(next);
                  }}
                  aria-label={`Judul bagian blok ${idx + 1}`}
                  className="min-h-[44px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-base font-semibold text-[var(--ink)]"
                />
              )}

              {block.type === 'paragraph' && (
                <div className="space-y-2">
                  <textarea
                    rows={3}
                    disabled={disabled}
                    value={block.children
                      .filter((c) => c.type === 'text')
                      .map((c) => c.text)
                      .join('')}
                    onChange={(e) => updateParagraphText(idx, e.target.value)}
                    aria-label={`Teks paragraf blok ${idx + 1}`}
                    placeholder="Tulis satu gagasan utama paragraf ini..."
                    className="w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-base text-[var(--ink)]"
                  />
                  {block.children.some((c) => c.type === 'math') && (
                    <div className="flex flex-wrap items-center gap-2 rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-sm">
                      <span className="text-[var(--ink-muted)]">Rumus tersisip:</span>
                      {block.children
                        .filter((c) => c.type === 'math')
                        .map((m, mIdx) => (
                          <span
                            key={`m-${idx}-${mIdx}`}
                            className="inline-flex items-center gap-1 rounded-[8px] border border-[var(--line)] bg-[var(--surface)] px-2 py-1"
                          >
                            <MathFormula latex={m.latex} />
                          </span>
                        ))}
                    </div>
                  )}
                  {!disabled && (
                    <button
                      type="button"
                      onClick={() => openVisualFormulaModal(idx)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--paper)] px-3 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
                    >
                      <Calculator size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>Sisipkan rumus visual ke paragraf</span>
                    </button>
                  )}
                </div>
              )}

              {block.type === 'list' && (
                <div className="space-y-2">
                  <select
                    disabled={disabled}
                    value={block.style}
                    onChange={(e) => {
                      const next = [...value.blocks];
                      next[idx] = {
                        ...block,
                        style: e.target.value as 'bullet' | 'ordered',
                      };
                      updateBlocks(next);
                    }}
                    aria-label={`Gaya daftar blok ${idx + 1}`}
                    className="min-h-[44px] rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)]"
                  >
                    <option value="bullet">Daftar poin</option>
                    <option value="ordered">Daftar bernomor</option>
                  </select>
                  <textarea
                    rows={3}
                    disabled={disabled}
                    value={block.items.map((item) => inlineNodesToPlainText(item)).join('\n')}
                    onChange={(e) => {
                      const lines = e.target.value
                        .split('\n')
                        .map((l) => l.trim())
                        .filter(Boolean);
                      const next = [...value.blocks];
                      next[idx] = {
                        ...block,
                        items:
                          lines.length > 0
                            ? lines.map((l) => inlineNodesFromText(l))
                            : [inlineNodesFromText('Butir pertama')],
                      };
                      updateBlocks(next);
                    }}
                    aria-label={`Isi daftar blok ${idx + 1}`}
                    placeholder="Satu butir per baris..."
                    className="w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-base text-[var(--ink)]"
                  />
                </div>
              )}

              {block.type === 'math_block' && (
                <div className="space-y-2">
                  <MathFormula latex={block.latex} displayMode alt={block.alt} />
                  {block.caption && (
                    <p className="text-center text-xs text-[var(--ink-muted)]">{block.caption}</p>
                  )}
                </div>
              )}

              {block.type === 'callout' && (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <select
                      disabled={disabled}
                      value={block.variant}
                      onChange={(e) => {
                        const next = [...value.blocks];
                        next[idx] = { ...block, variant: e.target.value as CalloutVariant };
                        updateBlocks(next);
                      }}
                      aria-label={`Jenis catatan blok ${idx + 1}`}
                      className="min-h-[44px] rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)]"
                    >
                      <option value="tip">Tips cepat</option>
                      <option value="important">Catatan penting</option>
                      <option value="warning">Perhatian</option>
                    </select>
                    <input
                      type="text"
                      disabled={disabled}
                      value={block.title ?? ''}
                      onChange={(e) => {
                        const next = [...value.blocks];
                        next[idx] = { ...block, title: e.target.value || undefined };
                        updateBlocks(next);
                      }}
                      placeholder="Judul catatan (opsional)"
                      className="min-h-[44px] rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)]"
                    />
                  </div>
                  <textarea
                    rows={2}
                    disabled={disabled}
                    value={block.content.map((p) => inlineNodesToPlainText(p)).join('\n')}
                    onChange={(e) => {
                      const lines = e.target.value
                        .split('\n')
                        .map((l) => l.trim())
                        .filter(Boolean);
                      const next = [...value.blocks];
                      next[idx] = {
                        ...block,
                        content:
                          lines.length > 0
                            ? lines.map((l) => inlineNodesFromText(l))
                            : [inlineNodesFromText('Isi catatan')],
                      };
                      updateBlocks(next);
                    }}
                    aria-label={`Isi catatan blok ${idx + 1}`}
                    className="w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-base text-[var(--ink)]"
                  />
                </div>
              )}

              {block.type === 'example' && (
                <div className="space-y-3">
                  <input
                    type="text"
                    disabled={disabled}
                    value={block.title}
                    onChange={(e) => {
                      const next = [...value.blocks];
                      next[idx] = { ...block, title: e.target.value };
                      updateBlocks(next);
                    }}
                    placeholder="Judul contoh terbimbing"
                    className="min-h-[44px] w-full rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-base font-semibold text-[var(--ink)]"
                  />
                  <input
                    type="text"
                    disabled={disabled}
                    value={block.problem ? inlineNodesToPlainText(block.problem) : ''}
                    onChange={(e) => {
                      const next = [...value.blocks];
                      next[idx] = {
                        ...block,
                        problem: e.target.value ? inlineNodesFromText(e.target.value) : undefined,
                      };
                      updateBlocks(next);
                    }}
                    placeholder="Pernyataan soal contoh (opsional)"
                    className="min-h-[44px] w-full rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)]"
                  />
                  {block.steps.map((step, sIdx) => (
                    <div
                      key={`step-${idx}-${sIdx}`}
                      className="space-y-1.5 rounded-[10px] border border-[var(--line)] bg-[var(--paper)] p-3"
                    >
                      <input
                        type="text"
                        disabled={disabled}
                        value={inlineNodesToPlainText(step.content)}
                        onChange={(e) => {
                          const next = [...value.blocks];
                          const updatedSteps = [...block.steps];
                          updatedSteps[sIdx] = {
                            ...step,
                            content: inlineNodesFromText(e.target.value || 'Langkah'),
                          };
                          next[idx] = { ...block, steps: updatedSteps };
                          updateBlocks(next);
                        }}
                        placeholder={`Langkah ${sIdx + 1}`}
                        className="min-h-[44px] w-full rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)]"
                      />
                      <input
                        type="text"
                        disabled={disabled}
                        value={step.reason ?? ''}
                        onChange={(e) => {
                          const next = [...value.blocks];
                          const updatedSteps = [...block.steps];
                          updatedSteps[sIdx] = {
                            ...step,
                            reason: e.target.value || undefined,
                          };
                          next[idx] = { ...block, steps: updatedSteps };
                          updateBlocks(next);
                        }}
                        placeholder="Alasan pemilihan strategi (opsional)"
                        className="min-h-[44px] w-full rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)]"
                      />
                    </div>
                  ))}
                  {!disabled && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = [...value.blocks];
                        next[idx] = {
                          ...block,
                          steps: [
                            ...block.steps,
                            { content: inlineNodesFromText('Langkah berikutnya') },
                          ],
                        };
                        updateBlocks(next);
                      }}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)]"
                    >
                      <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>Tambah langkah contoh</span>
                    </button>
                  )}
                </div>
              )}

              {block.type === 'divider' && (
                <p className="text-xs text-[var(--ink-muted)]">Garis pemisah antarbagian.</p>
              )}

              {(block.type === 'table' || block.type === 'image' || block.type === 'widget') && (
                <p className="text-xs text-[var(--ink-muted)]">
                  Blok {blockTypeLabel(block.type)} tersimpan utuh dan tampil pada Pratinjau.
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Penyusun rumus visual berbasis bentuk kanonik (guru tidak mengetik LaTeX mentah) */}
      {!disabled && formulaTargetBlockIdx !== undefined && (
        <div className="space-y-3 rounded-[16px] border border-[var(--forest)] bg-[var(--forest-soft)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-display text-base font-bold text-[var(--ink)]">
              Penyusun rumus visual
            </p>
            <div className="flex flex-wrap gap-1.5">
              {FORMULA_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() =>
                    setCanonicalInput((prev) => (prev ? `${prev} ${tpl.snippet}` : tpl.snippet))
                  }
                  className="min-h-[44px] rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          <input
            type="text"
            value={canonicalInput}
            onChange={(e) => setCanonicalInput(e.target.value)}
            aria-label="Ekspresi matematika visual"
            placeholder="Contoh: 1/2 + log_2(8) atau sqrt(x+1)"
            className="min-h-[44px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-base text-[var(--ink)]"
          />

          {formulaTargetBlockIdx === null && (
            <input
              type="text"
              value={formulaAlt}
              onChange={(e) => setFormulaAlt(e.target.value)}
              aria-label="Keterangan aksesibilitas rumus"
              placeholder="Keterangan singkat rumus untuk pembaca layar (opsional)"
              className="min-h-[44px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm text-[var(--ink)]"
            />
          )}

          {previewLatex && (
            <div className="rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3">
              <p className="mb-2 text-xs font-semibold text-[var(--ink-muted)]">Pratinjau rumus:</p>
              <MathFormula latex={previewLatex} displayMode={formulaTargetBlockIdx === null} />
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="primary"
              disabled={!latexCheck || !latexCheck.ok}
              onClick={insertFormulaBlockOrInline}
            >
              Sisipkan rumus
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setFormulaTargetBlockIdx(undefined);
                setCanonicalInput('');
                setFormulaAlt('');
              }}
            >
              Batal
            </Button>
          </div>
        </div>
      )}

      {!disabled && (
        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() =>
              addBlock({
                type: 'heading',
                level: 3,
                text: 'Subjudul baru',
              })
            }
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
          >
            <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Subjudul</span>
          </button>

          <button
            type="button"
            onClick={() =>
              addBlock({
                type: 'paragraph',
                children: inlineNodesFromText('Tulis penjelasan konsep di sini.'),
              })
            }
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
          >
            <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Paragraf</span>
          </button>

          <button
            type="button"
            onClick={() =>
              addBlock({
                type: 'list',
                style: 'bullet',
                items: [inlineNodesFromText('Poin pertama'), inlineNodesFromText('Poin kedua')],
              })
            }
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
          >
            <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Daftar</span>
          </button>

          <button
            type="button"
            onClick={() => openVisualFormulaModal(null)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
          >
            <Calculator size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Blok rumus</span>
          </button>

          <button
            type="button"
            onClick={() =>
              addBlock({
                type: 'callout',
                variant: 'tip',
                title: 'Tips cepat',
                content: [inlineNodesFromText('Tuliskan ringkasan atau catatan penting di sini.')],
              })
            }
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
          >
            <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Catatan</span>
          </button>

          <button
            type="button"
            onClick={() =>
              addBlock({
                type: 'example',
                title: 'Contoh terbimbing',
                steps: [
                  {
                    content: inlineNodesFromText('Langkah penyelesaian pertama.'),
                    reason: 'Alasan pemilihan langkah ini.',
                  },
                ],
              })
            }
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
          >
            <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Contoh</span>
          </button>

          <button
            type="button"
            onClick={() => addBlock({ type: 'divider' })}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
          >
            <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Pemisah</span>
          </button>
        </div>
      )}
    </div>
  );
}

function blockTypeLabel(type: ContentBlock['type']): string {
  switch (type) {
    case 'heading':
      return 'Subjudul';
    case 'paragraph':
      return 'Paragraf';
    case 'list':
      return 'Daftar';
    case 'math_block':
      return 'Blok rumus';
    case 'image':
      return 'Gambar';
    case 'callout':
      return 'Catatan khusus';
    case 'example':
      return 'Contoh terbimbing';
    case 'table':
      return 'Tabel';
    case 'widget':
      return 'Widget interaktif';
    case 'divider':
      return 'Pemisah';
  }
}
