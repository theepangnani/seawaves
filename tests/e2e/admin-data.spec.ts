import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { ADMIN_ID, auditFor, createFixture, db, removeFixture, signInAsAdmin, type Fixture } from './helpers/adminData';

// Other work may use the same local database. So this spec only turns on a switch that no public page reads, and
// resets and checks only that one.
const SWITCH = 'pii_jersey';
const LABEL = 'Jersey numbers';

test.describe.configure({ mode: 'serial' });

let fixture: Fixture;
let lastAuditId = 0;

test.beforeAll(async () => {
  lastAuditId = (await db.from('audit_log').select('id').order('id', { ascending: false }).limit(1)).data?.[0]?.id ?? 0;
  fixture = await createFixture();
});

test.afterAll(async () => {
  await db.from('site_settings').update({ [SWITCH]: false }).eq('id', 1);
  await db.from('audit_log').delete().eq('target', 'site_settings').not(`after->${SWITCH}`, 'is', null).gt('id', lastAuditId);
  if (fixture) await removeFixture(fixture);
});

const csvUrl = () => `/api/admin/enrollments.csv?program=${fixture.program.id}`;

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(', ')}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

test('signed-out visitors get a plain 404 from the export and every page', async ({ request }) => {
  const paths = [
    csvUrl(), '/api/admin/enrollments.csv', '/admin/enrollments', `/admin/enrollments/${fixture.enrolled.id}`,
    '/admin/inquiries', '/admin/privacy', '/admin/audit',
  ];
  for (const path of paths) {
    // A client-side navigation request is answered separately from a page load, and must not leak either.
    for (const headers of [{}, { RSC: '1' }] as Record<string, string>[]) {
      const response = await request.get(path, { headers });
      const body = await response.text();
      if (!('RSC' in headers)) expect(response.status(), path).toBe(404);
      expect(body, path).not.toMatch(/ZZLEAK|S5 Test Program|What the public can see|Audit log/i);
    }
  }
  expect(await auditFor(`programs/${fixture.program.id}`, 'export')).toEqual([]);
});

test.describe('as admin', () => {
  test.beforeEach(async ({ context, baseURL }) => {
    await signInAsAdmin(context, baseURL!);
  });

  test('exports one program, with formulas escaped, and records it', async ({ page }) => {
    await page.goto('/admin/enrollments');
    await page.getByLabel('Program').selectOption(fixture.program.id);
    await page.getByRole('button', { name: 'Show' }).click();
    await expect(page.getByText('Places filled: 1 of 1')).toBeVisible();
    // Showing the button must not count as an export.
    expect(await auditFor(`programs/${fixture.program.id}`, 'export')).toEqual([]);

    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export CSV' }).click();
    expect((await download).suggestedFilename()).toContain(fixture.program.slug);

    const response = await page.request.get(csvUrl());
    expect(response.status()).toBe(200);
    expect(response.headers()['cache-control']).toContain('no-store');
    const csv = await response.text();
    expect(csv).toContain(`"'=1+1"`);
    expect(csv).toContain(`"'+1 416-555-0142"`);
    expect(csv).not.toContain('ZZLEAK_NOTES');
    expect(await auditFor(`programs/${fixture.program.id}`, 'export')).toHaveLength(2);
  });

  test('medical notes and birth dates are not in the list, and notes load only when asked for', async ({ page }) => {
    const list = await page.request.get(`/admin/enrollments?program=${fixture.program.id}`);
    expect(await list.text()).toContain('ZZLEAK_ONE');
    expect(await list.text()).not.toMatch(/ZZLEAK_NOTES|ZZLEAK_PARENT|2019-03-04|Mar 4, 2019|March 4, 2019/);

    await page.goto(`/admin/enrollments/${fixture.enrolled.id}`);
    expect(await page.content()).not.toContain('ZZLEAK_NOTES');
    await page.getByRole('button', { name: 'Show medical notes' }).click();
    await expect(page.getByText('ZZLEAK_NOTES_ZZLEAK_ONE')).toBeVisible();
    await page.getByRole('button', { name: 'Hide medical notes' }).click();
    await expect(page.getByText('ZZLEAK_NOTES_ZZLEAK_ONE')).toHaveCount(0);
  });

  test('moving a child off the waitlist warns about capacity, saves and is recorded; the same request without a session does nothing', async ({ page, playwright, baseURL }) => {
    await page.goto(`/admin/enrollments/${fixture.waiting.id}`);
    await page.getByLabel('Status').selectOption('enrolled');
    await expect(page.getByText('This program is full. Saving makes it 2 of 1 places filled.')).toBeVisible();

    const sent = page.waitForRequest((request) => request.method() === 'POST' && 'next-action' in request.headers());
    await page.getByRole('button', { name: 'Save' }).click();
    const action = await sent;
    await expect(page.getByText('The program is over capacity: 2 of 1 places filled.')).toBeVisible();

    const target = `enrollments/${fixture.waiting.id}`;
    const entry = { actor: ADMIN_ID, before: { status: 'waitlist' }, after: { status: 'enrolled' } };
    expect(await auditFor(target, 'enrollment_status')).toEqual([entry]);

    await db.from('enrollments').update({ status: 'waitlist' }).eq('id', fixture.waiting.id);
    const headers = Object.fromEntries(Object.entries(await action.allHeaders())
      .filter(([name]) => !name.startsWith(':') && !['cookie', 'content-length'].includes(name)));
    const outsider = await playwright.request.newContext({ baseURL });
    const replay = await outsider.post(action.url(), { headers, data: action.postDataBuffer()! });
    expect(replay.status()).toBe(404);
    await outsider.dispose();
    const { data } = await db.from('enrollments').select('status').eq('id', fixture.waiting.id).single();
    expect(data?.status).toBe('waitlist');
    expect(await auditFor(target, 'enrollment_status')).toHaveLength(1);
  });

  test('deleting asks first, removes the row and records the id only', async ({ page }) => {
    await page.goto(`/admin/enrollments/${fixture.waiting.id}`);
    await page.getByRole('button', { name: 'Delete enrollment' }).click();
    const dialog = page.getByRole('dialog', { name: 'Delete this enrollment?' });
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    const count = async () => (await db.from('enrollments').select('id').eq('id', fixture.waiting.id)).data?.length;
    expect(await count()).toBe(1);

    await page.getByRole('button', { name: 'Delete enrollment' }).click();
    await dialog.getByRole('button', { name: 'Delete enrollment' }).click();
    await expect(page.getByText('Enrollment deleted.')).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/enrollments$/);
    expect(await count()).toBe(0);
    expect(await auditFor(`enrollments/${fixture.waiting.id}`, 'enrollment_delete')).toEqual([{ actor: ADMIN_ID, before: null, after: null }]);
  });

  test('mark contacted records the time and the admin', async ({ page }) => {
    await page.goto('/admin/inquiries');
    await page.getByRole('button', { name: `Mark contacted: ${fixture.inquiry.name}` }).click();
    await expect(page.getByText('Marked contacted.')).toBeVisible();
    await expect(page.getByRole('heading', { name: fixture.inquiry.name })).toHaveCount(0);

    const { data } = await db.from('inquiries').select('contacted_at, contacted_by').eq('id', fixture.inquiry.id).single();
    expect(data?.contacted_by).toBe(ADMIN_ID);
    expect(Math.abs(Date.now() - Date.parse(data?.contacted_at))).toBeLessThan(60_000);
    expect(await auditFor(`inquiries/${fixture.inquiry.id}`, 'inquiry_contacted')).toHaveLength(1);

    await page.goto('/admin/inquiries?show=contacted');
    await expect(page.getByRole('listitem').filter({ hasText: fixture.inquiry.name })).toContainText('by You');
  });

  test('a switch asks before turning on, turns off at once, and both are recorded', async ({ page }) => {
    const stored = async () => (await db.from('site_settings').select(SWITCH).eq('id', 1).single()).data?.[SWITCH];
    await page.goto('/admin/privacy');
    const jersey = page.getByRole('switch', { name: LABEL });
    await expect(page.getByRole('switch')).toHaveCount(6);
    await expect(jersey).not.toBeChecked();

    await jersey.click();
    const dialog = page.getByRole('dialog', { name: 'Turn on jersey numbers?' });
    await expect(dialog).toContainText('This will show jersey numbers publicly on the website');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(jersey).not.toBeChecked();
    expect(await stored()).toBe(false);

    await jersey.click();
    await dialog.getByRole('button', { name: 'Turn on' }).click();
    await expect(jersey).toBeChecked();
    await expect(page.getByText(/^Public now: .*Jersey numbers/)).toBeVisible();
    expect(await stored()).toBe(true);

    await jersey.click();
    await expect(jersey).not.toBeChecked();
    await expect(dialog).toBeHidden();
    expect(await stored()).toBe(false);

    const { data } = await db.from('audit_log').select('actor, action, before, after').eq('target', 'site_settings')
      .not(`after->${SWITCH}`, 'is', null).gt('id', lastAuditId).order('id');
    expect(data).toEqual([
      { actor: ADMIN_ID, action: 'pii_switch', before: { [SWITCH]: false }, after: { [SWITCH]: true } },
      { actor: ADMIN_ID, action: 'pii_switch', before: { [SWITCH]: true }, after: { [SWITCH]: false } },
    ]);
    await page.getByRole('main').getByRole('link', { name: 'audit log' }).click();
    await expect(page.getByRole('row').filter({ hasText: `Turned on: ${LABEL}` }).first()).toContainText('You');
  });

  test('every page passes the accessibility scan on a phone and a desktop', async ({ page }) => {
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      for (const path of ['/admin/enrollments', `/admin/enrollments/${fixture.enrolled.id}`, '/admin/inquiries?show=contacted', '/admin/privacy', '/admin/audit']) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Page not found');
        await expect(page.getByText('Loading', { exact: false })).toHaveCount(0);
        await expectAccessible(page);
      }
    }
    await page.getByRole('link', { name: 'Privacy' }).click();
    await page.getByRole('switch', { name: 'Names' }).click();
    await expectAccessible(page);
  });
});
