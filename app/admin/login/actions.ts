'use server';

import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { after } from 'next/server';
import { z } from 'zod';
import { requireEnv } from '@/lib/db/env';
import { rateLimit } from '@/lib/forms/rateLimit';

// The one action file under /admin without requireAdmin(): nobody is signed in yet.

export type LoginState = { status: 'idle' | 'sent' | 'invalid' | 'limited' | 'unavailable'; email: string };

/**
 * Emails a sign-in link to an existing user. The answer, its timing and its cookies are the same for every
 * address, so this can't be used to find out who is an admin.
 */
export async function requestSignInLink(_previous: LoginState, form: FormData): Promise<LoginState> {
  const typed = String(form.get('email') ?? '').trim().slice(0, 254);
  const limit = await rateLimit('admin-login', 5, 15 * 60);
  if (!limit.allowed) return { status: limit.reason, email: typed };
  const email = z.email().safeParse(typed);
  if (!email.success) return { status: 'invalid', email: typed };
  try {
    await startSignIn(email.data);
  } catch (error) {
    console.error('Sign-in link failed:', error instanceof Error ? error.name : 'unknown');
    return { status: 'unavailable', email: typed };
  }
  return { status: 'sent', email: typed };
}

/**
 * Resolves as soon as the email request leaves, before Supabase answers: sending takes longer than refusing
 * an unknown address. By then the PKCE verifier cookies are set. Supabase's client deletes them again when
 * the address is unknown, which would show in the response, so later changes are dropped.
 */
async function startSignIn(email: string): Promise<void> {
  const store = await cookies();
  const updates = new Map<string, { value: string; options: CookieOptions }>();
  const { promise: requestLeft, resolve } = Promise.withResolvers<void>();
  let left = false;

  const supabase = createServerClient(requireEnv('NEXT_PUBLIC_SUPABASE_URL'), requireEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY'), {
    global: {
      fetch: (input, init) => {
        left = true;
        resolve();
        return fetch(input, init);
      },
    },
    cookies: {
      getAll: () => store.getAll(),
      setAll: (changed) => {
        if (!left) changed.forEach(({ name, value, options }) => updates.set(name, { value, options }));
      },
    },
  });

  const sending = supabase.auth
    .signInWithOtp({
      email,
      options: { shouldCreateUser: false, emailRedirectTo: new URL('/auth/callback', requireEnv('SITE_URL')).href },
    })
    // Never the address. An unknown one is expected here ("otp_disabled").
    .then(({ error }) => error && console.warn('Sign-in link not sent:', error.code ?? error.name))
    .catch(() => console.error('Sign-in link not sent: request failed'));
  after(sending);
  await Promise.race([requestLeft, sending]);

  // The emailed link lasts an hour, so the verifier doesn't need to outlive it.
  const secure = requireEnv('SITE_URL').startsWith('https:');
  updates.forEach(({ value, options }, name) => {
    store.set(name, value, { ...options, httpOnly: true, secure, ...(value && { maxAge: 60 * 60 }) });
  });
}
