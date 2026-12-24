import { createSessionClient } from '@/lib/db/session';

/** POST only, so a link or a prefetch can't sign anyone out. Ends this browser's session, not the admin's others. */
export async function POST() {
  const supabase = await createSessionClient();
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) console.error('Sign-out:', error.code ?? error.name);
  return new Response(null, { status: 303, headers: { Location: '/admin/login', 'Cache-Control': 'no-store' } });
}
