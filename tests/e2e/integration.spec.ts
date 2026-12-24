import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { createFixture, db, removeFixture, signInAsAdmin, type Fixture } from './helpers/adminData';

// Where the streams meet: programs on Home, and the counts on the dashboard. Home shows the first three open
// programs by start date, so this one starts before any other.
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
let fixture: Fixture | undefined;
let slug: string;

test.beforeAll(async () => {
  fixture = await createFixture();
  slug = fixture.program.slug;
  await db.from('programs').update({ start_date: '2000-01-01' }).eq('id', fixture.program.id).throwOnError();
});

test.afterAll(async () => { if (fixture) await removeFixture(fixture); });

test('Home shows an open program, says it is full, and links to it', async ({ page }) => {
  await page.goto('/');
  const card = page.locator('li').filter({ has: page.getByRole('heading', { level: 3, name: 'S5 Test Program' }) });
  await expect(card.getByText('Full', { exact: true })).toBeVisible();
  await expect(card.getByRole('link')).toHaveAttribute('href', `/programs/${slug}`);
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
  expect(await page.content()).not.toContain('ZZLEAK');

  // Not cached: a program that closes is gone on the next visit.
  await db.from('programs').update({ status: 'closed' }).eq('slug', slug).throwOnError();
  await page.reload();
  await expect(card).toHaveCount(0);
  await db.from('programs').update({ status: 'open' }).eq('slug', slug).throwOnError();
});

test('the dashboard counts places and waitlists, and the menu reaches the audit log', async ({ page, context, baseURL }) => {
  await signInAsAdmin(context, baseURL!);
  await page.goto('/admin');
  const row = page.getByRole('listitem').filter({ hasText: 'S5 Test Program' }).first();
  await expect(row).toContainText('1 of 1');
  await expect(row).toContainText('1 on waitlist');
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
  await page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Audit log' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Audit log' })).toBeVisible();
});

test('a waitlisted child outside the birth years is under Check age, and a failed committee email shows', async ({ page, context, baseURL }) => {
  await signInAsAdmin(context, baseURL!);
  await db.from('enrollments').update({ age_flag: true, committee_notified_at: null }).eq('id', fixture!.waiting.id).throwOnError();
  await db.from('inquiries').update({ committee_notified_at: null }).eq('id', fixture!.inquiry.id).throwOnError();
  await db.from('enrollments').update({ committee_notified_at: new Date().toISOString() })
    .eq('program_id', fixture!.program.id).neq('id', fixture!.waiting.id).throwOnError();

  await page.goto(`/admin/enrollments?program=${fixture!.program.id}&status=flagged`);
  const row = page.getByRole('row').filter({ hasText: 'ZZLEAK_TWO' });
  await expect(row).toContainText('Waitlist');
  await expect(row).toContainText('Check age');
  await expect(row).toContainText('Committee not emailed');
  await expect(page.getByText('ZZLEAK_ONE')).toHaveCount(0);
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);

  await page.goto(`/admin/enrollments?program=${fixture!.program.id}`);
  await expect(page.getByRole('row').filter({ hasText: 'ZZLEAK_ONE' })).not.toContainText('Committee not emailed');

  await page.goto('/admin/inquiries');
  await expect(page.getByRole('listitem').filter({ hasText: fixture!.inquiry.name })).toContainText('Committee not emailed');
});

test('a cancelled family is not in the coach\'s CSV', async ({ page, context, baseURL }) => {
  await signInAsAdmin(context, baseURL!);
  const csv = async () => (await page.request.get(`/api/admin/enrollments.csv?program=${fixture!.program.id}`)).text();
  expect(await csv()).toContain('ZZLEAK_TWO');
  await db.from('enrollments').update({ status: 'cancelled' }).eq('id', fixture!.waiting.id).throwOnError();
  const after = await csv();
  expect(after).toContain('ZZLEAK_ONE');
  expect(after).not.toContain('ZZLEAK_TWO');
});
