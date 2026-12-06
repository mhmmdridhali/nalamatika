import type { Database } from '@/lib/supabase/database.types';

export type ContentStatus = Database['public']['Enums']['content_status'];
export type ActivityKind = Database['public']['Enums']['activity_kind'];
export type QuestionType = Database['public']['Enums']['question_type'];

export const AUTOMATIC_QUESTION_TYPES: readonly QuestionType[] = [
  'mcq',
  'mcq_complex',
  'short_answer',
] as const;

export function isAutomaticQuestionType(type: QuestionType | string): boolean {
  return AUTOMATIC_QUESTION_TYPES.includes(type as QuestionType);
}

export interface ValidateStatusTransitionInput {
  entity: 'unit' | 'activity' | 'question';
  currentStatus: ContentStatus;
  nextStatus: ContentStatus;
  activityKind?: ActivityKind;
  automaticQuestionCount?: number;
  /**
   * Mengizinkan transisi langsung `draft -> published` dalam 1 langkah
   * setelah guru mencentang konfirmasi pemeriksaan (tetap merekam `verified_by`/`verified_at`).
   */
  confirmVerification?: boolean;
}

export type StatusTransitionCheck = { ok: true } | { ok: false; error: string };

/**
 * Memvalidasi alur status `draft -> verified -> published` sesuai FR-CMS-2 & D-04.
 * Aktivitas QUIZ (termasuk MST) wajib memiliki minimal 1 soal otomatis sebelum
 * dapat ditandai Sudah diperiksa (`verified`) atau Terbit (`published`).
 */
export function validateStatusTransition(
  input: ValidateStatusTransitionInput,
): StatusTransitionCheck {
  const {
    entity,
    currentStatus,
    nextStatus,
    activityKind,
    automaticQuestionCount = 0,
    confirmVerification = false,
  } = input;

  if (currentStatus === nextStatus) {
    return { ok: true };
  }

  if (nextStatus === 'draft') {
    return { ok: true };
  }

  if (nextStatus === 'published' && currentStatus !== 'verified' && !confirmVerification) {
    return {
      ok: false,
      error: 'Konten harus ditandai Sudah diperiksa terlebih dahulu sebelum dapat diterbitkan.',
    };
  }

  if (
    entity === 'activity' &&
    activityKind === 'QUIZ' &&
    (nextStatus === 'verified' || nextStatus === 'published') &&
    automaticQuestionCount < 1
  ) {
    return {
      ok: false,
      error:
        'Aktivitas kuis wajib memiliki minimal 1 soal otomatis (pilihan ganda atau isian) sebelum diperiksa atau diterbitkan.',
    };
  }

  return { ok: true };
}

/**
 * Memformat deskripsi toast aksi status massal agar menjelaskan alasan pasti saat ada item dilewati.
 */
export function formatBulkTransitionDescription(
  skippedCount: number,
  errors: string[],
  entityLabel: string,
): string | undefined {
  if (skippedCount <= 0) {
    return undefined;
  }

  const cleaned = [...new Set(errors.map((err) => err.trim()).filter(Boolean))];
  if (cleaned.length === 0) {
    return `${skippedCount} ${entityLabel} dilewati karena statusnya sudah sama.`;
  }

  const preview = cleaned.slice(0, 2).join('; ');
  const suffix = cleaned.length > 2 ? ` (+${cleaned.length - 2} alasan lainnya)` : '';
  return `${skippedCount} ${entityLabel} dilewati: ${preview}${suffix}`;
}

export interface UnitSubstantiveSnapshot {
  status: ContentStatus;
  code: string;
  grade: number;
  track: string;
  summary: string;
  learningObjectives: string[];
  estMinutes: number;
  yearLabel: number | null;
  prerequisiteIds: string[];
}

export interface UnitPatchCandidate {
  code?: string;
  grade?: number;
  track?: string;
  title?: string;
  summary?: string;
  learningObjectives?: string[];
  estMinutes?: number;
  sortOrder?: number;
  visibility?: 'private' | 'public';
  isPublic?: boolean;
  yearLabel?: number | null;
  prerequisiteIds?: string[];
}

function sameStringArray(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((val, idx) => val === b[idx]);
}

function sameUuidSet(a: string[], b: string[]): boolean {
  const sa = [...new Set(a)].sort();
  const sb = [...new Set(b)].sort();
  return sameStringArray(sa, sb);
}

/**
 * FR-CMS-2: Perubahan pada isi unit berstatus `verified`/`published` mengembalikannya ke `draft`,
 * kecuali jika perubahan hanya pada judul (`title`), urutan (`sortOrder`), visibilitas (`visibility`), atau keterbukaan katalog (`isPublic`).
 */
export function shouldResetUnitStatus(
  current: UnitSubstantiveSnapshot,
  patch: UnitPatchCandidate,
): boolean {
  if (current.status === 'draft') return false;

  if (patch.code !== undefined && patch.code !== current.code) return true;
  if (patch.grade !== undefined && patch.grade !== current.grade) return true;
  if (patch.track !== undefined && patch.track !== current.track) return true;
  if (patch.summary !== undefined && patch.summary !== current.summary) return true;
  if (patch.estMinutes !== undefined && patch.estMinutes !== current.estMinutes) return true;
  if (patch.yearLabel !== undefined && patch.yearLabel !== current.yearLabel) return true;
  if (
    patch.learningObjectives !== undefined &&
    !sameStringArray(patch.learningObjectives, current.learningObjectives)
  ) {
    return true;
  }
  if (
    patch.prerequisiteIds !== undefined &&
    !sameUuidSet(patch.prerequisiteIds, current.prerequisiteIds)
  ) {
    return true;
  }

  return false;
}

export interface ActivitySubstantiveSnapshot {
  status: ContentStatus;
  subunitCode: string | null;
  kind: ActivityKind;
  level: string | null;
  estMinutes: number;
  contentJson: unknown;
  widgetKey: string | null;
  videoUrl: string | null;
}

export interface ActivityPatchCandidate {
  subunitCode?: string | null;
  title?: string;
  sortOrder?: number;
  estMinutes?: number;
  contentJson?: unknown;
  widgetKey?: string | null;
  videoUrl?: string | null;
}

/**
 * FR-CMS-2: Perubahan pada isi aktivitas berstatus `verified`/`published` mengembalikannya ke `draft`,
 * kecuali jika perubahan hanya pada judul (`title`) atau urutan (`sortOrder`).
 */
export function shouldResetActivityStatus(
  current: ActivitySubstantiveSnapshot,
  patch: ActivityPatchCandidate,
): boolean {
  if (current.status === 'draft') return false;

  if (patch.subunitCode !== undefined && patch.subunitCode !== current.subunitCode) return true;
  if (patch.estMinutes !== undefined && patch.estMinutes !== current.estMinutes) return true;
  if (patch.widgetKey !== undefined && patch.widgetKey !== current.widgetKey) return true;
  if (patch.videoUrl !== undefined && patch.videoUrl !== current.videoUrl) return true;
  if (
    patch.contentJson !== undefined &&
    JSON.stringify(patch.contentJson) !== JSON.stringify(current.contentJson)
  ) {
    return true;
  }

  return false;
}

export interface QuestionSubstantiveSnapshot {
  status: ContentStatus;
  type: QuestionType;
  stemJson: unknown;
  maxPoints: number;
  partialCredit: boolean;
  shuffleOptions: boolean;
  tags: string[];
  answerPayloadSignature: string;
}

export interface QuestionPatchCandidate {
  type?: QuestionType;
  stemJson?: unknown;
  maxPoints?: number;
  partialCredit?: boolean;
  shuffleOptions?: boolean;
  tags?: string[];
  answerPayloadSignature?: string;
}

/**
 * FR-CMS-2: Perubahan isi soal (batang soal, opsi, kunci, pembahasan, rubrik, atau tag)
 * pada soal berstatus `verified`/`published` mengembalikannya ke `draft`.
 */
export function shouldResetQuestionStatus(
  current: QuestionSubstantiveSnapshot,
  patch: QuestionPatchCandidate,
): boolean {
  if (current.status === 'draft') return false;

  if (patch.type !== undefined && patch.type !== current.type) return true;
  if (patch.maxPoints !== undefined && patch.maxPoints !== current.maxPoints) return true;
  if (patch.partialCredit !== undefined && patch.partialCredit !== current.partialCredit)
    return true;
  if (patch.shuffleOptions !== undefined && patch.shuffleOptions !== current.shuffleOptions) {
    return true;
  }
  if (patch.tags !== undefined && !sameStringArray(patch.tags, current.tags)) return true;
  if (
    patch.stemJson !== undefined &&
    JSON.stringify(patch.stemJson) !== JSON.stringify(current.stemJson)
  ) {
    return true;
  }
  if (
    patch.answerPayloadSignature !== undefined &&
    patch.answerPayloadSignature !== current.answerPayloadSignature
  ) {
    return true;
  }

  return false;
}
