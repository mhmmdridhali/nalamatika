import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '@/lib/supabase/database.types';

export interface AuditLogInput {
  actorId: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  meta?: Record<string, Json>;
}

/**
 * Mencatat aksi sensitif ke `public.audit_log`.
 * Tidak boleh memasukkan kata sandi, token, jawaban mentah, atau PII siswa sensitif ke `meta`.
 */
export async function writeAuditLog(
  adminClient: SupabaseClient<Database>,
  input: AuditLogInput,
): Promise<void> {
  const { error } = await adminClient.from('audit_log').insert({
    actor_id: input.actorId,
    action: input.action,
    entity: input.entity,
    entity_id: input.entityId ?? null,
    meta: input.meta ?? {},
  });

  if (error) {
    console.error('[audit_log] gagal mencatat aksi:', input.action, error.code);
  }
}
