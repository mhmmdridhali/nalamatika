import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseNalaMd } from '../nala-md';

describe('Nala-MD parser (PRD 9.2 & Spec 12)', () => {
  it('parses real AI Kit example file docs/ai-kit/contoh-keluaran-ai.nala.md with zero errors', () => {
    const examplePath = path.resolve(process.cwd(), 'docs/ai-kit/contoh-keluaran-ai.nala.md');
    const source = fs.readFileSync(examplePath, 'utf8');
    const result = parseNalaMd(source);

    expect(result.issues.filter((i) => i.severity === 'error')).toEqual([]);
    expect(result.ok).toBe(true);
    expect(result.units).toHaveLength(1);
    expect(result.units[0]?.code).toBe('X-02');
    expect(result.units[0]?.grade).toBe(10);
    expect(result.units[0]?.learningObjectives.length).toBeGreaterThanOrEqual(3);

    expect(result.activities.map((a) => a.kind)).toEqual(['MAT', 'EX', 'REF']);
    expect(result.questions).toHaveLength(5);
    expect(result.questions.map((q) => q.level)).toEqual(['FND', 'APP', 'ADV', 'MST', 'MST']);
    expect(result.questions.map((q) => q.type)).toEqual([
      'mcq',
      'short_answer',
      'mcq_complex',
      'short_answer',
      'essay',
    ]);

    const appQuestion = result.questions[1];
    expect(appQuestion?.fields).toHaveLength(2);
    expect(appQuestion?.fields[1]?.accepted).toEqual(['1/5', '0,2']);

    const essayQuestion = result.questions[4];
    expect(essayQuestion?.rubric).toHaveLength(3);
  });

  it('reports clear block-numbered errors for invalid questions and formulas', () => {
    const badSource = `# unit: X-01

## soal | level: FND | tipe: pilihan_ganda | tag: eksponen
Berapakah $2^{3$ ?
- [x] 8
- [x] 6

## soal | level: APP | tipe: isian | tag: akar
Tentukan nilai x.
> pembahasan: Lupa menyertakan kotak.

## soal | level: MST | tipe: uraian | tag: pemodelan
Jelaskan alasanmu.

## materi: Uji Keamanan
<script>alert(1)</script>
`;

    const result = parseNalaMd(badSource);
    expect(result.ok).toBe(false);

    const errors = result.issues.filter((i) => i.severity === 'error');
    expect(errors.length).toBeGreaterThanOrEqual(5);

    // Block 1: broken LaTeX + 2 correct options + missing pembahasan
    expect(errors.some((e) => e.blockIndex === 1 && e.message.includes('tanda kurung'))).toBe(true);
    expect(
      errors.some((e) => e.blockIndex === 1 && e.message.includes('tepat 1 jawaban benar')),
    ).toBe(true);
    expect(errors.some((e) => e.blockIndex === 1 && e.message.includes('pembahasan'))).toBe(true);

    // Block 2: short_answer missing kotak:
    expect(errors.some((e) => e.blockIndex === 2 && e.message.includes('kotak:'))).toBe(true);

    // Block 3: essay missing rubrik
    expect(
      errors.some((e) => e.blockIndex === 3 && e.message.includes('rubrik tiga tingkat')),
    ).toBe(true);

    // Block 4: raw HTML rejected
    expect(errors.some((e) => e.blockIndex === 4 && e.message.includes('HTML atau skrip'))).toBe(
      true,
    );
  });
});
