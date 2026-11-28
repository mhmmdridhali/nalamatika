'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { z } from 'zod';
import { APP_COPY } from '@/lib/config/copy';
import { extractClientIp } from '@/lib/invite/rate-limit';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import { getAuthenticatedActorOrError } from '@/lib/server/auth';
import {
  redeemInviteCode,
  removeTeacherStudent,
  rotateTeacherInviteCode,
  toggleTeacherInviteEnabled,
} from '@/lib/server/invite-service';

export interface RedeemActionState {
  ok: boolean;
  message?: string;
  teacherName?: string;
}

const redeemSchema = z.object({
  code: z.string().trim().min(1, 'Masukkan kode 8 karakter dari gurumu.'),
});

const toggleInviteSchema = z.object({
  enabled: z.boolean(),
});

const studentIdSchema = z.object({
  studentId: z.string().uuid('ID siswa tidak valid.'),
});

export async function redeemCodeAction(
  _prevState: RedeemActionState,
  formData: FormData,
): Promise<RedeemActionState> {
  const actor = await getAuthenticatedActorOrError(['pending']);
  if (!actor.ok) {
    return { ok: false, message: actor.error };
  }

  const parsed = redeemSchema.safeParse({
    code: formData.get('code'),
  });
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? APP_COPY.errors.validation,
    };
  }

  const ipHashSecret = process.env.IP_HASH_SECRET;
  if (!ipHashSecret) {
    console.error('[redeemCodeAction] IP_HASH_SECRET tidak terpasang.');
    return { ok: false, message: APP_COPY.errors.unexpected };
  }

  const headerStore = await headers();
  const clientIp = extractClientIp((name) => headerStore.get(name));
  const adminClient = createSupabaseAdminClient();

  const result = await redeemInviteCode({
    adminClient,
    userId: actor.profile.id,
    rawCode: parsed.data.code,
    clientIp,
    ipHashSecret,
  });

  if (!result.ok) {
    return {
      ok: false,
      message: result.message,
    };
  }

  revalidatePath('/gabung');
  revalidatePath('/belajar');
  revalidatePath('/profil');
  revalidatePath('/guru');
  revalidatePath('/guru/pengaturan');

  return {
    ok: true,
    teacherName: result.teacherName,
  };
}

export async function toggleMyInviteEnabledAction(
  enabled: boolean,
): Promise<{ ok: boolean; error?: string }> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) {
    return { ok: false, error: actor.error };
  }

  const parsed = toggleInviteSchema.safeParse({ enabled });
  if (!parsed.success) {
    return { ok: false, error: APP_COPY.errors.validation };
  }

  const adminClient = createSupabaseAdminClient();
  const res = await toggleTeacherInviteEnabled({
    adminClient,
    actorId: actor.profile.id,
    teacherId: actor.profile.id,
    enabled: parsed.data.enabled,
  });

  if (res.ok) {
    revalidatePath('/guru');
    revalidatePath('/guru/pengaturan');
  }
  return res;
}

export async function rotateMyInviteCodeAction(): Promise<{ ok: boolean; error?: string }> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) {
    return { ok: false, error: actor.error };
  }

  const adminClient = createSupabaseAdminClient();
  const res = await rotateTeacherInviteCode({
    adminClient,
    actorId: actor.profile.id,
    teacherId: actor.profile.id,
  });

  if (!res.ok) {
    return { ok: false, error: res.error };
  }

  revalidatePath('/guru');
  revalidatePath('/guru/pengaturan');
  return { ok: true };
}

export async function removeMyStudentAction(
  studentId: string,
): Promise<{ ok: boolean; error?: string }> {
  const actor = await getAuthenticatedActorOrError(['teacher', 'superadmin']);
  if (!actor.ok) {
    return { ok: false, error: actor.error };
  }

  const parsed = studentIdSchema.safeParse({ studentId });
  if (!parsed.success) {
    return { ok: false, error: APP_COPY.errors.validation };
  }

  const adminClient = createSupabaseAdminClient();
  const res = await removeTeacherStudent({
    adminClient,
    actorId: actor.profile.id,
    teacherId: actor.profile.id,
    studentId: parsed.data.studentId,
  });

  if (res.ok) {
    revalidatePath('/guru');
    revalidatePath('/guru/pengaturan');
  }

  return res;
}
