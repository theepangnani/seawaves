import { expect, test } from '@playwright/test';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { randomInt } from 'node:crypto';

// Fictional values only.
const NAME = 'ZZLEAK_S1_PARENT';
let db: SupabaseClient;

const removeInquiries = () => db.from('inquiries').delete().eq('name', NAME).throwOnError();

test.beforeAll(async () => {
  try { process.loadEnvFile('.env.local'); } catch { /* Set by the shell instead. */ }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  if (!['127.0.0.1', 'localhost'].includes(new URL(url).hostname)) throw new Error('This spec writes rows: local Supabase only.');
  db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  await removeInquiries();
});
test.afterAll(removeInquiries);

test('a parent asks a question on the contact page, and it is saved', async ({ page }) => {
  // Its own visitor, so it doesn't use up another test's rate limit.
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}` });
  await page.goto('/contact');
  await page.getByLabel('Your name').fill(NAME);
  await page.getByLabel('Phone').fill('416-555-0140');
  await page.getByLabel('Age group').selectOption('U13');
  await page.getByLabel('Your question').fill('ZZLEAK_S1_QUESTION');
  await page.getByRole('button', { name: 'Send question' }).click();

  const sent = page.locator('main').getByRole('status');
  await expect(sent).toContainText("We'll contact you within 24 hours.");
  await expect(sent).toBeFocused();
  expect(await page.content()).not.toContain('ZZLEAK');

  const { data } = await db.from('inquiries').select().eq('name', NAME).throwOnError();
  expect(data).toHaveLength(1);
  expect(data![0]).toMatchObject({ age_group: 'U13', question: 'ZZLEAK_S1_QUESTION', contacted_at: null });
  expect(data![0].phone.replace(/\D/g, '')).toMatch(/4165550140$/);
});
