import type { NextRequest } from 'next/server';
import { createSessionClient } from '@/lib/db/session';

/**
 * Where the emailed link lands. It always goes to one of two fixed pages, so it can't be used as an open
 * redirect: no `next` or similar parameter is read. The code only works in the browser that asked for it,
 * because the PKCE verifier is in that browser's cookie.
 */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  const signedIn = code ? await signIn(code).catch(() => false) : false;
  return new Response(null, {
    status: 303,
    headers: { Location: signedIn ? '/admin' : '/admin/login?error=link', 'Cache-Control': 'no-store' },
  });
}

async function signIn(code: string): Promise<boolean> {
  const supabase = await createSessionClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return false;
  const { data: isAdmin } = await supabase.rpc('is_admin');
  if (isAdmin === true) return true;
  // A real user who is not an admin: leave no session behind, and say no more than for a bad link.
  await supabase.auth.signOut({ scope: 'local' });
  return false;
}
