'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { APP_COPY } from '@/lib/config/copy';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import {
  createTeacherAccount,
  deleteOrAnonymizeStudent,
  promotePendingUserToTeacher,
  transferActiveStudent,
  updateTeacherAccount,
} from '@/lib/server/admin-users-service';
import { getAuthenticatedActorOrError } from '@/lib/server/auth';
import { rotateTeacherInviteCode } from '@/lib/server/invite-service';

const promoteSchema = z.object({
  userId: z.string().uuid('Pilih akun yang valid.'),
  canEditContent: z.boolean().optional(),
});

const createTeacherSchema = z.object({
  email: z.string().trim().email('Masukkan alamat email yang valid.'),
  fullName: z
    .string()
    .trim()
    .min(2, 'Nama lengkap minimal 2 karakter.')
    .max(80, 'Nama lengkap maksimal 80 karakter.'),
  temporaryPassword: z
    .string()
    .min(8, 'Kata sandi sementara minimal 8 karakter.')
    .max(128, 'Kata sandi terlalu panjang.'),
  canEditContent: z.boolean().optional(),
});

const updateTeacherSchema = z.object({
  teacherId: z.string().uuid('ID guru tidak valid.'),
  canEditContent: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

const teacherIdSchema = z.object({
  teacherId: z.string().uuid('ID guru tidak valid.'),
});

const transferSchema = z.object({
  studentId: z.string().uuid('ID siswa tidak valid.'),
  targetTeacherId: z.string().uuid('Pilih guru tujuan yang valid.'),
});

const deleteStudentSchema = z.object({
  studentId: z.string().uuid('ID siswa tidak valid.'),
  mode: z.enum(['anonymize', 'delete']),
  reason: z
    .string()
    .trim()
    .min(5, 'Tuliskan alasan permintaan minimal 5 karakter.')
    .max(200, 'Alasan maksimal 200 karakter.'),
  confirmWord: z.literal('KONFIRMASI'),
});

export async function promoteUserToTeacherAction(input: {
  userId: string;
  canEditContent?: boolean;
}): Promise<{ ok: true; inviteCode: string } | { ok: false; error: string }> {
  const actor = await getAuthenticatedActorOrError(['superadmin']);
  if (!actor.ok) {
    return { ok: false, error: actor.error };
  }

  const parsed = promoteSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? APP_COPY.errors.validation,
    };
  }

  const adminClient = createSupabaseAdminClient();
  const res = await promotePendingUserToTeacher({
    adminClient,
    actorId: actor.profile.id,
    userId: parsed.data.userId,
    canEditContentOverride: parsed.data.canEditContent,
  });

  if (!res.ok) {
    return { ok: false, error: res.error };
  }

  revalidatePath('/admin');
  revalidatePath('/admin/guru');
  revalidatePath('/admin/siswa');
  revalidatePath('/admin/sistem');
  return { ok: true, inviteCode: res.inviteCode };
}

export async function createTeacherAccountAction(input: {
  email: string;
  fullName: string;
  temporaryPassword: string;
  canEditContent?: boolean;
}): Promise<
  | {
      ok: true;
      email: string;
      fullName: string;
      inviteCode: string;
      temporaryPassword: string;
      canEditContent: boolean;
    }
  | { ok: false; error: string }
> {
  const actor = await getAuthenticatedActorOrError(['superadmin']);
  if (!actor.ok) {
    return { ok: false, error: actor.error };
  }

  const parsed = createTeacherSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? APP_COPY.errors.validation,
    };
  }

  const adminClient = createSupabaseAdminClient();
  const res = await createTeacherAccount({
    adminClient,
    actorId: actor.profile.id,
    email: parsed.data.email,
    fullName: parsed.data.fullName,
    temporaryPassword: parsed.data.temporaryPassword,
    canEditContentOverride: parsed.data.canEditContent,
  });

  if (!res.ok) {
    return { ok: false, error: res.error };
  }

  revalidatePath('/admin');
  revalidatePath('/admin/guru');
  revalidatePath('/admin/siswa');
  revalidatePath('/admin/sistem');
  return {
    ok: true,
    email: res.email,
    fullName: res.fullName,
    inviteCode: res.inviteCode,
    temporaryPassword: res.temporaryPassword,
    canEditContent: res.canEditContent,
  };
}

export async function updateTeacherAccountAction(input: {
  teacherId: string;
  canEditContent?: boolean;
  isActive?: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  const actor = await getAuthenticatedActorOrError(['superadmin']);
  if (!actor.ok) {
    return { ok: false, error: actor.error };
  }

  const parsed = updateTeacherSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? APP_COPY.errors.validation,
    };
  }

  const adminClient = createSupabaseAdminClient();
  const res = await updateTeacherAccount({
    adminClient,
    actorId: actor.profile.id,
    teacherId: parsed.data.teacherId,
    canEditContent: parsed.data.canEditContent,
    isActive: parsed.data.isActive,
  });

  if (res.ok) {
    revalidatePath('/admin');
    revalidatePath('/admin/guru');
    revalidatePath('/admin/siswa');
    revalidatePath('/admin/sistem');
  }
  return res;
}

export async function adminRotateTeacherCodeAction(
  teacherId: string,
): Promise<{ ok: boolean; inviteCode?: string; error?: string }> {
  const actor = await getAuthenticatedActorOrError(['superadmin']);
  if (!actor.ok) {
    return { ok: false, error: actor.error };
  }

  const parsed = teacherIdSchema.safeParse({ teacherId });
  if (!parsed.success) {
    return { ok: false, error: APP_COPY.errors.validation };
  }

  const adminClient = createSupabaseAdminClient();
  const res = await rotateTeacherInviteCode({
    adminClient,
    actorId: actor.profile.id,
    teacherId: parsed.data.teacherId,
  });

  if (!res.ok) {
    return { ok: false, error: res.error };
  }

  revalidatePath('/admin');
  revalidatePath('/admin/guru');
  revalidatePath('/admin/siswa');
  revalidatePath('/admin/sistem');
  revalidatePath('/guru');
  revalidatePath('/guru/pengaturan');
  return { ok: true, inviteCode: res.inviteCode };
}

export async function transferStudentTeacherAction(input: {
  studentId: string;
  targetTeacherId: string;
}): Promise<{ ok: boolean; error?: string }> {
  const actor = await getAuthenticatedActorOrError(['superadmin']);
  if (!actor.ok) {
    return { ok: false, error: actor.error };
  }

  const parsed = transferSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? APP_COPY.errors.validation,
    };
  }

  const adminClient = createSupabaseAdminClient();
  const res = await transferActiveStudent({
    adminClient,
    actorId: actor.profile.id,
    studentId: parsed.data.studentId,
    targetTeacherId: parsed.data.targetTeacherId,
  });

  if (res.ok) {
    revalidatePath('/admin');
    revalidatePath('/admin/guru');
    revalidatePath('/admin/siswa');
    revalidatePath('/admin/sistem');
    revalidatePath('/guru');
    revalidatePath('/guru/pengaturan');
    revalidatePath('/belajar');
    revalidatePath('/profil');
  }
  return res;
}

export async function removeOrAnonymizeStudentAction(input: {
  studentId: string;
  mode: 'anonymize' | 'delete';
  reason: string;
  confirmWord: string;
}): Promise<{ ok: boolean; error?: string }> {
  const actor = await getAuthenticatedActorOrError(['superadmin']);
  if (!actor.ok) {
    return { ok: false, error: actor.error };
  }

  const parsed = deleteStudentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? APP_COPY.errors.validation,
    };
  }

  const adminClient = createSupabaseAdminClient();
  const res = await deleteOrAnonymizeStudent({
    adminClient,
    actorId: actor.profile.id,
    studentId: parsed.data.studentId,
    mode: parsed.data.mode,
    reason: parsed.data.reason,
  });

  if (res.ok) {
    revalidatePath('/admin');
    revalidatePath('/admin/guru');
    revalidatePath('/admin/siswa');
    revalidatePath('/admin/sistem');
    revalidatePath('/guru');
    revalidatePath('/guru/pengaturan');
  }
  return res;
}
