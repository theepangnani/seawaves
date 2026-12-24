import { expect, test, type APIRequestContext } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
// This file writes programs and flips a personal-data switch, so it only ever runs against a local database.
if (!['127.0.0.1', 'localhost'].includes(new URL(url || 'http://unset').hostname)) throw new Error('programs.spec.ts needs a local Supabase');
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY ?? '', { auth: { persistSession: false } });

const SITE = process.env.SITE_URL || 'http://localhost:3000';
const FACEBOOK = { 'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)' };
// Client-side navigation asks for the React payload instead of HTML.
const RSC = { RSC: '1' };
const LEAK = /ZZLEAK/i;

const PROGRAMS: { slug: string; [column: string]: unknown }[] = [
  // The seed's u9-open can be filled up by the enrollment tests, so these tests bring their own.
  { slug: 's3-open', title: 'S3 Open Program', age_group: 'U9', status: 'open', capacity: 5, description_md: 'First touches and **lots of fun**.' },
  { slug: 's3-closed', title: 'S3 Closed Program', age_group: 'U13', status: 'closed' },
  { slug: 's3-full', title: 'S3 Full Program', age_group: 'U13', status: 'open', capacity: 1 },
  { slug: 's3-deadline', title: 'S3 Past Deadline', age_group: 'U16', status: 'open', enroll_deadline: '2026-05-02T03:59:59Z' },
  { slug: 's3-draft', title: 'S3 Draft', age_group: 'U16', status: 'draft' },
  { slug: 's3-archived', title: 'S3 Archived', age_group: 'U16', status: 'archived' },
  { slug: 's3-cover', title: 'S3 Cover', age_group: 'U9', status: 'open', cover_path: 's3/cover.jpg', description_md: '**Bold** <script>window.s3 = 1</script> words.' },
];

const must = async (what: string, query: PromiseLike<{ error: { code: string } | null }>) => {
  const { error } = await query;
  if (error) throw new Error(`${what}: ${error.code}`);
};
const setNames = (on: boolean) => must('pii_names', db.from('site_settings').update({ pii_names: on }).eq('id', 1));

async function cleanUp() {
  const { data } = await db.from('programs').select('id').like('slug', 's3-%');
  const ids = (data ?? []).map((row) => row.id as string);
  await must('delete enrollments', db.from('enrollments').delete().in('program_id', ids));
  await must('delete programs', db.from('programs').delete().in('id', ids));
}

async function fetchText(request: APIRequestContext, path: string, headers: Record<string, string> = {}) {
  const response = await request.get(path, { headers });
  return { status: response.status(), text: await response.text() };
}

const tag = (html: string, name: string) =>
  new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`).exec(html.slice(0, html.indexOf('</head>')))?.[1];

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  await setNames(false);
  await cleanUp();
  for (const program of PROGRAMS) await must(program.slug, db.from('programs').insert(program));
  const { data } = await db.from('programs').select('id, slug').like('slug', 's3-%');
  const idOf = (slug: string) => (data ?? []).find((row) => row.slug === slug)?.id as string;
  await must('coaches', db.from('program_coaches').insert(
    ['s3-open', 's3-closed', 's3-full'].map((slug) => ({ program_id: idOf(slug), display_name: `ZZLEAK_COACH_${slug}` })),
  ));
  await must('enroll', db.rpc('enroll', {
    p: {
      program_id: idOf('s3-full'), parent_name: 'ZZLEAK_S3', parent_email: 'ZZLEAK_S3@example.test', parent_phone: '416-555-0100',
      child_first: 'ZZLEAK_S3', child_last: 'ZZLEAK_S3', child_dob: '2015-01-01', photo_consent: false,
      emergency_contact: 'ZZLEAK_S3', privacy_notice_version: 'test',
    },
  }));
});

test.afterAll(async () => {
  await setNames(false);
  await cleanUp();
});

test('Facebook gets every preview tag, with absolute addresses, in the first HTML', async ({ request }) => {
  const { status, text } = await fetchText(request, '/programs/s3-open', FACEBOOK);
  expect(status).toBe(200);
  const description = 'First touches and lots of fun.';
  const image = `${new URL('/og-default.jpg', SITE)}`;
  const expected = {
    'og:title': 'S3 Open Program', 'og:description': description, 'og:type': 'website',
    'og:url': `${new URL('/programs/s3-open', SITE)}`, 'og:image': image, 'og:image:width': '1200', 'og:image:height': '630',
    'twitter:card': 'summary_large_image', 'twitter:title': 'S3 Open Program', 'twitter:description': description, 'twitter:image': image,
  };
  for (const [name, content] of Object.entries(expected)) expect(tag(text, name), name).toBe(content);
});

test('a cover replaces the default preview image, and markup in a description stays text', async ({ request }) => {
  const { text } = await fetchText(request, '/programs/s3-cover', FACEBOOK);
  const cover = `${url}/storage/v1/object/public/program-covers/s3/cover.jpg`;
  expect(tag(text, 'og:image')).toBe(cover);
  expect(tag(text, 'twitter:image')).toBe(cover);
  expect(text).toContain('<strong>Bold</strong>');
  expect(text).not.toContain('<script>window.s3');
});

test('draft, archived and unknown programs are the same real 404', async ({ request }) => {
  for (const headers of [{}, FACEBOOK, RSC] as Record<string, string>[]) {
    for (const slug of ['u16-draft', 's3-draft', 's3-archived', 's3-no-such-program']) {
      const { status, text } = await fetchText(request, `/programs/${slug}`, headers);
      // Next answers client-side navigation with 200 and the not-found page inside. Only the content matters there.
      if (headers !== RSC) expect(status, `${slug} ${JSON.stringify(headers)}`).toBe(404);
      expect(text, slug).not.toMatch(/U16 Summer Camp|S3 Draft|S3 Archived/);
    }
  }
});

test('open: Enroll now is on the first phone screen and leads to the form', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/programs/s3-open');
  const enroll = page.getByRole('link', { name: 'Enroll now' });
  await expect(enroll).toBeInViewport({ ratio: 1 });
  await expect(enroll).toHaveAttribute('href', '/programs/s3-open/enroll');
});

test('full, closed and past deadline each say so', async ({ page }) => {
  const main = page.getByRole('main');
  await page.goto('/programs/s3-full');
  await expect(main.getByText('Full', { exact: true })).toBeVisible();
  await expect(main.getByRole('link', { name: 'Join waitlist' })).toHaveAttribute('href', '/programs/s3-full/enroll');

  await page.goto('/programs/s3-closed');
  await expect(main.getByText(/^Enrollment closed\./)).toBeVisible();
  await expect(main.locator('a[href$="/enroll"]')).toHaveCount(0);

  await page.goto('/programs/s3-deadline');
  await expect(main.getByText('Deadline passed')).toBeVisible();
  await expect(main.getByText(/^Enrollment closed on May 1, 2026/)).toBeVisible();
  await expect(main.locator('a[href$="/enroll"]')).toHaveCount(0);
});

test('the list shows open programs only and filters by age group', async ({ page }) => {
  await page.goto('/programs');
  const main = page.getByRole('main');
  await expect(main.getByRole('link', { name: 'S3 Open Program' })).toBeVisible();
  for (const hidden of ['S3 Closed Program', 'U16 Summer Camp', 'S3 Draft', 'S3 Archived']) await expect(main.getByText(hidden)).toHaveCount(0);

  await page.getByRole('navigation', { name: 'Age group' }).getByRole('link', { name: 'U13' }).click();
  await expect(page).toHaveURL(/\?age=U13$/);
  await expect(main.getByRole('link', { name: 'S3 Full Program' })).toBeVisible();
  await expect(main.getByRole('link', { name: 'S3 Open Program' })).toHaveCount(0);
});

test('Share copies the public link on a computer', async ({ page, context }) => {
  await page.goto('/programs/s3-open');
  // The test runs on http, where only localhost has a clipboard, so stand in for it.
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text: string) => { document.title = text; } } });
  });
  await page.getByRole('button', { name: 'Share' }).click();
  await expect(page.getByRole('status').getByText(/Link copied/)).toBeVisible();
  await expect(page).toHaveTitle(`${new URL('/programs/s3-open', SITE)}`);
  await context.close();
});

test('coach names: absent everywhere while the switch is off, shown on the next request once on, gone again after', async ({ request }) => {
  const paths = ['/programs', '/programs/s3-open', '/programs/s3-closed', '/programs/s3-full'];
  const noNames = async () => {
    for (const path of paths) {
      for (const headers of [{}, FACEBOOK, RSC]) {
        const { status, text } = await fetchText(request, path, headers);
        expect(status, path).toBe(200);
        expect(text, path).not.toMatch(LEAK);
      }
    }
  };
  await noNames();
  try {
    await setNames(true);
    const { text } = await fetchText(request, '/programs/s3-open', FACEBOOK);
    expect(text).toContain('ZZLEAK_COACH_s3-open');
    // Never in the tags, even then. No parent or child is ever shown.
    expect(text.slice(0, text.indexOf('</head>'))).not.toMatch(LEAK);
    expect(text).not.toMatch(/ZZLEAK_(PARENT|CHILD|MEDICAL|EMERGENCY)/i);
  } finally {
    await setNames(false);
  }
  await noNames();
});

test('when the database refuses, the page shows the designed error and no details', async ({ page }) => {
  const port = String(Number(process.env.PORT ?? '3000') + 10);
  const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', port], {
    env: { ...process.env, SUPABASE_SERVICE_ROLE_KEY: 'not-a-key' },
    stdio: 'ignore',
  });
  try {
    const base = `http://127.0.0.1:${port}`;
    await expect(async () => { await fetch(base); }).toPass({ timeout: 30_000 });
    for (const path of ['/programs', '/programs/s3-open']) {
      const response = await page.goto(base + path);
      expect(response?.status(), path).toBe(500);
      await expect(page.getByRole('alert').getByText('This page did not load')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
      expect(await response?.text()).not.toMatch(/Public read failed|JWT|not-a-key|54321/);
    }
  } finally {
    server.kill();
  }
});
