import 'server-only';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { createSessionClient } from '@/lib/db/session';

export type Admin = { userId: string };

/**
 * First line of every admin page, server action and route handler. Anything but a verified admin,
 * including any error, gets the same 404 as a page that doesn't exist.
 */
export async function requireAdmin(): Promise<Admin> {
  // Outside the try: this marks the request dynamic by throwing during prerender, and must not be swallowed.
  await cookies();
  const admin = await verifiedAdmin().catch(() => null);
  if (!admin) notFound();
  return admin;
}

async function verifiedAdmin(): Promise<Admin | null> {
  const supabase = await createSessionClient();
  // getUser() verifies the token with Supabase Auth; getSession() would trust the cookie.
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const { data: isAdmin, error: rpcError } = await supabase.rpc('is_admin');
  return !rpcError && isAdmin === true ? { userId: data.user.id } : null;
}
