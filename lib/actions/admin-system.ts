'use server';

import { revalidatePath } from 'next/cache';
import { createSupabaseAdminClient } from '@/lib/server/admin-client';
import {
  recordManualHeartbeat,
  systemSettingsInputSchema,
  updateSystemSettings,
  type SystemSettingsInput,
} from '@/lib/server/admin-system-service';
import { getAuthenticatedActorOrError } from '@/lib/server/auth';

export async function updateSystemSettingsAction(
  input: SystemSettingsInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const actor = await getAuthenticatedActorOrError(['superadmin']);
  if (!actor.ok) {
    return { ok: false, error: actor.error };
  }

  const parsed = systemSettingsInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Pengaturan tidak valid.',
    };
  }

  const adminClient = createSupabaseAdminClient();
  const res = await updateSystemSettings({
    adminClient,
    actorId: actor.profile.id,
    input: parsed.data,
  });

  if (res.ok) {
    revalidatePath('/admin');
    revalidatePath('/admin/sistem');
  }
  return res;
}

export async function pingHeartbeatAction(): Promise<
  { ok: true; beatAt: string } | { ok: false; error: string }
> {
  const actor = await getAuthenticatedActorOrError(['superadmin']);
  if (!actor.ok) {
    return { ok: false, error: actor.error };
  }

  const adminClient = createSupabaseAdminClient();
  const res = await recordManualHeartbeat({
    adminClient,
    actorId: actor.profile.id,
  });

  if (res.ok) {
    revalidatePath('/admin');
    revalidatePath('/admin/sistem');
  }
  return res;
}
