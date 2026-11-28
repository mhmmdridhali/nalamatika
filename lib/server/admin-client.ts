import 'server-only';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';

/**
 * Klien Supabase dengan hak akses penuh (bypass RLS).
 * ATURAN WAJIB:
 * - Hanya diimpor dari Server Actions, Route Handlers, atau modul lib/server/*.
 * - Setiap fungsi pemanggil WAJIB memeriksa sesi, peran, dan kepemilikan sendiri sebelum bertindak.
 */
export function createSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variable.',
    );
  }

  return createClient<Database>(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
