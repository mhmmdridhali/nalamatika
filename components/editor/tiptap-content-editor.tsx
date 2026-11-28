'use client';

import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  BookMarked,
  Calculator,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Lightbulb,
  List,
  ListOrdered,
  Minus,
  Redo2,
  SlidersHorizontal,
  Table2,
  Undo2,
} from 'lucide-react';
import { MathLiveSheet } from '@/components/editor/mathlive-sheet';
import {
  CalloutBlockExtension,
  EditorMathRequestContext,
  ExampleBlockExtension,
  ImageBlockExtension,
  InlineMathExtension,
  MathBlockExtension,
  TableBlockExtension,
  WidgetBlockExtension,
  type OpenMathModalRequest,
} from '@/components/editor/tiptap-extensions';
import {
  contentDocumentToTipTapDoc,
  tipTapDocToContentDocument,
} from '@/lib/content/tiptap-adapter';
import type { ContentDocument } from '@/lib/content/schema';

export interface TipTapContentEditorProps {
  value: ContentDocument;
  onChange: (next: ContentDocument) => void;
  disabled?: boolean;
  mode?: 'activity' | 'compact';
  ariaLabel?: string;
}

/**
 * Editor blok visual TipTap + penyusun rumus visual MathLive (ADR-S1).
 * Hanya diimpor melalui `next/dynamic(..., { ssr: false })` pada rute `/guru/konten/*`.
 */
export function TipTapContentEditor({
  value,
  onChange,
  disabled = false,
  mode = 'activity',
  ariaLabel = 'Penyunting konten visual',
}: TipTapContentEditorProps) {
  const [mathModal, setMathModal] = useState<OpenMathModalRequest | null>(null);
  const [parseWarning, setParseWarning] = useState<string | null>(null);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const initialDoc = useMemo(() => contentDocumentToTipTapDoc(value), [value]);

  const editor = useEditor({
    immediatelyRender: false,
    editable: !disabled,
    extensions: [
      StarterKit.configure({
        blockquote: false,
        code: false,
        codeBlock: false,
        strike: false,
        underline: false,
        link: false,
        heading: mode === 'activity' ? { levels: [2, 3] } : false,
        horizontalRule: mode === 'activity' ? {} : false,
      }),
      InlineMathExtension,
      MathBlockExtension,
      ImageBlockExtension,
      ...(mode === 'activity'
        ? [CalloutBlockExtension, ExampleBlockExtension, TableBlockExtension, WidgetBlockExtension]
        : []),
    ],
    content: initialDoc,
    editorProps: {
      attributes: {
        'aria-label': ariaLabel,
        class:
          mode === 'compact'
            ? 'nala-prosemirror min-h-[120px] px-3.5 py-3 text-base text-[var(--ink)] outline-none'
            : 'nala-prosemirror min-h-[240px] px-4 py-3.5 text-base text-[var(--ink)] outline-none',
      },
    },
    onUpdate({ editor: activeEditor }) {
      try {
        const doc = tipTapDocToContentDocument(activeEditor.getJSON());
        setParseWarning(null);
        onChangeRef.current(doc);
      } catch (err) {
        setParseWarning(
          err instanceof Error
            ? err.message
            : 'Terdapat bagian konten yang belum valid untuk disimpan.',
        );
      }
    },
  });

  const openMathModal = useCallback((req: OpenMathModalRequest) => {
    setMathModal(req);
  }, []);

  function insertInlineMathFromToolbar() {
    if (!editor) return;
    openMathModal({
      initialLatex: '',
      displayMode: false,
      title: 'Sisipkan rumus di dalam kalimat',
      onSave: (normalizedLatex) => {
        editor
          .chain()
          .focus()
          .insertContent({ type: 'inlineMath', attrs: { latex: normalizedLatex } })
          .run();
      },
    });
  }

  function insertMathBlockFromToolbar() {
    if (!editor) return;
    openMathModal({
      initialLatex: '',
      displayMode: true,
      title: 'Sisipkan blok rumus baru',
      onSave: (normalizedLatex) => {
        editor
          .chain()
          .focus()
          .insertContent({
            type: 'mathBlock',
            attrs: { latex: normalizedLatex, caption: null, alt: null },
          })
          .run();
      },
    });
  }

  return (
    <EditorMathRequestContext.Provider value={openMathModal}>
      <div className="rounded-[16px] border border-[var(--line-strong)] bg-[var(--surface)]">
        <EditorContent editor={editor} />

        {parseWarning && (
          <p className="border-t border-[var(--bad)] bg-[var(--bad-soft)] px-3.5 py-2 text-xs font-medium text-[var(--bad)]">
            {parseWarning}
          </p>
        )}

        {/* Bilah alat visual melekat bawah (Design.md G6) */}
        {!disabled && editor && (
          <div
            role="toolbar"
            aria-label="Alat penyuntingan blok dan rumus"
            className="sticky bottom-2 z-10 flex flex-wrap items-center gap-1.5 rounded-b-[15px] border-t border-[var(--line)] bg-[var(--paper)]/95 p-2 backdrop-blur-xs"
          >
            <ToolbarButton
              active={editor.isActive('bold')}
              label="Tebal"
              onClick={() => editor.chain().focus().toggleBold().run()}
            >
              <Bold size={16} strokeWidth={1.75} aria-hidden="true" />
            </ToolbarButton>

            <ToolbarButton
              active={editor.isActive('italic')}
              label="Miring"
              onClick={() => editor.chain().focus().toggleItalic().run()}
            >
              <Italic size={16} strokeWidth={1.75} aria-hidden="true" />
            </ToolbarButton>

            {mode === 'activity' && (
              <>
                <ToolbarButton
                  active={editor.isActive('heading', { level: 2 })}
                  label="Judul H2"
                  onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
                >
                  <Heading2 size={16} strokeWidth={1.75} aria-hidden="true" />
                </ToolbarButton>

                <ToolbarButton
                  active={editor.isActive('heading', { level: 3 })}
                  label="Subjudul H3"
                  onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
                >
                  <Heading3 size={16} strokeWidth={1.75} aria-hidden="true" />
                </ToolbarButton>
              </>
            )}

            <ToolbarButton
              active={editor.isActive('bulletList')}
              label="Daftar poin"
              onClick={() => editor.chain().focus().toggleBulletList().run()}
            >
              <List size={16} strokeWidth={1.75} aria-hidden="true" />
            </ToolbarButton>

            <ToolbarButton
              active={editor.isActive('orderedList')}
              label="Daftar bernomor"
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
            >
              <ListOrdered size={16} strokeWidth={1.75} aria-hidden="true" />
            </ToolbarButton>

            <ToolbarButton
              active={false}
              label="Rumus"
              textLabel="Rumus"
              highlight
              onClick={insertInlineMathFromToolbar}
            >
              <Calculator size={16} strokeWidth={1.75} aria-hidden="true" />
            </ToolbarButton>

            <ToolbarButton
              active={false}
              label="Blok rumus"
              textLabel="Blok rumus"
              onClick={insertMathBlockFromToolbar}
            >
              <Calculator size={15} strokeWidth={1.75} aria-hidden="true" />
            </ToolbarButton>

            <ToolbarButton
              active={false}
              label="Gambar"
              textLabel="Gambar"
              onClick={() =>
                editor
                  .chain()
                  .focus()
                  .insertContent({
                    type: 'imageBlock',
                    attrs: { asset_id: '', alt: 'Ilustrasi materi', caption: null },
                  })
                  .run()
              }
            >
              <ImagePlus size={16} strokeWidth={1.75} aria-hidden="true" />
            </ToolbarButton>

            {mode === 'activity' && (
              <>
                <ToolbarButton
                  active={false}
                  label="Tip / Catatan"
                  textLabel="Tip"
                  onClick={() =>
                    editor
                      .chain()
                      .focus()
                      .insertContent({
                        type: 'calloutBlock',
                        attrs: {
                          variant: 'tip',
                          title: 'Tips cepat',
                          content: [[{ type: 'text', text: 'Tuliskan ringkasan di sini.' }]],
                        },
                      })
                      .run()
                  }
                >
                  <Lightbulb size={16} strokeWidth={1.75} aria-hidden="true" />
                </ToolbarButton>

                <ToolbarButton
                  active={false}
                  label="Contoh terbimbing"
                  textLabel="Contoh"
                  onClick={() =>
                    editor
                      .chain()
                      .focus()
                      .insertContent({
                        type: 'exampleBlock',
                        attrs: {
                          title: 'Contoh terbimbing',
                          problem: null,
                          steps: [
                            {
                              content: [{ type: 'text', text: 'Langkah penyelesaian pertama.' }],
                              reason: 'Alasan pemilihan strategi ini.',
                            },
                          ],
                          common_mistake: null,
                        },
                      })
                      .run()
                  }
                >
                  <BookMarked size={16} strokeWidth={1.75} aria-hidden="true" />
                </ToolbarButton>

                <ToolbarButton
                  active={false}
                  label="Tabel"
                  textLabel="Tabel"
                  onClick={() =>
                    editor
                      .chain()
                      .focus()
                      .insertContent({
                        type: 'tableBlock',
                        attrs: {
                          caption: null,
                          headers: [
                            [{ type: 'text', text: 'Kolom 1' }],
                            [{ type: 'text', text: 'Kolom 2' }],
                          ],
                          rows: [
                            [
                              [{ type: 'text', text: 'Nilai 1' }],
                              [{ type: 'text', text: 'Nilai 2' }],
                            ],
                          ],
                        },
                      })
                      .run()
                  }
                >
                  <Table2 size={16} strokeWidth={1.75} aria-hidden="true" />
                </ToolbarButton>

                <ToolbarButton
                  active={false}
                  label="Widget interaktif"
                  textLabel="Widget"
                  onClick={() =>
                    editor
                      .chain()
                      .focus()
                      .insertContent({
                        type: 'widgetBlock',
                        attrs: { widget_key: 'exponent-growth-explorer', params: null },
                      })
                      .run()
                  }
                >
                  <SlidersHorizontal size={16} strokeWidth={1.75} aria-hidden="true" />
                </ToolbarButton>

                <ToolbarButton
                  active={false}
                  label="Garis pemisah"
                  onClick={() => editor.chain().focus().setHorizontalRule().run()}
                >
                  <Minus size={16} strokeWidth={1.75} aria-hidden="true" />
                </ToolbarButton>
              </>
            )}

            <div className="ml-auto flex items-center gap-1">
              <ToolbarButton
                active={false}
                disabled={!editor.can().undo()}
                label="Urungkan"
                onClick={() => editor.chain().focus().undo().run()}
              >
                <Undo2 size={16} strokeWidth={1.75} aria-hidden="true" />
              </ToolbarButton>
              <ToolbarButton
                active={false}
                disabled={!editor.can().redo()}
                label="Ulangi"
                onClick={() => editor.chain().focus().redo().run()}
              >
                <Redo2 size={16} strokeWidth={1.75} aria-hidden="true" />
              </ToolbarButton>
            </div>
          </div>
        )}
      </div>

      <MathLiveSheet
        open={Boolean(mathModal)}
        initialLatex={mathModal?.initialLatex ?? ''}
        displayMode={mathModal?.displayMode ?? false}
        title={mathModal?.title ?? 'Sisipkan rumus matematika'}
        onClose={() => setMathModal(null)}
        onSave={(normalizedLatex) => {
          const cb = mathModal?.onSave;
          setMathModal(null);
          cb?.(normalizedLatex);
        }}
      />
    </EditorMathRequestContext.Provider>
  );
}

function ToolbarButton({
  active,
  disabled = false,
  highlight = false,
  label,
  textLabel,
  onClick,
  children,
}: {
  active: boolean;
  disabled?: boolean;
  highlight?: boolean;
  label: string;
  textLabel?: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={[
        'inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-[10px] border px-2.5 text-xs font-semibold transition-colors duration-120 disabled:opacity-40',
        active
          ? 'border-[var(--forest)] bg-[var(--forest-soft)] text-[var(--forest)]'
          : highlight
            ? 'border-[var(--forest)] bg-[var(--surface)] text-[var(--forest)] hover:bg-[var(--forest-soft)]'
            : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--forest-soft)]',
      ].join(' ')}
    >
      {children}
      {textLabel && <span>{textLabel}</span>}
    </button>
  );
}
