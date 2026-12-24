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
