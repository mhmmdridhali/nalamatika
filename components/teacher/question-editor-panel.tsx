'use client';

import { useState, useTransition } from 'react';
import { AlertCircle, Calculator, Check, Plus, Trash2, X } from 'lucide-react';
import { LazyContentEditor, LazyMathLiveSheet } from '@/components/editor/lazy-content-editor';
import { MathFormula } from '@/components/math/math-formula';
import { Button } from '@/components/ui/button';
import { StatusBanner } from '@/components/ui/status-banner';
import { createQuestionAction, updateQuestionAction } from '@/lib/actions/questions';
import type { ContentDocument, InlineNode } from '@/lib/content/schema';
import type { QuestionType } from '@/lib/content/status';
import type { AnswerSpec, ErrorType } from '@/lib/grading/types';
import { canonicalToLatex } from '@/lib/math/canonical';
import { MASTERY_LEVEL_META } from '@/lib/mastery/rules';
import type {
  MasteryLevel,
  QuestionOptionDraftInput,
  TeacherQuestionItem,
  TeacherQuestionRubricLevel,
} from '@/lib/server/question-service';

export interface QuestionEditorPanelProps {
  unitId: string;
  activityId: string;
  level: MasteryLevel;
  question: TeacherQuestionItem | null;
  canEdit: boolean;
  onSaved: (message: string) => void;
  onCancel: () => void;
}

const QUESTION_TYPE_OPTIONS: Array<{ value: QuestionType; label: string }> = [
  { value: 'mcq', label: 'Pilihan ganda' },
  { value: 'mcq_complex', label: 'Pilihan ganda kompleks' },
  { value: 'short_answer', label: 'Isian singkat (kotak berurutan)' },
  { value: 'essay', label: 'Uraian (Level 4: Mahir)' },
];

const ERROR_TYPE_OPTIONS: Array<{ value: '' | ErrorType; label: string }> = [
  { value: '', label: 'Tanpa label kesalahan' },
  { value: 'concept', label: 'Salah konsep' },
  { value: 'procedure', label: 'Salah prosedur' },
  { value: 'calculation', label: 'Salah hitung' },
  { value: 'interpretation', label: 'Salah interpretasi' },
  { value: 'strategy', label: 'Salah strategi' },
];

const DEFAULT_STEM: ContentDocument = {
  version: 1,
  blocks: [
    { type: 'paragraph', children: [{ type: 'text', text: 'Tuliskan pertanyaan soal...' }] },
  ],
};

const DEFAULT_EXPLANATION: ContentDocument = {
  version: 1,
  blocks: [
    {
      type: 'paragraph',
      children: [{ type: 'text', text: 'Jelaskan langkah penyelesaian dan alasannya...' }],
    },
  ],
};

function defaultOptions(): QuestionOptionDraftInput[] {
  return [
    {
      content: [{ type: 'text', text: 'Opsi A' }],
      isCorrect: true,
      errorType: null,
      feedback: null,
    },
    {
      content: [{ type: 'text', text: 'Opsi B' }],
      isCorrect: false,
      errorType: null,
      feedback: null,
    },
    {
      content: [{ type: 'text', text: 'Opsi C' }],
      isCorrect: false,
      errorType: null,
      feedback: null,
    },
    {
      content: [{ type: 'text', text: 'Opsi D' }],
      isCorrect: false,
      errorType: null,
      feedback: null,
    },
  ];
}

function defaultFields(): AnswerSpec['fields'] {
  return [
    {
      label: 'x',
      answer_type: 'number',
      accepted: ['1'],
      numeric_format: 'any',
      tolerance: 0,
    },
  ];
}

function defaultRubric(): TeacherQuestionRubricLevel[] {
  return [
    { score: 1, criteria: 'Belum tepat — konsep atau langkah utama masih keliru.' },
    { score: 2, criteria: 'Memadai — prosedur benar namun alasan strategi belum lengkap.' },
    { score: 3, criteria: 'Baik — langkah runtut, notasi benar, dan alasan tepat.' },
  ];
}

export function QuestionEditorPanel({
  unitId,
  activityId,
  level,
  question,
  canEdit,
  onSaved,
  onCancel,
}: QuestionEditorPanelProps) {
  const isEditing = Boolean(question);
  const [type, setType] = useState<QuestionType>(
    question?.type ?? (level === 'MST' ? 'short_answer' : 'mcq'),
  );
  const [stemJson, setStemJson] = useState<ContentDocument>(question?.stemJson ?? DEFAULT_STEM);
  const [options, setOptions] = useState<QuestionOptionDraftInput[]>(
    question && question.options.length > 0
      ? question.options.map((o) => ({
          content: o.content,
          isCorrect: o.isCorrect,
          errorType: o.errorType,
          feedback: o.feedback,
        }))
      : defaultOptions(),
  );
  const [fields, setFields] = useState<AnswerSpec['fields']>(
    question?.answerSpec?.fields && question.answerSpec.fields.length > 0
      ? question.answerSpec.fields
      : defaultFields(),
  );
  const [rubricLevels, setRubricLevels] = useState<TeacherQuestionRubricLevel[]>(
    question?.rubricLevels && question.rubricLevels.length === 3
      ? question.rubricLevels
      : defaultRubric(),
  );
  const [explanationJson, setExplanationJson] = useState<ContentDocument>(
    question?.explanationJson ?? DEFAULT_EXPLANATION,
  );
  const [hintText, setHintText] = useState(
    question?.hintJson?.blocks[0]?.type === 'paragraph'
      ? question.hintJson.blocks[0].children
          .filter((n) => n.type === 'text')
          .map((n) => n.text)
          .join('')
      : '',
  );
  const [tags, setTags] = useState<string[]>(question?.tags ?? []);
  const [tagInput, setTagInput] = useState('');
  const [maxPoints, setMaxPoints] = useState(
    String(question?.maxPoints ?? (level === 'MST' ? 3 : 1)),
  );
  const [partialCredit, setPartialCredit] = useState(question?.partialCredit ?? false);
  const [shuffleOptions, setShuffleOptions] = useState(question?.shuffleOptions ?? true);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // MathLive sheet untuk opsi jawaban
  const [optionMathIdx, setOptionMathIdx] = useState<number | null>(null);

  const isChoice = type === 'mcq' || type === 'mcq_complex';
  const correctCount = options.filter((o) => o.isCorrect).length;
  const choiceWarning =
    type === 'mcq' && correctCount !== 1
      ? `Pilihan ganda wajib memiliki tepat 1 jawaban benar (saat ini ${correctCount}).`
      : type === 'mcq_complex' && correctCount < 1
        ? 'Pilihan ganda kompleks wajib memiliki minimal 1 jawaban benar.'
        : null;

  function addTag() {
    const clean = tagInput
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-]/g, '');
    if (!clean) return;
    if (!tags.includes(clean) && tags.length < 10) {
      setTags([...tags, clean]);
    }
    setTagInput('');
  }

  function toggleOptionCorrect(index: number) {
    setOptions((prev) =>
      prev.map((opt, idx) => {
        if (type === 'mcq') {
          return { ...opt, isCorrect: idx === index };
        }
        return idx === index ? { ...opt, isCorrect: !opt.isCorrect } : opt;
      }),
    );
  }

  function updateOptionText(index: number, plainText: string) {
    setOptions((prev) =>
      prev.map((opt, idx) => {
        if (idx !== index) return opt;
        const mathNodes = opt.content.filter((n) => n.type === 'math');
        const next: InlineNode[] = [];
        if (plainText) next.push({ type: 'text', text: plainText });
        for (const m of mathNodes) {
          if (next.length > 0) next.push({ type: 'text', text: ' ' });
          next.push(m);
        }
        return {
          ...opt,
          content: next.length > 0 ? next : [{ type: 'text', text: '' }],
        };
      }),
    );
  }

  function appendOptionMath(index: number, latex: string) {
    setOptions((prev) =>
      prev.map((opt, idx) => {
        if (idx !== index) return opt;
        const clean = opt.content.filter((n) => !(n.type === 'text' && n.text === ''));
        if (clean.length > 0) clean.push({ type: 'text', text: ' ' });
        clean.push({ type: 'math', latex });
        return { ...opt, content: clean };
      }),
    );
  }

  function removeOptionMath(optIdx: number, mathIndex: number) {
    setOptions((prev) =>
      prev.map((opt, idx) => {
        if (idx !== optIdx) return opt;
        let seen = 0;
        const next = opt.content.filter((n) => {
          if (n.type !== 'math') return true;
          const keep = seen !== mathIndex;
          seen += 1;
          return keep;
        });
        return { ...opt, content: next.length > 0 ? next : [{ type: 'text', text: '' }] };
      }),
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsedMaxPoints = Number(maxPoints);
    const payload = {
      activityId,
      type,
      stemJson,
      maxPoints: Number.isFinite(parsedMaxPoints) && parsedMaxPoints >= 0 ? parsedMaxPoints : 1,
      partialCredit: type === 'mcq_complex' || type === 'short_answer' ? partialCredit : false,
      shuffleOptions: isChoice ? shuffleOptions : false,
      tags,
      options: isChoice ? options : [],
      answerSpec: type === 'short_answer' ? { fields } : null,
      explanationJson:
        explanationJson.blocks.length > 0
          ? explanationJson
          : type === 'essay'
            ? null
            : DEFAULT_EXPLANATION,
      hintJson: hintText.trim()
        ? {
            version: 1 as const,
            blocks: [
              {
                type: 'paragraph' as const,
                children: [{ type: 'text' as const, text: hintText.trim() }],
              },
            ],
          }
        : null,
      rubricLevels: type === 'essay' ? rubricLevels : [],
    };

    startTransition(async () => {
      const res =
        isEditing && question
          ? await updateQuestionAction(unitId, question.id, payload)
          : await createQuestionAction(unitId, payload);

      if (!res.ok) {
        setError(res.error);
        return;
      }

      const resetNotice =
        'resetToDraft' in res && res.resetToDraft
          ? ' Soal dikembalikan ke status Konsep karena isinya berubah.'
          : '';
      onSaved((isEditing ? 'Perubahan soal disimpan.' : 'Soal baru ditambahkan.') + resetNotice);
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-[16px] border-2 border-[var(--forest)] bg-[var(--surface)] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
        <div>
          <h3 className="font-display text-lg font-bold text-[var(--ink)]">
            {isEditing
              ? 'Sunting soal'
              : `Tambah soal baru (${MASTERY_LEVEL_META[level].fullLabel})`}
          </h3>
          <p className="text-xs text-[var(--ink-muted)]">
            Gunakan tombol Rumus untuk menyisipkan notasi matematika secara visual.
          </p>
        </div>

        <button
          type="button"
          onClick={onCancel}
          aria-label="Tutup editor soal"
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] text-[var(--ink-muted)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
        >
          <X size={20} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      {error && <StatusBanner tone="bad">{error}</StatusBanner>}

      {/* Tipe, poin, dan opsi perilaku */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="q-type" className="block text-sm font-semibold text-[var(--ink)]">
            Tipe soal
          </label>
          <select
            id="q-type"
            disabled={!canEdit}
            value={type}
            onChange={(e) => setType(e.target.value as QuestionType)}
            className="min-h-[48px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-base text-[var(--ink)]"
          >
            {QUESTION_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="q-points" className="block text-sm font-semibold text-[var(--ink)]">
            Poin maksimal
          </label>
          <input
            id="q-points"
            type="number"
            min={0}
            max={100}
            step={0.5}
            disabled={!canEdit}
            value={maxPoints}
            onChange={(e) => setMaxPoints(e.target.value)}
            className="min-h-[48px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-base text-[var(--ink)]"
          />
        </div>
      </div>

      {/* Batang soal (TipTap compact + MathLive) */}
      <div className="space-y-1.5">
        <p className="text-sm font-semibold text-[var(--ink)]">Pertanyaan soal</p>
        <LazyContentEditor
          key={`stem-${question?.id ?? 'new'}`}
          value={stemJson}
          onChange={setStemJson}
          disabled={!canEdit}
          mode="compact"
          ariaLabel="Pertanyaan soal"
        />
      </div>

      {/* Builder Pilihan Ganda / PG Kompleks */}
      {isChoice && (
        <div className="space-y-3 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-[var(--ink)]">Opsi jawaban</p>
              <p className="text-xs text-[var(--ink-muted)]">
                {type === 'mcq'
                  ? 'Pilih tepat satu jawaban benar.'
                  : 'Centang semua pernyataan yang benar.'}
              </p>
            </div>
            {canEdit && options.length < 6 && (
              <Button
                type="button"
                variant="secondary"
                onClick={() =>
                  setOptions([
                    ...options,
                    {
                      content: [
                        { type: 'text', text: `Opsi ${String.fromCharCode(65 + options.length)}` },
                      ],
                      isCorrect: false,
                      errorType: null,
                      feedback: null,
                    },
                  ])
                }
              >
                <Plus size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Tambah opsi</span>
              </Button>
            )}
          </div>

          {choiceWarning && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-[10px] border border-[var(--bad)] bg-[var(--bad-soft)] px-3 py-2 text-xs font-semibold text-[var(--bad)]"
            >
              <AlertCircle size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{choiceWarning}</span>
            </div>
          )}

          <div className="space-y-2.5">
            {options.map((opt, idx) => {
              const letter = String.fromCharCode(65 + idx);
              const plainText = opt.content
                .filter((n) => n.type === 'text')
                .map((n) => n.text)
                .join('');
              const mathParts = opt.content.filter(
                (n): n is { type: 'math'; latex: string } => n.type === 'math',
              );

              return (
                <div
                  key={`opt-edit-${idx}`}
                  className={[
                    'space-y-2 rounded-[12px] border p-3',
                    opt.isCorrect
                      ? 'border-[var(--forest)] bg-[var(--forest-soft)]/50'
                      : 'border-[var(--line)] bg-[var(--surface)]',
                  ].join(' ')}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => toggleOptionCorrect(idx)}
                      aria-pressed={opt.isCorrect}
                      className={[
                        'inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border px-3 text-xs font-bold',
                        opt.isCorrect
                          ? 'border-[var(--forest)] bg-[var(--forest)] text-[var(--on-forest)]'
                          : 'border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)]',
                      ].join(' ')}
                    >
                      <Check size={14} strokeWidth={2} aria-hidden="true" />
                      <span>
                        {letter} · {opt.isCorrect ? 'Benar' : 'Tandai benar'}
                      </span>
                    </button>

                    <input
                      type="text"
                      disabled={!canEdit}
                      value={plainText}
                      onChange={(e) => updateOptionText(idx, e.target.value)}
                      placeholder={`Teks opsi ${letter}`}
                      aria-label={`Teks opsi ${letter}`}
                      className="min-h-[44px] min-w-[160px] flex-1 rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)]"
                    />

                    {canEdit && (
                      <>
                        <button
                          type="button"
                          onClick={() => setOptionMathIdx(idx)}
                          aria-label={`Sisipkan rumus ke opsi ${letter}`}
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-[10px] border border-[var(--line-strong)] bg-[var(--paper)] px-2.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--forest-soft)]"
                        >
                          <Calculator size={14} strokeWidth={1.75} aria-hidden="true" />
                          <span>Rumus</span>
                        </button>
                        {options.length > 2 && (
                          <button
                            type="button"
                            onClick={() => setOptions(options.filter((_, i) => i !== idx))}
                            aria-label={`Hapus opsi ${letter}`}
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)]"
                          >
                            <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                          </button>
                        )}
                      </>
                    )}
                  </div>

                  {mathParts.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 rounded-[8px] border border-[var(--line)] bg-[var(--paper)] px-2.5 py-1.5">
                      <span className="text-[11px] text-[var(--ink-muted)]">Rumus opsi:</span>
                      {mathParts.map((m, mIdx) => (
                        <span
                          key={`opt-m-${idx}-${mIdx}`}
                          className="inline-flex items-center gap-1 rounded border border-[var(--line)] bg-[var(--surface)] px-2 py-0.5 text-sm"
                        >
                          <MathFormula latex={m.latex} />
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => removeOptionMath(idx, mIdx)}
                              aria-label={`Hapus rumus ${mIdx + 1} pada opsi ${letter}`}
                              className="text-xs font-bold text-[var(--bad)]"
                            >
                              ×
                            </button>
                          )}
                        </span>
                      ))}
                    </div>
                  )}

                  {!opt.isCorrect && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <select
                        disabled={!canEdit}
                        value={opt.errorType ?? ''}
                        onChange={(e) => {
                          const val = (e.target.value || null) as ErrorType | null;
                          setOptions((prev) =>
                            prev.map((o, i) => (i === idx ? { ...o, errorType: val } : o)),
                          );
                        }}
                        aria-label={`Jenis kesalahan pengecoh ${letter}`}
                        className="min-h-[44px] rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-2.5 text-xs text-[var(--ink)]"
                      >
                        {ERROR_TYPE_OPTIONS.map((et) => (
                          <option key={et.value} value={et.value}>
                            {et.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={opt.feedback ?? ''}
                        onChange={(e) =>
                          setOptions((prev) =>
                            prev.map((o, i) =>
                              i === idx ? { ...o, feedback: e.target.value } : o,
                            ),
                          )
                        }
                        placeholder="Umpan balik bila siswa memilih opsi ini (opsional)"
                        aria-label={`Umpan balik pengecoh ${letter}`}
                        className="min-h-[44px] rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-3 text-xs text-[var(--ink)] sm:col-span-2"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-4 pt-1">
            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-medium text-[var(--ink)]">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={shuffleOptions}
                onChange={(e) => setShuffleOptions(e.target.checked)}
                className="h-4 w-4 rounded"
              />
              <span>Acak urutan opsi saat sesi</span>
            </label>

            {type === 'mcq_complex' && (
              <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-medium text-[var(--ink)]">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={partialCredit}
                  onChange={(e) => setPartialCredit(e.target.checked)}
                  className="h-4 w-4 rounded"
                />
                <span>Skor parsial (proporsional)</span>
              </label>
            )}
          </div>
        </div>
      )}

      {/* Builder Isian Singkat Multi-Kotak Berurutan */}
      {type === 'short_answer' && (
        <div className="space-y-3 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-[var(--ink)]">
                Kotak jawaban berurutan (1..n kotak)
              </p>
              <p className="text-xs text-[var(--ink-muted)]">
                Setiap nilai yang berbeda diletakkan di kotak terpisah, bukan digabung dengan koma.
              </p>
            </div>
            {canEdit && fields.length < 8 && (
              <Button
                type="button"
                variant="secondary"
                onClick={() =>
                  setFields([
                    ...fields,
                    {
                      label: `Kotak ${fields.length + 1}`,
                      answer_type: 'number',
                      accepted: ['0'],
                      numeric_format: 'any',
                      tolerance: 0,
                    },
                  ])
                }
              >
                <Plus size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Tambah kotak</span>
              </Button>
            )}
          </div>

          <div className="space-y-3">
            {fields.map((field, fIdx) => (
              <div
                key={`field-${fIdx}`}
                className="space-y-2.5 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--forest)]">Kotak {fIdx + 1}</span>
                  {canEdit && fields.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setFields(fields.filter((_, idx) => idx !== fIdx))}
                      className="text-xs font-semibold text-[var(--bad)] hover:underline"
                    >
                      Hapus kotak
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={field.label}
                    onChange={(e) =>
                      setFields((prev) =>
                        prev.map((f, i) => (i === fIdx ? { ...f, label: e.target.value } : f)),
                      )
                    }
                    placeholder="Label (mis. x)"
                    aria-label={`Label kotak ${fIdx + 1}`}
                    className="min-h-[44px] rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)]"
                  />

                  <select
                    disabled={!canEdit}
                    value={field.answer_type}
                    onChange={(e) =>
                      setFields((prev) =>
                        prev.map((f, i) =>
                          i === fIdx
                            ? {
                                ...f,
                                answer_type: e.target.value as 'number' | 'text' | 'expression',
                              }
                            : f,
                        ),
                      )
                    }
                    aria-label={`Tipe nilai kotak ${fIdx + 1}`}
                    className="min-h-[44px] rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 text-xs text-[var(--ink)]"
                  >
                    <option value="number">Angka / pecahan</option>
                    <option value="expression">Ekspresi rumus</option>
                    <option value="text">Teks</option>
                  </select>

                  <select
                    disabled={!canEdit || field.answer_type !== 'number'}
                    value={field.numeric_format ?? 'any'}
                    onChange={(e) =>
                      setFields((prev) =>
                        prev.map((f, i) =>
                          i === fIdx
                            ? { ...f, numeric_format: e.target.value as 'any' | 'integer' }
                            : f,
                        ),
                      )
                    }
                    aria-label={`Format angka kotak ${fIdx + 1}`}
                    className="min-h-[44px] rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-2.5 text-xs text-[var(--ink)] disabled:opacity-50"
                  >
                    <option value="any">Bebas (desimal/pecahan)</option>
                    <option value="integer">Bilangan bulat</option>
                  </select>

                  <input
                    type="number"
                    min={0}
                    step={0.01}
                    disabled={!canEdit || field.answer_type !== 'number'}
                    value={field.tolerance ?? 0}
                    onChange={(e) =>
                      setFields((prev) =>
                        prev.map((f, i) =>
                          i === fIdx
                            ? { ...f, tolerance: Math.max(0, Number(e.target.value) || 0) }
                            : f,
                        ),
                      )
                    }
                    placeholder="Toleransi (0)"
                    aria-label={`Toleransi kotak ${fIdx + 1}`}
                    className="min-h-[44px] rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-xs text-[var(--ink)] disabled:opacity-50"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[var(--ink-muted)]">
                    Jawaban yang diterima (pisahkan alternatif dengan tanda ||, mis. 1/2 || 0,5)
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={field.accepted.join(' || ')}
                    onChange={(e) => {
                      const list = e.target.value
                        .split('||')
                        .map((s) => s.trim())
                        .filter(Boolean);
                      setFields((prev) =>
                        prev.map((f, i) =>
                          i === fIdx ? { ...f, accepted: list.length > 0 ? list : [''] } : f,
                        ),
                      );
                    }}
                    aria-label={`Jawaban sah kotak ${fIdx + 1}`}
                    className="min-h-[44px] w-full rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)]"
                  />
                  {field.answer_type !== 'text' && field.accepted[0] && (
                    <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-[var(--ink-muted)]">
                      <span>Pratinjau bentuk kanonik:</span>
                      {field.accepted.filter(Boolean).map((ans, aIdx) => (
                        <span
                          key={`acc-prev-${aIdx}`}
                          className="rounded border border-[var(--line)] bg-[var(--paper)] px-2 py-0.5 text-[var(--ink)]"
                        >
                          <MathFormula latex={canonicalToLatex(ans)} />
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-medium text-[var(--ink)]">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={partialCredit}
              onChange={(e) => setPartialCredit(e.target.checked)}
              className="h-4 w-4 rounded"
            />
            <span>Berikan skor parsial bila sebagian kotak benar</span>
          </label>
        </div>
      )}

      {/* Builder Rubrik Uraian 3 Tingkat */}
      {type === 'essay' && (
        <div className="space-y-3 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-4">
          <div>
            <p className="text-sm font-semibold text-[var(--ink)]">
              Rubrik penilaian guru (3 tingkat)
            </p>
            <p className="text-xs text-[var(--ink-muted)]">
              Uraian dinilai manual oleh guru dan tidak menahan ketercapaian indikator Level 4.
            </p>
          </div>
          {([1, 2, 3] as const).map((score) => {
            const entry = rubricLevels.find((r) => r.score === score);
            const label =
              score === 1 ? '1 · Belum tepat' : score === 2 ? '2 · Memadai' : '3 · Baik';
            return (
              <div key={`rubric-${score}`} className="space-y-1">
                <label
                  htmlFor={`rubric-input-${score}`}
                  className="block text-xs font-semibold text-[var(--ink)]"
                >
                  {label}
                </label>
                <input
                  id={`rubric-input-${score}`}
                  type="text"
                  disabled={!canEdit}
                  value={entry?.criteria ?? ''}
                  onChange={(e) =>
                    setRubricLevels((prev) => {
                      const others = prev.filter((r) => r.score !== score);
                      return [...others, { score, criteria: e.target.value }].sort(
                        (a, b) => a.score - b.score,
                      );
                    })
                  }
                  className="min-h-[44px] w-full rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)]"
                />
              </div>
            );
          })}
        </div>
      )}

      {/* Pembahasan (wajib non-uraian) */}
      <div className="space-y-1.5">
        <p className="text-sm font-semibold text-[var(--ink)]">
          Pembahasan langkah demi langkah{' '}
          {type === 'essay' ? '(opsional)' : '(wajib untuk soal otomatis)'}
        </p>
        <LazyContentEditor
          key={`exp-${question?.id ?? 'new'}`}
          value={explanationJson}
          onChange={setExplanationJson}
          disabled={!canEdit}
          mode="compact"
          ariaLabel="Pembahasan soal"
        />
      </div>

      {/* Petunjuk opsional & Tag topik */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="q-hint" className="block text-sm font-semibold text-[var(--ink)]">
            Petunjuk singkat (opsional)
          </label>
          <input
            id="q-hint"
            type="text"
            disabled={!canEdit}
            value={hintText}
            onChange={(e) => setHintText(e.target.value)}
            placeholder="Mis. Ingat sifat perkalian pangkat..."
            className="min-h-[48px] w-full rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm text-[var(--ink)]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="q-tag-input" className="block text-sm font-semibold text-[var(--ink)]">
            Tag topik (untuk bagian Perlu diperkuat)
          </label>
          <div className="flex gap-2">
            <input
              id="q-tag-input"
              type="text"
              disabled={!canEdit}
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addTag();
                }
              }}
              placeholder="Mis. sifat-logaritma"
              className="min-h-[48px] flex-1 rounded-[12px] border border-[var(--line-strong)] bg-[var(--surface)] px-3.5 text-sm text-[var(--ink)]"
            />
            {canEdit && (
              <Button type="button" variant="secondary" onClick={addTag}>
                Tambah tag
              </Button>
            )}
          </div>
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--paper)] px-2.5 py-1 text-xs font-semibold text-[var(--ink)]"
                >
                  <span>{tag}</span>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => setTags(tags.filter((t) => t !== tag))}
                      aria-label={`Hapus tag ${tag}`}
                      className="ml-0.5 text-[var(--bad)]"
                    >
                      ×
                    </button>
                  )}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2.5 border-t border-[var(--line)] pt-4">
        {canEdit && (
          <Button type="submit" variant="primary" loading={isPending} loadingText="Menyimpan...">
            {isEditing ? 'Simpan soal' : 'Tambahkan soal'}
          </Button>
        )}
        <Button type="button" variant="secondary" onClick={onCancel} disabled={isPending}>
          {canEdit ? 'Batal' : 'Tutup'}
        </Button>
      </div>

      <LazyMathLiveSheet
        open={optionMathIdx !== null}
        displayMode={false}
        title="Sisipkan rumus ke opsi jawaban"
        onClose={() => setOptionMathIdx(null)}
        onSave={(latex) => {
          if (optionMathIdx !== null) {
            appendOptionMath(optionMathIdx, latex);
          }
          setOptionMathIdx(null);
        }}
      />
    </form>
  );
}
