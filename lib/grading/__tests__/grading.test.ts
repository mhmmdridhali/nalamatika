import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import {
  computeAttemptSummary,
  gradeQuestion,
  matchesExpressionAnswer,
  matchesNumericAnswer,
  matchesTextAnswer,
  normalizeExpressionCanonical,
  normalizeTextAnswer,
  parseNumberCandidates,
  studentResponseSchema,
} from '../index';

const OPT_A = '11111111-1111-4111-8111-111111111101';
const OPT_B = '11111111-1111-4111-8111-111111111102';
const OPT_C = '11111111-1111-4111-8111-111111111103';
const OPT_D = '11111111-1111-4111-8111-111111111104';

describe('lib/grading — FR-GRD-5 & mesin penilaian murni (≥ 40 kasus uji)', () => {
  // 1–4: Pilihan ganda (mcq)
  it('1. mcq: menilai jawaban benar penuh', () => {
    const res = gradeQuestion({
      type: 'mcq',
      maxPoints: 1,
      partialCredit: false,
      correctOptionIds: [OPT_B],
      response: { type: 'mcq', selectedOptionId: OPT_B },
    });
    expect(res).toMatchObject({
      outcome: 'correct',
      isCorrect: true,
      pointsAwarded: 1,
      reviewStatus: 'na',
    });
  });

  it('2. mcq: menilai pilihan salah dan menyertakan error_type serta feedback option_meta', () => {
    const res = gradeQuestion({
      type: 'mcq',
      maxPoints: 2,
      partialCredit: false,
      correctOptionIds: [OPT_B],
      optionMeta: {
        [OPT_A]: {
          error_type: 'procedure',
          feedback: 'Sepertinya kamu menghitung beda barisan dengan terbalik.',
        },
      },
      response: { type: 'mcq', selectedOptionId: OPT_A },
    });
    expect(res).toMatchObject({
      outcome: 'incorrect',
      isCorrect: false,
      pointsAwarded: 0,
      errorType: 'procedure',
      optionFeedback: 'Sepertinya kamu menghitung beda barisan dengan terbalik.',
    });
  });

  it('3. mcq: mengembalikan errorType null saat option_meta tidak diisi', () => {
    const res = gradeQuestion({
      type: 'mcq',
      maxPoints: 1,
      partialCredit: false,
      correctOptionIds: [OPT_B],
      response: { type: 'mcq', selectedOptionId: OPT_C },
    });
    expect(res.isCorrect).toBe(false);
    expect(res.errorType).toBeNull();
    expect(res.optionFeedback).toBeNull();
  });

  it('4. mcq: menangani ketiadaan kunci secara aman sebagai salah', () => {
    const res = gradeQuestion({
      type: 'mcq',
      maxPoints: 1,
      partialCredit: false,
      correctOptionIds: [],
      response: { type: 'mcq', selectedOptionId: OPT_A },
    });
    expect(res.isCorrect).toBe(false);
    expect(res.pointsAwarded).toBe(0);
  });

  // 5–13: Pilihan ganda kompleks (mcq_complex)
  it('5. mcq_complex all-or-nothing: himpunan cocok dengan urutan berbeda tetap benar', () => {
    const res = gradeQuestion({
      type: 'mcq_complex',
      maxPoints: 1,
      partialCredit: false,
      correctOptionIds: [OPT_A, OPT_C],
      response: { type: 'mcq_complex', selectedOptionIds: [OPT_C, OPT_A] },
    });
    expect(res).toMatchObject({ outcome: 'correct', isCorrect: true, pointsAwarded: 1 });
  });

  it('6. mcq_complex all-or-nothing: memilih kurang satu opsi bernilai 0', () => {
    const res = gradeQuestion({
      type: 'mcq_complex',
      maxPoints: 1,
      partialCredit: false,
      correctOptionIds: [OPT_A, OPT_C],
      response: { type: 'mcq_complex', selectedOptionIds: [OPT_A] },
    });
    expect(res).toMatchObject({ outcome: 'incorrect', isCorrect: false, pointsAwarded: 0 });
  });

  it('7. mcq_complex all-or-nothing: memilih satu pengecoh tambahan bernilai 0', () => {
    const res = gradeQuestion({
      type: 'mcq_complex',
      maxPoints: 1,
      partialCredit: false,
      correctOptionIds: [OPT_A, OPT_C],
      response: { type: 'mcq_complex', selectedOptionIds: [OPT_A, OPT_C, OPT_D] },
    });
    expect(res).toMatchObject({ outcome: 'incorrect', isCorrect: false, pointsAwarded: 0 });
  });

  it('8. mcq_complex all-or-nothing: tanpa pilihan apa pun bernilai 0', () => {
    const res = gradeQuestion({
      type: 'mcq_complex',
      maxPoints: 1,
      partialCredit: false,
      correctOptionIds: [OPT_A, OPT_C],
      response: { type: 'mcq_complex', selectedOptionIds: [] },
    });
    expect(res).toMatchObject({ outcome: 'incorrect', isCorrect: false, pointsAwarded: 0 });
  });

  it('9. mcq_complex partial_credit: memilih 1 dari 2 benar tanpa salah memberi 0.5', () => {
    const res = gradeQuestion({
      type: 'mcq_complex',
      maxPoints: 1,
      partialCredit: true,
      correctOptionIds: [OPT_A, OPT_C],
      response: { type: 'mcq_complex', selectedOptionIds: [OPT_A] },
    });
    expect(res).toMatchObject({ outcome: 'partial', isCorrect: false, pointsAwarded: 0.5 });
  });

  it('10. mcq_complex partial_credit: 2 benar dikurangi 1 salah dari 2 kunci memberi 0.5', () => {
    const res = gradeQuestion({
      type: 'mcq_complex',
      maxPoints: 2,
      partialCredit: true,
      correctOptionIds: [OPT_A, OPT_C],
      response: { type: 'mcq_complex', selectedOptionIds: [OPT_A, OPT_C, OPT_D] },
    });
    // (2 - 1) / 2 * 2 = 1
    expect(res).toMatchObject({ outcome: 'partial', isCorrect: false, pointsAwarded: 1 });
  });

  it('11. mcq_complex partial_credit: penalti lebih banyak salah diklaim minimum 0', () => {
    const res = gradeQuestion({
      type: 'mcq_complex',
      maxPoints: 1,
      partialCredit: true,
      correctOptionIds: [OPT_A],
      response: { type: 'mcq_complex', selectedOptionIds: [OPT_B, OPT_C, OPT_D] },
    });
    expect(res).toMatchObject({ outcome: 'incorrect', isCorrect: false, pointsAwarded: 0 });
  });

  it('12. mcq_complex partial_credit: semua benar tanpa salah memberi poin penuh', () => {
    const res = gradeQuestion({
      type: 'mcq_complex',
      maxPoints: 3,
      partialCredit: true,
      correctOptionIds: [OPT_A, OPT_B, OPT_D],
      response: { type: 'mcq_complex', selectedOptionIds: [OPT_D, OPT_A, OPT_B] },
    });
    expect(res).toMatchObject({ outcome: 'correct', isCorrect: true, pointsAwarded: 3 });
  });

  it('13. mcq_complex: duplikat ID pilihan di payload klien dide-duplikasi', () => {
    const res = gradeQuestion({
      type: 'mcq_complex',
      maxPoints: 1,
      partialCredit: true,
      correctOptionIds: [OPT_A, OPT_C],
      response: { type: 'mcq_complex', selectedOptionIds: [OPT_A, OPT_A] },
    });
    expect(res.pointsAwarded).toBe(0.5);
  });

  // 14–22: Isian singkat multi-kotak berurutan
  it('14. short_answer multi-kotak: "2, 8" pada dua kotak berurutan dinilai benar', () => {
    const res = gradeQuestion({
      type: 'short_answer',
      maxPoints: 1,
      partialCredit: false,
      answerSpec: {
        fields: [
          { label: 'x', answer_type: 'number', accepted: ['2'] },
          { label: 'y', answer_type: 'number', accepted: ['8'] },
        ],
      },
      response: { type: 'short_answer', values: ['2', '8'] },
    });
    expect(res).toMatchObject({ outcome: 'correct', isCorrect: true, pointsAwarded: 1 });
  });

  it('15. short_answer multi-kotak: urutan terbalik ("8, 2") dinilai salah', () => {
    const res = gradeQuestion({
      type: 'short_answer',
      maxPoints: 1,
      partialCredit: false,
      answerSpec: {
        fields: [
          { label: 'x', answer_type: 'number', accepted: ['2'] },
          { label: 'y', answer_type: 'number', accepted: ['8'] },
        ],
      },
      response: { type: 'short_answer', values: ['8', '2'] },
    });
    expect(res).toMatchObject({ outcome: 'incorrect', isCorrect: false, pointsAwarded: 0 });
    expect(res.fieldResults?.map((f) => f.isCorrect)).toEqual([false, false]);
  });

  it('16. short_answer: kotak kosong selalu dinilai salah', () => {
    const res = gradeQuestion({
      type: 'short_answer',
      maxPoints: 1,
      partialCredit: false,
      answerSpec: {
        fields: [{ label: 'x', answer_type: 'number', accepted: ['0'] }],
      },
      response: { type: 'short_answer', values: ['   '] },
    });
    expect(res).toMatchObject({ outcome: 'incorrect', isCorrect: false, pointsAwarded: 0 });
  });

  it('17. short_answer: jumlah kotak jawaban kurang dari spesifikasi tetap salah di kotak yang hilang', () => {
    const res = gradeQuestion({
      type: 'short_answer',
      maxPoints: 1,
      partialCredit: false,
      answerSpec: {
        fields: [
          { label: 'x', answer_type: 'number', accepted: ['2'] },
          { label: 'y', answer_type: 'number', accepted: ['8'] },
        ],
      },
      response: { type: 'short_answer', values: ['2'] },
    });
    expect(res.isCorrect).toBe(false);
    expect(res.fieldResults?.[0]?.isCorrect).toBe(true);
    expect(res.fieldResults?.[1]?.isCorrect).toBe(false);
  });

  it('18. short_answer partial_credit: 1 dari 2 kotak benar mendapat 0.5 poin', () => {
    const res = gradeQuestion({
      type: 'short_answer',
      maxPoints: 2,
      partialCredit: true,
      answerSpec: {
        fields: [
          { label: 'x', answer_type: 'number', accepted: ['2'] },
          { label: 'y', answer_type: 'number', accepted: ['8'] },
        ],
      },
      response: { type: 'short_answer', values: ['2', '9'] },
    });
    expect(res).toMatchObject({ outcome: 'partial', isCorrect: false, pointsAwarded: 1 });
  });

  it('19. short_answer: jawaban alternatif per kotak diterima', () => {
    const res = gradeQuestion({
      type: 'short_answer',
      maxPoints: 1,
      partialCredit: false,
      answerSpec: {
        fields: [
          { label: 'Akar', answer_type: 'text', accepted: ['tidak ada', 'himpunan kosong'] },
        ],
      },
      response: { type: 'short_answer', values: ['  HIMPUNAN   KOSONG  '] },
    });
    expect(res.isCorrect).toBe(true);
  });

  it('20. short_answer: koma tunggal pada satu kotak TIDAK memisahkan dua alternatif', () => {
    const res = gradeQuestion({
      type: 'short_answer',
      maxPoints: 1,
      partialCredit: false,
      answerSpec: {
        fields: [
          { label: 'x', answer_type: 'number', accepted: ['2'] },
          { label: 'y', answer_type: 'number', accepted: ['8'] },
        ],
      },
      response: { type: 'short_answer', values: ['2, 8', '8'] },
    });
    expect(res.isCorrect).toBe(false);
    expect(res.fieldResults?.[0]?.isCorrect).toBe(false);
  });

  it('21. short_answer: tidak ada answer_spec aman mengembalikan salah', () => {
    const res = gradeQuestion({
      type: 'short_answer',
      maxPoints: 1,
      partialCredit: false,
      answerSpec: null,
      response: { type: 'short_answer', values: ['5'] },
    });
    expect(res.isCorrect).toBe(false);
    expect(res.pointsAwarded).toBe(0);
  });

  it('22. short_answer: kombinasi kotak campuran number + expression dinilai sesuai tipenya', () => {
    const res = gradeQuestion({
      type: 'short_answer',
      maxPoints: 1,
      partialCredit: false,
      answerSpec: {
        fields: [
          { label: 'Basis', answer_type: 'number', accepted: ['0.5'] },
          { label: 'Bentuk', answer_type: 'expression', accepted: ['log_2(8)'] },
        ],
      },
      response: { type: 'short_answer', values: ['1/2', 'log_(2)(8)'] },
    });
    expect(res.isCorrect).toBe(true);
  });

  // 23–36: Normalisasi angka, pecahan rasional eksak, desimal koma/titik, ambiguitas 1.500, toleransi
  it('23. numerik: 0,5 = 0.5 = 1/2 = 2/4 secara rasional eksak', () => {
    expect(matchesNumericAnswer('0,5', ['1/2'])).toBe(true);
    expect(matchesNumericAnswer('0.5', ['1/2'])).toBe(true);
    expect(matchesNumericAnswer('1/2', ['0,5'])).toBe(true);
    expect(matchesNumericAnswer('2/4', ['0.5'])).toBe(true);
    expect(matchesNumericAnswer('0,500', ['1/2'])).toBe(true);
  });

  it('24. numerik: pecahan dengan spasi dan minus Unicode "− 3 / 4" = "-0,75"', () => {
    expect(matchesNumericAnswer('− 3 / 4', ['-0,75'])).toBe(true);
    expect(matchesNumericAnswer('3/-4', ['-3/4'])).toBe(true);
  });

  it('25. numerik: penyebut nol "1/0" ditolak dengan aman', () => {
    expect(parseNumberCandidates('1/0')).toEqual([]);
    expect(matchesNumericAnswer('1/0', ['0'])).toBe(false);
  });

  it('26. numerik: pecahan tak berakhir seperti 1/3 cocok dengan 2/6 tetapi tidak 0.33 tanpa toleransi', () => {
    expect(matchesNumericAnswer('2/6', ['1/3'])).toBe(true);
    expect(matchesNumericAnswer('0.33', ['1/3'])).toBe(false);
  });

  it('27. numerik: toleransi kotak menerima 0.33 terhadap 1/3 bila tolerance = 0.01', () => {
    expect(matchesNumericAnswer('0.33', ['1/3'], { tolerance: 0.01 })).toBe(true);
    expect(matchesNumericAnswer('0.31', ['1/3'], { tolerance: 0.01 })).toBe(false);
  });

  it('28. numerik: ambiguitas "1.500" diterima untuk kunci 1.5 DAN 1500 pada format default', () => {
    expect(matchesNumericAnswer('1.500', ['1,5'])).toBe(true);
    expect(matchesNumericAnswer('1.500', ['1500'])).toBe(true);
  });

  it('29. numerik integer: "1.500" diterima sebagai 1500 tetapi DITOLAK untuk kunci 1,5', () => {
    expect(matchesNumericAnswer('1.500', ['1500'], { numericFormat: 'integer' })).toBe(true);
    expect(matchesNumericAnswer('1.500', ['1,5'], { numericFormat: 'integer' })).toBe(false);
    expect(matchesNumericAnswer('1,5', ['1500'], { numericFormat: 'integer' })).toBe(false);
  });

  it('30. numerik integer: menolak pecahan tak bulat tetapi menerima pecahan bulat "6/2" = "3"', () => {
    expect(matchesNumericAnswer('3/2', ['2'], { numericFormat: 'integer' })).toBe(false);
    expect(matchesNumericAnswer('6/2', ['3'], { numericFormat: 'integer' })).toBe(true);
  });

  it('31. numerik: pemisah ribuan ganda "1.250.000" dikenali sebagai 1250000', () => {
    expect(matchesNumericAnswer('1.250.000', ['1250000'])).toBe(true);
  });

  it('32. numerik: format campuran Indonesia "1.500,25" = "1500.25"', () => {
    expect(matchesNumericAnswer('1.500,25', ['1500.25'])).toBe(true);
  });

  it('33. numerik: normalisasi Unicode NFKC digit fullwidth "１２" dan minus "−"', () => {
    expect(matchesNumericAnswer('−１２', ['-12'])).toBe(true);
  });

  it('34. numerik: awalan desimal tanpa nol ".5" dan ",25"', () => {
    expect(matchesNumericAnswer('.5', ['1/2'])).toBe(true);
    expect(matchesNumericAnswer(',25', ['1/4'])).toBe(true);
  });

  it('35. numerik: string non-angka ("abc", "1..2", "--5") ditolak', () => {
    expect(matchesNumericAnswer('abc', ['0'])).toBe(false);
    expect(matchesNumericAnswer('1..2', ['1.2'])).toBe(false);
    expect(matchesNumericAnswer('--5', ['5'])).toBe(false);
  });

  it('36. numerik: nol bertanda "-0" setara dengan "0"', () => {
    expect(matchesNumericAnswer('-0', ['0'])).toBe(true);
    expect(matchesNumericAnswer('0/5', ['0'])).toBe(true);
  });

  // 37–46: Normalisasi teks & ekspresi kanonik (FR-GRD-5 & FR-GRD-6)
  it('37. teks: NFKC, trim, spasi ganda, dan huruf kapital dinormalisasi', () => {
    expect(normalizeTextAnswer('  ＡＢＣ   def  ')).toBe('abc def');
    expect(matchesTextAnswer('  Bilangan   Prima ', ['bilangan prima'])).toBe(true);
  });

  it('38. teks: string kosong selalu salah', () => {
    expect(matchesTextAnswer('   ', [''])).toBe(false);
  });

  it('39. ekspresi: membuang spasi dan menormalkan minus Unicode', () => {
    expect(normalizeExpressionCanonical(' 2 * x − 3 ')).toBe('2*x-3');
    expect(matchesExpressionAnswer(' 2 * x − 3 ', ['2*x-3'])).toBe(true);
  });

  it('40. ekspresi: menormalkan simbol √ -> sqrt dan sqrt2 -> sqrt(2)', () => {
    expect(matchesExpressionAnswer('√(x + 1)', ['sqrt(x+1)'])).toBe(true);
    expect(matchesExpressionAnswer('√2', ['sqrt(2)'])).toBe(true);
  });

  it('41. ekspresi: menormalkan π -> pi serta × dan ÷', () => {
    expect(matchesExpressionAnswer('2 × π ÷ 3', ['2*pi/3'])).toBe(true);
  });

  it('42. ekspresi: menormalkan pangkat x^{2}, x^(2), x**2 -> x^2 dan pangkat majemuk', () => {
    expect(matchesExpressionAnswer('x^{2} + 1', ['x^2+1'])).toBe(true);
    expect(matchesExpressionAnswer('x**(2)', ['x^2'])).toBe(true);
    expect(matchesExpressionAnswer('2^{x+1}', ['2^(x+1)'])).toBe(true);
  });

  it('43. ekspresi: menormalkan log_(2)(8) dari keypad agar cocok dengan log_2(8)', () => {
    expect(matchesExpressionAnswer('log_(2)(8)', ['log_2(8)'])).toBe(true);
    expect(matchesExpressionAnswer('LOG_2( 8 )', ['log_2(8)'])).toBe(true);
  });

  it('44. ekspresi: menjaga koma pemisah argumen nthroot(3, 27) dan menormalkan koma desimal', () => {
    expect(matchesExpressionAnswer('nthroot(3, 27)', ['nthroot(3,27)'])).toBe(true);
    expect(matchesExpressionAnswer('0,5*x', ['0.5*x'])).toBe(true);
  });

  it('45. ekspresi: TIDAK menyederhanakan aljabar otomatis kecuali didaftarkan sebagai alternatif', () => {
    expect(matchesExpressionAnswer('x+x', ['2*x'])).toBe(false);
    expect(matchesExpressionAnswer('x+x', ['2*x', 'x+x'])).toBe(true);
  });

  // 46–50: Uraian (essay), ringkasan attempt (D-04), dan validasi zod respons siswa
  it('46. essay: disimpan sebagai pending_review tanpa skor otomatis', () => {
    const res = gradeQuestion({
      type: 'essay',
      maxPoints: 3,
      partialCredit: false,
      response: { type: 'essay', text: 'Karena basis logaritma > 1 maka fungsi monoton naik.' },
    });
    expect(res).toEqual({
      outcome: 'pending_review',
      isCorrect: null,
      pointsAwarded: 0,
      maxPoints: 0,
      reviewStatus: 'pending',
      errorType: null,
      optionFeedback: null,
    });
  });

  it('47. computeAttemptSummary: essay tidak memengaruhi pembagi maupun persentase skor otomatis (D-04)', () => {
    const summary = computeAttemptSummary([
      { type: 'mcq', maxPoints: 1, pointsAwarded: 1, isCorrect: true, reviewStatus: 'na' },
      {
        type: 'short_answer',
        maxPoints: 1,
        pointsAwarded: 0,
        isCorrect: false,
        reviewStatus: 'na',
      },
      { type: 'essay', maxPoints: 3, pointsAwarded: 0, isCorrect: null, reviewStatus: 'pending' },
    ]);
    expect(summary).toEqual({
      scorePoints: 1,
      maxPoints: 2,
      scorePct: 50,
      autoTotal: 2,
      correctCount: 1,
      partialCount: 0,
      incorrectCount: 1,
      pendingEssayCount: 1,
    });
  });

  it('48. computeAttemptSummary: menghitung batas ambang 69% vs 70% dengan presisi 2 desimal', () => {
    const summary = computeAttemptSummary([
      { type: 'mcq', maxPoints: 100, pointsAwarded: 69, isCorrect: false, reviewStatus: 'na' },
    ]);
    expect(summary.scorePct).toBe(69);

    const summaryPass = computeAttemptSummary([
      { type: 'mcq', maxPoints: 100, pointsAwarded: 70, isCorrect: true, reviewStatus: 'na' },
    ]);
    expect(summaryPass.scorePct).toBe(70);
  });

  it('49. studentResponseSchema: menolak HTML/skrip pada jawaban uraian', () => {
    const parsed = studentResponseSchema.safeParse({
      type: 'essay',
      text: 'Jawaban <script>alert(1)</script>',
    });
    expect(parsed.success).toBe(false);
  });

  it('50. gradeQuestion: melempar error bila tipe respons klien tidak cocok dengan tipe soal', () => {
    expect(() =>
      gradeQuestion({
        type: 'mcq',
        maxPoints: 1,
        partialCredit: false,
        correctOptionIds: [OPT_A],
        response: { type: 'short_answer', values: ['1'] },
      }),
    ).toThrow();
  });

  it('51. numerik: keluaran templat pecahan keypad "1/(2)" dan "(1)/(2)" cocok dengan "0.5"', () => {
    expect(matchesNumericAnswer('1/(2)', ['0.5'])).toBe(true);
    expect(matchesNumericAnswer('(1)/(2)', ['1/2'])).toBe(true);
  });

  it('52. numerik: pecahan keypad bertanda negatif "-(3)/(4)" dan "(-3)/(4)" cocok dengan "-0,75"', () => {
    expect(matchesNumericAnswer('-(3)/(4)', ['-0,75'])).toBe(true);
    expect(matchesNumericAnswer('(-3)/(4)', ['-3/4'])).toBe(true);
  });
});
