import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { requireEnv } from './env';

const READ_TIMEOUT_MS = 5_000;

/**
 * Service-role client. It bypasses RLS, so callers own the access check: lib/public/* for public reads,
 * requireAdmin() before anything else. Responses are never cached.
 */
export function createServiceClient() {
  return createClient(requireEnv('NEXT_PUBLIC_SUPABASE_URL'), requireEnv('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    // A slow database shows the error page instead of hanging, so reads stop early and are not repeated.
    // Writes have no limit: stopping one leaves it unknown whether it was saved.
    db: { retry: false },
    global: {
      fetch: (input, init) => {
        const read = init?.method === 'GET' || init?.method === 'HEAD';
        const signal = read ? AbortSignal.any([AbortSignal.timeout(READ_TIMEOUT_MS), ...(init.signal ? [init.signal] : [])]) : init?.signal;
        return fetch(input, { ...init, signal, cache: 'no-store' });
      },
    },
  });
}
