import type { QuestionType } from '@/lib/grading';
import type { MasteryLevelCode } from '@/lib/mastery/rules';

export interface RemediationQuestionMeta {
  questionId: string;
  unitId: string;
  unitCode: string;
  unitTitle: string;
  grade: 10 | 11 | 12;
  level: MasteryLevelCode;
  type: QuestionType;
}

export interface RemediationHistoryEvent {
  questionId: string;
  isCorrect: boolean;
  answeredAt: string;
  source: 'attempt' | 'remediation';
}

export interface RemediationQueueEntry extends RemediationQuestionMeta {
  wrongCount: number;
  lastWrongAt: string;
  status: 'unresolved' | 'resolved';
  lastAnsweredAt: string;
}

export interface RemediationUnitBucket {
  unitId: string;
  unitCode: string;
  unitTitle: string;
  grade: 10 | 11 | 12;
  unresolvedCount: number;
  resolvedCount: number;
}

export interface RemediationQueueSummary {
  unresolved: RemediationQueueEntry[];
  resolved: RemediationQueueEntry[];
  unitBuckets: RemediationUnitBucket[];
  totalUnresolved: number;
  totalResolved: number;
}

function compareEventsChronological(
  a: RemediationHistoryEvent,
  b: RemediationHistoryEvent,
): number {
  const timeA = Date.parse(a.answeredAt);
  const timeB = Date.parse(b.answeredAt);
  if (Number.isFinite(timeA) && Number.isFinite(timeB) && timeA !== timeB) {
    return timeA - timeB;
  }
  if (a.answeredAt !== b.answeredAt) {
    return a.answeredAt < b.answeredAt ? -1 : 1;
  }
  if (a.source !== b.source) {
    return a.source === 'attempt' ? -1 : 1;
  }
  return 0;
}

/**
 * Menghitung antrean soal remedial murni tanpa efek samping database:
 * - Hanya soal otomatis (`mcq`, `mcq_complex`, `short_answer`), mengecualikan `essay`.
 * - Hanya memasukkan soal yang pernah dijawab salah minimal 1 kali.
 * - Status menjadi `resolved` jika jawaban kronologis terakhir benar penuh (`isCorrect === true`),
 *   dan tetap/kembali `unresolved` jika jawaban terakhir keliru (`isCorrect === false`).
 */
export function computeRemediationQueue(
  questions: readonly RemediationQuestionMeta[],
  events: readonly RemediationHistoryEvent[],
): RemediationQueueSummary {
  const questionById = new Map<string, RemediationQuestionMeta>();
  for (const q of questions) {
    if (q.type === 'essay') continue;
    questionById.set(q.questionId, q);
  }

  const eventsByQuestion = new Map<string, RemediationHistoryEvent[]>();
  for (const evt of events) {
    if (!questionById.has(evt.questionId)) continue;
    const list = eventsByQuestion.get(evt.questionId) ?? [];
    list.push(evt);
    eventsByQuestion.set(evt.questionId, list);
  }

  const unresolved: RemediationQueueEntry[] = [];
  const resolved: RemediationQueueEntry[] = [];
  const buckets = new Map<string, RemediationUnitBucket>();

  for (const [questionId, qEvents] of eventsByQuestion.entries()) {
    const meta = questionById.get(questionId);
    if (!meta || qEvents.length === 0) continue;

    const sorted = [...qEvents].sort(compareEventsChronological);
    let wrongCount = 0;
    let lastWrongAt = '';
    for (const evt of sorted) {
      if (!evt.isCorrect) {
        wrongCount += 1;
        lastWrongAt = evt.answeredAt;
      }
    }

    if (wrongCount === 0) continue;

    const latest = sorted[sorted.length - 1]!;
    const status: 'unresolved' | 'resolved' = latest.isCorrect ? 'resolved' : 'unresolved';

    const entry: RemediationQueueEntry = {
      ...meta,
      wrongCount,
      lastWrongAt,
      status,
      lastAnsweredAt: latest.answeredAt,
    };

    const existingBucket = buckets.get(meta.unitId) ?? {
      unitId: meta.unitId,
      unitCode: meta.unitCode,
      unitTitle: meta.unitTitle,
      grade: meta.grade,
      unresolvedCount: 0,
      resolvedCount: 0,
    };

    if (status === 'unresolved') {
      unresolved.push(entry);
      existingBucket.unresolvedCount += 1;
    } else {
      resolved.push(entry);
      existingBucket.resolvedCount += 1;
    }

    buckets.set(meta.unitId, existingBucket);
  }

  unresolved.sort((a, b) => {
    if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
    const timeDiff = Date.parse(b.lastWrongAt) - Date.parse(a.lastWrongAt);
    if (Number.isFinite(timeDiff) && timeDiff !== 0) return timeDiff;
    if (b.lastWrongAt !== a.lastWrongAt) return b.lastWrongAt.localeCompare(a.lastWrongAt);
    return a.unitCode.localeCompare(b.unitCode);
  });

  resolved.sort((a, b) => {
    const timeDiff = Date.parse(b.lastAnsweredAt) - Date.parse(a.lastAnsweredAt);
    if (Number.isFinite(timeDiff) && timeDiff !== 0) return timeDiff;
    return a.unitCode.localeCompare(b.unitCode);
  });

  const unitBuckets = Array.from(buckets.values()).sort((a, b) => {
    if (a.grade !== b.grade) return a.grade - b.grade;
    return a.unitCode.localeCompare(b.unitCode);
  });

  return {
    unresolved,
    resolved,
    unitBuckets,
    totalUnresolved: unresolved.length,
    totalResolved: resolved.length,
  };
}
