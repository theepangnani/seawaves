import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { requireEnv } from './env';

/**
 * Service-role client. It bypasses RLS, so callers own the access check: lib/public/* for public reads,
 * requireAdmin() before anything else. Responses are never cached.
 */
export function createServiceClient() {
  return createClient(requireEnv('NEXT_PUBLIC_SUPABASE_URL'), requireEnv('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  });
}
