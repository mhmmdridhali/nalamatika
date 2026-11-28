import { createBrowserClient } from '@supabase/ssr';
import type { Database } from './database.types';
import { requireSupabasePublicConfig } from './env';

export function createSupabaseBrowserClient() {
  const { url, key } = requireSupabasePublicConfig();
  return createBrowserClient<Database>(url, key);
}
