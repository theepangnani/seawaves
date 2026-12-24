import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { randomInt } from 'node:crypto';

// Own programs, so the seed rows that other specs read stay as they are. Fictional values only.
const PROGRAMS = [
  { slug: 's4-open', title: 'S4 Open', age_group: 'U9', birth_year_min: 2018, birth_year_max: 2020, status: 'open' },
  { slug: 's4-small', title: 'S4 Small', age_group: 'U9', capacity: 2, status: 'open' },
  { slug: 's4-closed', title: 'S4 Closed', age_group: 'U9', status: 'closed' },
  { slug: 's4-late', title: 'S4 Late', age_group: 'U9', enroll_deadline: '2020-01-01T00:00:00Z', status: 'open' },
  { slug: 's4-draft', title: 'S4 Draft', age_group: 'U9', status: 'draft' },
];
let db: SupabaseClient;

async function removePrograms() {
  const { data } = await db.from('programs').select('id').in('slug', PROGRAMS.map(({ slug }) => slug)).throwOnError();
  const ids = data!.map(({ id }) => id);
  await db.from('enrollments').delete().in('program_id', ids).throwOnError();
  await db.from('programs').delete().in('id', ids).throwOnError();
}

test.beforeAll(async () => {
  try { process.loadEnvFile('.env.local'); } catch { /* Set by the shell instead. */ }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  if (!['127.0.0.1', 'localhost'].includes(new URL(url).hostname)) throw new Error('This spec writes rows: local Supabase only.');
  db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  await removePrograms();
  await db.from('programs').insert(PROGRAMS, { defaultToNull: false }).throwOnError();
});
test.afterAll(removePrograms);

// Each test is its own visitor, so none uses up another's rate limit.
test.beforeEach(({ page }) => page.setExtraHTTPHeaders({ 'x-forwarded-for': `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}` }));

async function rows(slug: string) {
  const { data } = await db.from('enrollments').select('*, programs!inner(slug)').eq('programs.slug', slug).order('created_at').throwOnError();
  return data!;
}

async function fill(page: Page, slug: string, childFirst: string, { dob = '2019-05-04', dropped = false } = {}) {
  await page.goto(`/programs/${slug}/enroll`);
  await page.getByLabel('Your name').fill('ZZLEAK_S4_PARENT');
  await page.getByLabel('Email').fill('zzleak-s4@example.test');
  await page.getByLabel('Phone', { exact: true }).fill('416-555-0160');
  await page.getByLabel('First name').fill(childFirst);
  await page.getByLabel('Last name').fill('ZZLEAK_S4_LAST');
  await page.getByLabel('Date of birth').fill(dob);
  await page.getByLabel('Emergency contact').fill('ZZLEAK_S4_AUNT 416-555-0161');
  await page.getByLabel('Medical notes').fill('ZZLEAK_S4_MEDICAL');
  await page.getByRole('radio', { name: 'No' }).check();
  await page.getByRole('checkbox', { name: /privacy notice/ }).check();
  if (dropped) await page.locator('[name=leave_blank]').evaluate((input: HTMLInputElement) => { input.value = 'https://spam.example'; });
}
const submit = (page: Page) => page.locator('button[type=submit]').click();
const message = (page: Page) => page.locator('[data-form-message]');

test('a parent enrolls, and the done page and its address say nothing about the family', async ({ page }) => {
  await fill(page, 's4-open', 'ZZLEAK_S4_HAPPY');
  await submit(page);
  await expect(page).toHaveURL(/\/programs\/s4-open\/enroll\/done\?status=enrolled$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your child is enrolled');
  expect(await page.content()).not.toContain('ZZLEAK');

  const [row] = (await rows('s4-open')).filter(({ child_first }) => child_first === 'ZZLEAK_S4_HAPPY');
  expect(row).toMatchObject({
    status: 'enrolled', age_flag: false, photo_consent: false, medical_notes: 'ZZLEAK_S4_MEDICAL', child_dob: '2019-05-04',
    privacy_notice_version: '2026-12-v1', committee_notified_at: null, notify_error: 'committee:not_configured',
  });
});

test('the same child is refused, and the form keeps what was typed', async ({ page }) => {
  await fill(page, 's4-open', 'ZZLEAK_S4_TWICE');
  await submit(page);
  await expect(page).toHaveURL(/done/);
  await fill(page, 's4-open', 'zzleak_s4_TWICE');
  await submit(page);
  await expect(message(page)).toContainText('We may already have this enrollment');
  await expect(message(page)).toBeFocused();
  await expect(page.getByLabel('Medical notes')).toHaveValue('ZZLEAK_S4_MEDICAL');
  await expect(page.getByRole('radio', { name: 'No' })).toBeChecked();
  expect(page.url()).toMatch(/\/enroll$/);
});

test('the third child in a program for two goes on the waitlist', async ({ page }) => {
  await fill(page, 's4-small', 'ZZLEAK_S4_ONE');
  await submit(page);
  await expect(page).toHaveURL(/status=enrolled$/);
  // Opened while there was room, sent when there was none.
  await fill(page, 's4-small', 'ZZLEAK_S4_THREE');
  const second = await page.context().newPage();
  await fill(second, 's4-small', 'ZZLEAK_S4_TWO');
  await submit(second);
  await expect(second).toHaveURL(/status=enrolled$/);
  await submit(page);
  await expect(page).toHaveURL(/status=waitlist$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your child is on the waitlist');
  expect((await rows('s4-small')).map(({ status }) => status)).toEqual(['enrolled', 'enrolled', 'waitlist']);

  await page.goto('/programs/s4-small/enroll');
  await expect(page.getByRole('button', { name: 'Join waitlist' })).toBeVisible();
});

test('a birth year outside the range is accepted with a warning', async ({ page }) => {
  await fill(page, 's4-open', 'ZZLEAK_S4_OLDER', { dob: '2010-05-04' });
  await submit(page);
  await expect(page).toHaveURL(/status=enrolled&age=1$/);
  await expect(page.getByText("outside this program's range")).toBeVisible();
});

test('a honeypot submission looks accepted and is dropped', async ({ page }) => {
  await fill(page, 's4-open', 'ZZLEAK_S4_BOT', { dropped: true });
  await submit(page);
  await expect(page).toHaveURL(/status=enrolled$/);
  expect((await rows('s4-open')).filter(({ child_first }) => child_first === 'ZZLEAK_S4_BOT')).toEqual([]);
});

test('the sixth submission in ten minutes is refused', async ({ page }) => {
  // The windows are fixed: don't start just before one ends.
  const secondsLeft = 600 - (Math.floor(Date.now() / 1000) % 600);
  test.setTimeout(120_000);
  if (secondsLeft < 45) await page.waitForTimeout((secondsLeft + 1) * 1000);

  await fill(page, 's4-open', 'ZZLEAK_S4_LIMIT');
  await submit(page);
  await expect(page).toHaveURL(/done/);
  await fill(page, 's4-open', 'ZZLEAK_S4_LIMIT');
  const answered = () => page.waitForResponse((response) => response.request().method() === 'POST');
  for (let attempt = 2; attempt <= 5; attempt++) {
    await Promise.all([answered(), submit(page)]);
    await expect(message(page)).toContainText('We may already have this enrollment');
    await expect(page.locator('button[type=submit]')).toHaveText('Enroll now');
  }
  // A new child: only the limit can stop this one.
  await page.getByLabel('First name').fill('ZZLEAK_S4_SIXTH');
  await submit(page);
  await expect(message(page)).toContainText('too many times');
  expect((await rows('s4-open')).filter(({ child_first }) => child_first === 'ZZLEAK_S4_SIXTH')).toEqual([]);
});

test('mistakes are explained next to the field without using up an attempt', async ({ page }) => {
  let posts = 0;
  page.on('request', (request) => { if (request.method() === 'POST') posts++; });
  await fill(page, 's4-open', 'ZZLEAK_S4_MISTAKE');
  await page.getByLabel('Email').fill('zzleak');
  await page.getByLabel('Emergency contact').fill('');
  await submit(page);
  const email = page.getByLabel('Email');
  await expect(email).toBeFocused();
  await expect(email).toHaveAccessibleDescription(/Enter an email address like/);
  await expect(page.getByLabel('Emergency contact')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('First name')).toHaveValue('ZZLEAK_S4_MISTAKE');
  expect(posts).toBe(0);

  // Correcting a field clears its own error only, and focus stays put.
  await email.fill('zzleak-s4@example.test');
  await expect(email).not.toHaveAttribute('aria-invalid');
  await expect(page.getByLabel('Emergency contact')).toHaveAttribute('aria-invalid', 'true');
  await expect(email).toBeFocused();
});

test('losing the connection keeps the form', async ({ page }) => {
  await fill(page, 's4-open', 'ZZLEAK_S4_OFFLINE');
  await page.context().setOffline(true);
  await submit(page);
  await expect(message(page)).toContainText('Check your connection');
  await expect(page.getByLabel('First name')).toHaveValue('ZZLEAK_S4_OFFLINE');
  await page.context().setOffline(false);
  await submit(page);
  await expect(page).toHaveURL(/status=enrolled$/);
});

test.describe('before the scripts load', () => {
  test.use({ javaScriptEnabled: false });
  test('a refused submission keeps what was typed', async ({ page }) => {
    await fill(page, 's4-open', 'ZZLEAK_S4_NOSCRIPT');
    await page.getByLabel('Email').fill('zzleak');
    await submit(page);
    await expect(page.getByText('Enter an email address like')).toBeVisible();
    await expect(page.getByLabel('First name')).toHaveValue('ZZLEAK_S4_NOSCRIPT');
    await expect(page.getByLabel('Medical notes')).toHaveValue('ZZLEAK_S4_MEDICAL');
    await expect(page.getByRole('radio', { name: 'No' })).toBeChecked();
    expect(page.url()).not.toContain('ZZLEAK');
  });
});

test('closed, past-deadline, draft and unknown programs have no form', async ({ page }) => {
  for (const slug of ['s4-closed', 's4-late']) {
    await page.goto(`/programs/${slug}/enroll`);
    await expect(page.getByText('Enrollment closed — contact us')).toBeVisible();
    await expect(page.locator('form')).toHaveCount(0);
  }
  for (const slug of ['s4-draft', 's4-unknown']) {
    expect((await page.goto(`/programs/${slug}/enroll`))?.status(), slug).toBe(404);
  }
});

test('the done page accepts only its own query values', async ({ page }) => {
  for (const query of ['', '?status=x', '?status=enrolled&status=waitlist', '?status=enrolled&age=ZZLEAK']) {
    expect((await page.goto(`/programs/s4-open/enroll/done${query}`))?.status(), query).toBe(404);
  }
});

test('the form and its error state have no accessibility violations', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/programs/s4-open/enroll');
  const scan = async () => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations;
  expect(await scan()).toEqual([]);
  await submit(page);
  await expect(page.getByLabel('Your name')).toBeFocused();
  expect(await scan()).toEqual([]);
});
