import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { sessionCookies } from './cookies';
import { requireEnv } from './env';

/** Client acting as the signed-in user, under RLS. For admin sign-in and is_admin() checks. */
export async function createSessionClient() {
  const store = await cookies();
  return createServerClient(requireEnv('NEXT_PUBLIC_SUPABASE_URL'), requireEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY'), {
    cookieOptions: sessionCookies(),
    cookies: {
      getAll: () => store.getAll(),
      setAll: (updates) => {
        try {
          updates.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Server Components can't write cookies. proxy.ts refreshes the session before they render.
        }
      },
    },
  });
}
