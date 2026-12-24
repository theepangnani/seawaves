import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { sessionCookies } from '@/lib/db/cookies';

/**
 * Keeps an admin's session alive: Server Components can't write the refreshed cookie, so it happens here.
 * It decides nothing about access. That is requireAdmin()'s job.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return response;

  const supabase = createServerClient(url, anonKey, {
    cookieOptions: sessionCookies(),
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (updates, headers) => {
        updates.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        updates.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([name, value]) => response.headers.set(name, value));
      },
    },
  });
  try {
    await supabase.auth.getUser();
  } catch {
    // Leave the cookies alone; requireAdmin() denies if the session can't be verified.
  }
  return response;
}

export const config = { matcher: ['/admin/:path*', '/api/admin/:path*'] };
