'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { containsRawHtmlOrScript } from '@/lib/math/latex';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { getAuthenticatedActorOrError } from '@/lib/server/auth';
import {
  createStudentRecommendation,
  deleteTeacherNote,
  getTeacherStudentDetail,
  reviewStudentEssay,
  revokeStudentLevelUnlock,
  saveTeacherNote,
  unlockStudentLevel,
  updateStudentRecommendation,
  type TeacherStudentDetailData,
} from '@/lib/server/teacher-service';

export type TeacherActionResult =
  { ok: true; message: string; id?: string } | { ok: false; error: string };

const safeTextField = (label: string, maxLen: number, minLen = 0) =>
  z
    .string()
    .trim()
    .min(minLen, `${label} tidak boleh kosong.`)
    .max(maxLen, `${label} maksimal ${maxLen} karakter.`)
    .refine((value) => !containsRawHtmlOrScript(value), {
      message: `${label} tidak boleh mengandung tag HTML atau skrip.`,
    });

const createRecommendationSchema = z.object({
  studentId: z.string().uuid('ID siswa tidak valid.'),
  unitId: z.string().uuid('Unit belajar wajib dipilih.'),
  level: z.enum(['FND', 'APP', 'ADV', 'MST']).nullable(),
  note: safeTextField('Catatan rekomendasi', 400, 0),
});

const updateRecommendationSchema = z.object({
  studentId: z.string().uuid('ID siswa tidak valid.'),
  recommendationId: z.string().uuid('ID rekomendasi tidak valid.'),
  action: z.enum(['complete', 'reopen', 'delete']),
});

const unlockLevelSchema = z.object({
  studentId: z.string().uuid('ID siswa tidak valid.'),
  unitId: z.string().uuid('Unit belajar tidak valid.'),
  level: z.enum(['FND', 'APP', 'ADV', 'MST']),
});

const revokeUnlockSchema = z.object({
  studentId: z.string().uuid('ID siswa tidak valid.'),
  unlockId: z.string().uuid('ID pembukaan level tidak valid.'),
});

const saveTeacherNoteSchema = z.object({
  studentId: z.string().uuid('ID siswa tidak valid.'),
  body: safeTextField('Catatan pribadi', 2000, 1),
});

const deleteTeacherNoteSchema = z.object({
  studentId: z.string().uuid('ID siswa tidak valid.'),
  noteId: z.string().uuid('ID catatan tidak valid.'),
});

const reviewEssaySchema = z.object({
  studentId: z.string().uuid('ID siswa tidak valid.'),
  answerId: z.string().uuid('ID jawaban tidak valid.'),
  reviewScore: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  reviewComment: safeTextField('Komentar uraian', 1000, 0),
});

function revalidateTeacherAndStudentPaths(studentId: string) {
  revalidatePath('/guru');
  revalidatePath('/guru/siswa');
  revalidatePath(`/guru/siswa/${studentId}`);
  revalidatePath('/belajar');
  revalidatePath('/kemajuan');
}

export async function createRecommendationAction(rawInput: {
  studentId: string;
  unitId: string;
  level: 'FND' | 'APP' | 'ADV' | 'MST' | null;
  note: string;
}): Promise<TeacherActionResult> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) {
    return { ok: false, error: actor.error };
  }

  const parsed = createRecommendationSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Data rekomendasi tidak valid.',
    };
  }

  const adminClient = createSupabaseAdminClient();
  const result = await createStudentRecommendation({
    adminClient,
    actor: actor.profile,
    ...parsed.data,
  });

  if (!result.ok) {
    return { ok: false, error: result.error };
  }

  revalidateTeacherAndStudentPaths(parsed.data.studentId);
  return {
    ok: true,
    id: result.recommendationId,
    message: 'Rekomendasi belajar berhasil dikirim ke siswa.',
  };
}

export async function updateRecommendationAction(rawInput: {
  studentId: string;
  recommendationId: string;
  action: 'complete' | 'reopen' | 'delete';
}): Promise<TeacherActionResult> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) {
    return { ok: false, error: actor.error };
  }

  const parsed = updateRecommendationSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Permintaan rekomendasi tidak valid.',
    };
  }

  const adminClient = createSupabaseAdminClient();
  const result = await updateStudentRecommendation({
    adminClient,
    actor: actor.profile,
    ...parsed.data,
  });

  if (!result.ok) {
    return { ok: false, error: result.error };
  }

  revalidateTeacherAndStudentPaths(parsed.data.studentId);
  return {
    ok: true,
    message:
      parsed.data.action === 'delete' ? 'Rekomendasi dihapus.' : 'Status rekomendasi diperbarui.',
  };
}

export async function unlockStudentLevelAction(rawInput: {
  studentId: string;
  unitId: string;
  level: 'FND' | 'APP' | 'ADV' | 'MST';
}): Promise<TeacherActionResult> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) {
    return { ok: false, error: actor.error };
  }

  const parsed = unlockLevelSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Permintaan buka level tidak valid.',
    };
  }

  const adminClient = createSupabaseAdminClient();
  const result = await unlockStudentLevel({
    adminClient,
    actor: actor.profile,
    ...parsed.data,
  });

  if (!result.ok) {
    return { ok: false, error: result.error };
  }

  revalidateTeacherAndStudentPaths(parsed.data.studentId);
  return {
    ok: true,
    id: result.unlockId,
    message: 'Level berhasil dibuka lebih awal untuk siswa ini.',
  };
}

export async function revokeStudentLevelUnlockAction(rawInput: {
  studentId: string;
  unlockId: string;
}): Promise<TeacherActionResult> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) {
    return { ok: false, error: actor.error };
  }

  const parsed = revokeUnlockSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Permintaan tidak valid.',
    };
  }

  const adminClient = createSupabaseAdminClient();
  const result = await revokeStudentLevelUnlock({
    adminClient,
    actor: actor.profile,
    ...parsed.data,
  });

  if (!result.ok) {
    return { ok: false, error: result.error };
  }

  revalidateTeacherAndStudentPaths(parsed.data.studentId);
  return { ok: true, message: 'Pembukaan level manual dicabut.' };
}

export async function saveTeacherNoteAction(rawInput: {
  studentId: string;
  body: string;
}): Promise<TeacherActionResult> {
  const actor = await getAuthenticatedActorOrError(['teacher']);
  if (!actor.ok) {
    return { ok: false, error: actor.error };
  }

  const parsed = saveTeacherNoteSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Catatan pribadi tidak valid.',
    };
  }

  const adminClient = createSupabaseAdminClient();
  const result = await saveTeacherNote({
    adminClient,
    actor: actor.profile,
    ...parsed.data,
  });

  if (!result.ok) {
    return { ok: false, error: result.error };
  }

  revalidatePath(`/guru/siswa/${parsed.data.studentId}`);
  return {
    ok: true,
    id: result.noteId,
    message: 'Catatan pribadi guru tersimpan.',
  };
}

export async function deleteTeacherNoteAction(rawInput: {
  studentId: string;
  noteId: string;
}): Promise<TeacherActionResult> {
  const actor = await getAuthenticatedActorOrError(['teacher']);
  if (!actor.ok) {
    return { ok: false, error: actor.error };
  }

  const parsed = deleteTeacherNoteSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Permintaan hapus catatan tidak valid.',
    };
  }

  const adminClient = createSupabaseAdminClient();
  const result = await deleteTeacherNote({
    adminClient,
    actor: actor.profile,
    ...parsed.data,
  });

  if (!result.ok) {
    return { ok: false, error: result.error };
  }

  revalidatePath(`/guru/siswa/${parsed.data.studentId}`);
  return { ok: true, message: 'Catatan pribadi dihapus.' };
}

export async function getTeacherStudentDetailAction(
  studentId: string,
): Promise<{ ok: true; data: TeacherStudentDetailData } | { ok: false; error: string }> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) {
    return { ok: false, error: actor.error };
  }

  const parsedId = z.string().uuid('ID siswa tidak valid.').safeParse(studentId);
  if (!parsedId.success) {
    return { ok: false, error: 'ID siswa tidak valid.' };
  }

  const adminClient = createSupabaseAdminClient();
  const res = await getTeacherStudentDetail({
    adminClient,
    actor: actor.profile,
    studentId: parsedId.data,
  });

  if (!res.ok) {
    return { ok: false, error: res.error };
  }

  return { ok: true, data: res.data };
}

export async function reviewStudentEssayAction(rawInput: {
  studentId: string;
  answerId: string;
  reviewScore: 1 | 2 | 3;
  reviewComment: string;
}): Promise<TeacherActionResult> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) {
    return { ok: false, error: actor.error };
  }

  const parsed = reviewEssaySchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Penilaian uraian tidak valid.',
    };
  }

  const adminClient = createSupabaseAdminClient();
  const result = await reviewStudentEssay({
    adminClient,
    actor: actor.profile,
    ...parsed.data,
  });

  if (!result.ok) {
    return { ok: false, error: result.error };
  }

  revalidateTeacherAndStudentPaths(parsed.data.studentId);
  return {
    ok: true,
    id: result.answerId,
    message: 'Penilaian uraian dan komentar berhasil disimpan.',
  };
}
