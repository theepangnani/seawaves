import type { BrowserContext } from '@playwright/test';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { existsSync } from 'node:fs';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');

const env = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
};
const url = env('NEXT_PUBLIC_SUPABASE_URL');
if (!['127.0.0.1', 'localhost'].includes(new URL(url).hostname)) throw new Error('These tests change data: local Supabase only.');

/** Bypasses every access rule. For arranging and checking test data only. */
export const db = createClient(url, env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false, autoRefreshToken: false } });

/** Signs in as the seeded local admin and gives the browser the same cookies the app would set. */
export async function signInAsAdmin(context: BrowserContext, origin: string) {
  const jar = new Map<string, string>();
  const auth = createServerClient(url, env('NEXT_PUBLIC_SUPABASE_ANON_KEY'), {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (updates) => updates.forEach(({ name, value }) => jar.set(name, value)),
    },
  });
  const { error } = await auth.auth.signInWithPassword({ email: 'admin@example.test', password: 'seawaves-local-admin' });
  if (error) throw error;
  await context.addCookies([...jar].map(([name, value]) => ({ name, value, url: origin })));
}

export const ADMIN_ID = '00000000-0000-4000-8000-0000000000ad';

/** One program with a single place: the first child is enrolled, the second is on the waitlist. */
export async function createFixture() {
  const program = await db.from('programs').insert({
    slug: `s5-data-${Date.now()}`, title: 'S5 Test Program', age_group: 'U9', season: 'Test season', capacity: 1, status: 'open',
  }).select('id, slug').single();
  if (program.error) throw program.error;

  const enroll = async (child: string, last: string) => {
    const { data, error } = await db.rpc('enroll', {
      p: {
        program_id: program.data.id, parent_name: `ZZLEAK_PARENT_${child}`, parent_email: `zzleak_${child}@example.test`.toLowerCase(),
        parent_phone: '+1 416-555-0142', child_first: child, child_last: last, child_dob: '2019-03-04', photo_consent: false,
        medical_notes: `ZZLEAK_NOTES_${child}`, emergency_contact: 'ZZLEAK_EMERGENCY 416-555-0143', privacy_notice_version: 'test',
      },
    }).single<{ id: string; status: string }>();
    if (error) throw error;
    return data;
  };
  const enrolled = await enroll('ZZLEAK_ONE', '=1+1');
  const waiting = await enroll('ZZLEAK_TWO', 'Example');

  const inquiry = await db.from('inquiries').insert({
    name: `ZZLEAK_S5_${Date.now()}`, phone: '416-555-0144', age_group: 'U9', question: 'ZZLEAK_QUESTION from the S5 test',
  }).select('id, name').single();
  if (inquiry.error) throw inquiry.error;

  return { program: program.data, enrolled, waiting, inquiry: inquiry.data };
}

export type Fixture = Awaited<ReturnType<typeof createFixture>>;

export async function removeFixture({ program, enrolled, waiting, inquiry }: Fixture) {
  await db.from('audit_log').delete().in('target', [
    `programs/${program.id}`, `enrollments/${enrolled.id}`, `enrollments/${waiting.id}`, `inquiries/${inquiry.id}`,
  ]);
  await db.from('inquiries').delete().eq('id', inquiry.id);
  await db.from('enrollments').delete().eq('program_id', program.id);
  await db.from('programs').delete().eq('id', program.id);
}

export const auditFor = async (target: string, action: string) => {
  const { data, error } = await db.from('audit_log').select('actor, before, after').eq('target', target).eq('action', action).order('id');
  if (error) throw error;
  return data;
};
