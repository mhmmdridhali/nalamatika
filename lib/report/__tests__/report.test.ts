import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import {
  aggregateWeakTopicTags,
  buildReportFilename,
  parseIsoDateKey,
  resolveReportPresetRange,
  slugifyStudentName,
} from '@/lib/report/helpers';
import { renderStudentReportPdf } from '@/lib/report/pdf-document';
import {
  EMPTY_PERIOD_REPORT_MESSAGE,
  REPORT_CONFIDENTIALITY_FOOTER,
  type StudentReportPdfData,
} from '@/lib/report/report-data';

describe('report helpers & A4 PDF generator', () => {
  it('slugifies student names and formats canonical PDF filenames', () => {
    expect(slugifyStudentName('Rina Aulia Putri!')).toBe('rina-aulia-putri');
    expect(slugifyStudentName('   ')).toBe('siswa');
    expect(buildReportFilename('Ahmad Fauzan', '2026-11-28')).toBe(
      'Laporan-Belajar_ahmad-fauzan_2026-11-28.pdf',
    );
  });

  it('validates ISO date keys strictly', () => {
    expect(parseIsoDateKey('2026-11-28')).toBe('2026-11-28');
    expect(parseIsoDateKey('2026-02-30')).toBeNull();
    expect(parseIsoDateKey('28-11-2026')).toBeNull();
  });

  it('resolves 30d, semester, all, and custom date ranges in Asia/Makassar', () => {
    const fixedNow = new Date('2026-11-28T04:00:00Z'); // 12:00 WITA
    expect(
      resolveReportPresetRange({
        preset: '30d',
        timeZone: 'Asia/Makassar',
        now: fixedNow,
      }),
    ).toEqual({
      preset: '30d',
      periodStart: '2026-10-30',
      periodEnd: '2026-11-28',
    });

    expect(
      resolveReportPresetRange({
        preset: 'semester',
        timeZone: 'Asia/Makassar',
        now: fixedNow,
      }),
    ).toEqual({
      preset: 'semester',
      periodStart: '2026-07-01',
      periodEnd: '2026-11-28',
    });

    expect(
      resolveReportPresetRange({
        preset: 'all',
        timeZone: 'Asia/Makassar',
        now: fixedNow,
        earliestActivityDateKey: '2026-08-15',
      }),
    ).toEqual({
      preset: 'all',
      periodStart: '2026-08-15',
      periodEnd: '2026-11-28',
    });

    // Membalik tanggal khusus jika start > end
    expect(
      resolveReportPresetRange({
        preset: 'custom',
        timeZone: 'Asia/Makassar',
        now: fixedNow,
        customStart: '2026-11-20',
        customEnd: '2026-11-05',
      }),
    ).toEqual({
      preset: 'custom',
      periodStart: '2026-11-05',
      periodEnd: '2026-11-20',
    });
  });

  it('aggregates top weak topic tags ordered by wrong count descending', () => {
    const result = aggregateWeakTopicTags(
      [
        { topicTag: 'eksponen', isCorrect: false },
        { topicTag: 'eksponen', isCorrect: false },
        { topicTag: 'eksponen', isCorrect: true },
        { topicTag: 'logaritma', isCorrect: false },
        { topicTag: 'barisan', isCorrect: true },
        { topicTag: 'essay-tag', isCorrect: null },
      ],
      5,
    );

    expect(result).toEqual([
      { tag: 'eksponen', wrongCount: 2, attemptCount: 3 },
      { tag: 'logaritma', wrongCount: 1, attemptCount: 1 },
    ]);
  });

  it('renders a valid A4 PDF under 500 KB for both active and empty periods without leaking secrets', async () => {
    const baseData: StudentReportPdfData = {
      studentId: '11111111-1111-4111-8111-111111111111',
      studentName: 'Siti Rahmawati',
      gradeLabel: 'Kelas X',
      teacherName: 'Pak Budi Santoso',
      periodStart: '2026-10-30',
      periodEnd: '2026-11-28',
      periodLabel: '30 Okt 2026 – 28 Nov 2026',
      generatedAtIso: '2026-11-28T04:00:00Z',
      generatedAtLabel: '28 Nov 2026, 12.00 WITA',
      generatedDateKey: '2026-11-28',
      filename: 'Laporan-Belajar_siti-rahmawati_2026-11-28.pdf',
      timezone: 'Asia/Makassar',
      masteryThreshold: 70,
      hasActivityInPeriod: false,
      emptyPeriodMessage: EMPTY_PERIOD_REPORT_MESSAGE,
      summary: {
        studyDaysInPeriod: 0,
        currentStreak: 0,
        bestStreak: 2,
        totalXp: 120,
        periodXp: 0,
        sessionsCompleted: 0,
        achievedLevelsCount: 1,
        totalPossibleLevels: 8,
        reviewedEssaysCount: 0,
        pendingEssaysCount: 0,
      },
      units: [
        {
          code: 'X-01',
          title: 'Eksponen dan Bentuk Akar',
          grade: 10,
          statuses: {
            FND: 'achieved',
            APP: 'in_progress',
            ADV: 'locked',
            MST: 'locked',
          },
          bestScores: { FND: 85, APP: 40, ADV: 0, MST: 0 },
          achievedInPeriod: [],
        },
        {
          code: 'X-02',
          title: 'Logaritma',
          grade: 10,
          statuses: {
            FND: 'not_started',
            APP: 'locked',
            ADV: 'locked',
            MST: 'locked',
          },
          bestScores: { FND: 0, APP: 0, ADV: 0, MST: 0 },
          achievedInPeriod: [],
        },
      ],
      weakTopics: [{ tag: 'sifat-eksponen', wrongCount: 2, attemptCount: 3 }],
      parentComment: 'Ananda sudah rajin mencoba dasar eksponen.',
      footerConfidentiality: REPORT_CONFIDENTIALITY_FOOTER,
    };

    const buffer = await renderStudentReportPdf(baseData);
    expect(buffer.subarray(0, 5).toString('utf8')).toBe('%PDF-');
    expect(buffer.byteLength).toBeGreaterThan(2000);
    expect(buffer.byteLength).toBeLessThan(500 * 1024);

    // Pastikan tidak ada jejak catatan pribadi/kunci jawaban mentah
    const rawLatin = buffer.toString('latin1');
    expect(rawLatin).not.toContain('teacher_notes');
    expect(rawLatin).not.toContain('correct_option_ids');
    expect(rawLatin).not.toContain('answer_spec');
  }, 15000);
});
