import { expect, test, type Browser, type BrowserContext, type Page, type Request } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { createHash, randomInt, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

// Needs local Supabase and port 3000: local Auth only lets sign-in links return there.
// Everything it creates starts with "s2-" and is deleted at the end. Seed rows are not touched.
if (existsSync('.env.local')) process.loadEnvFile('.env.local');

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const MAILPIT = 'http://127.0.0.1:54324/api/v1';
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(SUPABASE_URL)) throw new Error('This spec writes data. It runs against local Supabase only.');

const run = randomUUID().slice(0, 8);
const ADMIN = `s2-admin-${run}@example.test`;
const MEMBER = `s2-member-${run}@example.test`;
const STRANGER = `s2-stranger-${run}@example.test`;
const COACH = 'ZZLEAK_S2_COACH';
/** A real, plain PNG of that size. */
function png(width: number, height: number, text?: string): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const [length, crc] = [Buffer.alloc(4), Buffer.alloc(4)];
    length.writeUInt32BE(data.length);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bits per pixel, greyscale
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header), ...(text ? [chunk('tEXt', Buffer.from(`Comment\0${text}`))] : []), chunk('IDAT', deflateSync(Buffer.alloc((width + 1) * height))), chunk('IEND', Buffer.alloc(0)),
  ]);
}
const PNG = png(1200, 630);
const PNG_WITH_LOCATION = png(1200, 630, 'ZZLEAK_GPS');

const db = createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const userIds: string[] = [];
const ips: string[] = [];
let session: Awaited<ReturnType<BrowserContext['storageState']>>;

// One worker, in order: the tests share the sign-in from beforeAll.
test.describe.configure({ mode: 'default' });
test.use({ baseURL: 'http://localhost:3000' });

/** Sign-in attempts are limited per address, so each visitor gets its own. */
function visitor(browser: Browser) {
  const ip = `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`;
  ips.push(ip);
  return browser.newContext({ baseURL: 'http://localhost:3000', extraHTTPHeaders: { 'x-forwarded-for': ip } });
}

async function askForLink(page: Page, email: string) {
  await page.goto('/admin/login');
  await page.getByLabel('Email').fill(email);
  const [response] = await Promise.all([
    page.waitForResponse((r) => r.request().method() === 'POST'),
    page.getByRole('button', { name: 'Send sign-in link' }).click(),
  ]);
  return response;
}

const messagesTo = async (email: string): Promise<{ ID: string }[]> =>
  (await (await fetch(`${MAILPIT}/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json()).messages;

/** Auth skips a second email to the same person within a second. */
const pause = () => new Promise((done) => setTimeout(done, 1500));

/** Asks for a link and returns the one that arrives, never an earlier one. */
async function newLink(page: Page, email: string): Promise<string> {
  await pause();
  const before = new Set((await messagesTo(email)).map(({ ID }) => ID));
  await askForLink(page, email);
  let id = '';
  await expect.poll(async () => (id = (await messagesTo(email)).find(({ ID }) => !before.has(ID))?.ID ?? ''), { timeout: 15_000 }).not.toBe('');
  const { Text } = await (await fetch(`${MAILPIT}/message/${id}`)).json();
  return Text.match(/https?:\/\/\S+\/verify\S+/)[0].replace(/[)\]]+$/, '');
}

const program = async (slug: string) =>
  (await db.from('programs').select('*, program_coaches(display_name)').eq('slug', slug).maybeSingle().throwOnError()).data;
const auditOf = async (id: string) =>
  (await db.from('audit_log').select('action, actor, before, after').eq('target', `programs/${id}`).order('id').throwOnError()).data ?? [];

/** Checks the message and closes it, so messages don't pile up over the buttons. */
async function dismissed(page: Page, message: string) {
  await expect(page.getByText(message)).toBeVisible();
  await page.getByRole('button', { name: 'Dismiss message' }).click();
  await expect(page.getByText(message)).toBeHidden();
}

/** Captures the server action request a click sends, without letting it reach the server. */
async function capture(page: Page, act: () => Promise<unknown>): Promise<Request> {
  const sent = page.waitForRequest((r) => r.method() === 'POST' && 'next-action' in r.headers());
  await page.route('**/admin/programs/**', (route) => (route.request().method() === 'POST' ? route.abort() : route.fallback()));
  await act();
  const request = await sent;
  await page.unroute('**/admin/programs/**');
  return request;
}

const replay = (request: Request, headers: Record<string, string> = {}) =>
  fetch(request.url(), {
    method: 'POST',
    headers: {
      'next-action': request.headers()['next-action'],
      'content-type': request.headers()['content-type'],
      accept: 'text/x-component',
      origin: 'http://localhost:3000',
      ...headers,
    },
    body: request.postData(),
  });

test.beforeAll(async ({ browser }) => {
  for (const email of [ADMIN, MEMBER]) {
    const { data, error } = await db.auth.admin.createUser({ email, email_confirm: true });
    if (error) throw error;
    userIds.push(data.user.id);
  }
  await db.from('admins').insert({ user_id: userIds[0] }).throwOnError();

  const context = await visitor(browser);
  const page = await context.newPage();
  await page.goto(await newLink(page, ADMIN));
  await expect(page).toHaveURL('/admin');
  session = await context.storageState();
  await context.close();
});

test.afterAll(async () => {
  const issued = await db.from('audit_log').select('target').in('actor', userIds).eq('action', 'program_cover_issue');
  const covers = (issued.data ?? []).map(({ target }) => target.replace('program-covers/', ''));
  if (covers.length) await db.storage.from('program-covers').remove(covers);
  await db.from('programs').delete().like('slug', `s2-%-${run}`);
  await db.from('audit_log').delete().in('actor', userIds);
  for (const id of userIds) await db.auth.admin.deleteUser(id);
  await db.from('rate_limits').delete().in('ip_hash', ips.map((ip) => createHash('sha256').update(ip + process.env.IP_HASH_SALT).digest('hex')));
  const mail = (await Promise.all([ADMIN, MEMBER, STRANGER].map(messagesTo))).flat().map(({ ID }) => ID);
  if (mail.length) await fetch(`${MAILPIT}/messages`, { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ IDs: mail }) });
});

test.describe('sign-in', () => {
  test('a signed-out visitor gets a 404 on every program page, with nothing in it', async ({ request }) => {
    for (const path of ['/admin', '/admin/programs', '/admin/programs/new', '/admin/programs/00000000-0000-4000-8000-000000000009/edit']) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(404);
      // In-app navigation asks for data instead of a page. Next answers 200 there, so the content is what counts.
      const data = await request.get(path, { headers: { rsc: '1' } });
      for (const body of [await response.text(), await data.text()]) {
        expect(body, path).not.toMatch(/Create program|U9 Learn to Play|Seawaves Admin|<title>(Programs|Dashboard|Edit)/);
        expect(body, path).toContain('Page not found');
      }
    }
  });

  test('the answer is the same for an admin and a stranger, and no user is created', async ({ browser }) => {
    await pause();
    const mailed = (await messagesTo(ADMIN)).length;
    const seen: { status: number; text: string; cookies: string[] }[] = [];
    for (const email of [ADMIN, STRANGER]) {
      const context = await visitor(browser);
      const page = await context.newPage();
      const response = await askForLink(page, email);
      await expect(page.getByRole('heading', { name: 'Check your email' })).toBeFocused();
      seen.push({
        status: response.status(),
        text: (await page.getByRole('main').innerText()).replaceAll(email, 'EMAIL'),
        cookies: (await context.cookies()).map(({ name, httpOnly }) => `${name} ${httpOnly}`).sort(),
      });
      await context.close();
    }
    expect(seen[0].cookies.length).toBeGreaterThan(0);
    // The per-request part of a verifier cookie's name is random.
    const stable = (s: (typeof seen)[number]) => ({ ...s, cookies: s.cookies.map((c) => c.replace(/-flow-[\w-]+-code/, '-flow-ID-code')) });
    expect(stable(seen[1])).toEqual(stable(seen[0]));
    await expect.poll(async () => (await messagesTo(ADMIN)).length).toBe(mailed + 1);
    expect(await messagesTo(STRANGER)).toEqual([]);
    const { data } = await db.auth.admin.listUsers({ perPage: 1000 });
    expect(data.users.some(({ email }) => email === STRANGER)).toBe(false);
  });

  test('a link does not work in another browser, or twice', async ({ browser }) => {
    const mine = await visitor(browser);
    const page = await mine.newPage();
    const link = await newLink(page, ADMIN);

    const other = await visitor(browser);
    const stranger = await other.newPage();
    for (let visit = 0; visit < 2; visit++) {
      await stranger.goto(link);
      await expect(stranger).toHaveURL(/\/admin\/login\?error=link/);
      await expect(stranger.getByRole('main').getByRole('alert')).toContainText('didn’t work');
      expect((await stranger.goto('/admin'))?.status()).toBe(404);
    }
    // Used up by the first visit, so it is dead in the right browser too.
    await page.goto(link);
    await expect(page).toHaveURL(/\/admin\/login\?error=link/);
    await Promise.all([mine.close(), other.close()]);
  });

  test('a signed-in user who is not an admin is turned away without a session', async ({ browser }) => {
    const context = await visitor(browser);
    const page = await context.newPage();
    await page.goto(await newLink(page, MEMBER));
    await expect(page).toHaveURL(/\/admin\/login\?error=link/);
    expect((await context.cookies()).filter(({ name, value }) => /auth-token(\.\d+)?$/.test(name) && value)).toEqual([]);
    expect((await page.goto('/admin'))?.status()).toBe(404);
    await context.close();
  });

  test('the callback never redirects off the site', async ({ request }) => {
    for (const query of ['', '?code=x', '?code=x&next=https://evil.example', '?next=//evil.example&redirect_to=https://evil.example']) {
      const response = await request.get(`/auth/callback${query}`, { maxRedirects: 0 });
      expect(response.status()).toBe(303);
      expect(response.headers().location).toBe('/admin/login?error=link');
    }
  });

  test('the sixth attempt in a row is refused, whoever it is for', async ({ browser }) => {
    const context = await visitor(browser);
    const page = await context.newPage();
    // Counters restart on the quarter hour; don't straddle it.
    const left = 900_000 - (Date.now() % 900_000);
    if (left < 20_000) await page.waitForTimeout(left);
    for (let i = 0; i < 5; i++) {
      await askForLink(page, STRANGER);
      await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
    }
    await askForLink(page, STRANGER);
    await expect(page.getByRole('main').getByRole('alert')).toContainText('Too many attempts');
    await context.close();
  });

  test('scripts on a page cannot read the session cookie', async () => {
    const tokens = session.cookies.filter(({ name }) => /auth-token(\.\d+)?$/.test(name));
    expect(tokens.length).toBeGreaterThan(0);
    for (const { name, httpOnly } of tokens) expect(httpOnly, name).toBe(true);
  });

  test('sign out ends the session, and only a POST can do it', async ({ browser }) => {
    const context = await visitor(browser);
    const page = await context.newPage();
    await page.goto(await newLink(page, ADMIN));
    await expect(page).toHaveURL('/admin');
    expect((await context.request.get('/auth/signout')).status()).toBe(405);
    const old = await context.storageState();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL('/admin/login');
    expect((await page.goto('/admin'))?.status()).toBe(404);
    // The old cookies are dead too, not just forgotten by this browser.
    const replayed = await browser.newContext({ baseURL: 'http://localhost:3000', storageState: old });
    expect((await replayed.request.get('/admin')).status()).toBe(404);
    await Promise.all([context.close(), replayed.close()]);
  });
});

test.describe('programs', () => {
  test.use({ storageState: async ({}, provide) => provide(session) });

  test('create, publish, edit, close, reopen, archive and restore', async ({ page, context }) => {
    const slug = `s2-summer-${run}`;
    await page.goto('/admin/programs');
    await page.getByRole('link', { name: 'Create program' }).click();

    // An empty form says what is missing and moves to the first problem.
    await page.getByRole('button', { name: 'Save draft' }).click();
    await expect(page.getByLabel('Title')).toBeFocused();
    await expect(page.getByText('Enter a title.')).toBeVisible();

    await page.getByLabel('Title').fill(`S2 Summer ${run}`);
    await expect(page.getByLabel('Web address')).toHaveValue(slug);
    await page.getByLabel('Description').fill('Small-sided games.');
    await page.getByLabel('Age group').selectOption('U9');
    await page.getByLabel('Capacity').fill('12');
    await page.getByLabel('Enrollment deadline').fill('2027-07-01');
    await page.getByRole('button', { name: 'Add coach' }).click();
    await page.getByLabel('Coach 1', { exact: false }).first().fill(COACH);
    await page.getByRole('button', { name: 'Save draft' }).click();
    await expect(page).toHaveURL(/\/admin\/programs\/[\w-]+\/edit$/);
    await dismissed(page, 'Draft saved');

    const draft = await program(slug);
    expect(draft).toMatchObject({ status: 'draft', capacity: 12, program_coaches: [{ display_name: COACH }] });
    expect(new Date(draft.enroll_deadline).toISOString()).toBe('2027-07-02T03:59:59.000Z');
    const publicRead = () => fetch(`${SUPABASE_URL}/rest/v1/programs?slug=eq.${slug}&select=slug`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! },
    }).then((r) => r.json());
    expect(await publicRead()).toEqual([]);

    // Publishing saves what is on the screen first.
    await page.getByLabel('Price').fill('Free');
    await page.getByRole('button', { name: 'Publish' }).click();
    await dismissed(page, 'Program published');
    await expect(page.getByText('Open', { exact: true })).toBeVisible();
    const open = await program(slug);
    expect(open).toMatchObject({ status: 'open', price_text: 'Free' });
    expect(Date.parse(open.updated_at)).toBeGreaterThan(Date.parse(draft.updated_at));
    expect(await publicRead()).toEqual([{ slug }]);
    const publicPage = await context.newPage();
    expect((await publicPage.goto(`/programs/${slug}`))?.status()).toBe(200);
    await expect(publicPage.getByRole('heading', { level: 1 })).toHaveText(`S2 Summer ${run}`);
    await expect(publicPage.getByText('Small-sided games.')).toBeVisible();
    await expect(publicPage.getByText(/July 1, 2027/)).toBeVisible();

    await page.getByRole('button', { name: 'Close enrollment' }).click();
    await dismissed(page, 'Enrollment closed');
    await expect.poll(async () => (await program(slug)).status).toBe('closed');
    await page.getByRole('button', { name: 'Reopen enrollment' }).click();
    await dismissed(page, 'Enrollment reopened');
    await expect.poll(async () => (await program(slug)).status).toBe('open');

    await page.getByRole('button', { name: 'Archive program' }).click();
    const dialog = page.getByRole('dialog', { name: 'Archive this program?' });
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    expect((await program(slug)).status).toBe('open');
    await page.getByRole('button', { name: 'Archive program' }).click();
    await dialog.getByRole('button', { name: 'Archive program' }).click();
    await dismissed(page, 'Program archived');
    await expect.poll(async () => (await program(slug)).status).toBe('archived');
    expect(await publicRead()).toEqual([]);
    expect((await publicPage.goto(`/programs/${slug}`))?.status()).toBe(404);
    await page.getByRole('button', { name: 'Move to drafts' }).click();
    // The message comes after the audit row; the status alone can be seen before it.
    await dismissed(page, 'Program moved back to drafts');
    await expect.poll(async () => (await program(slug)).status).toBe('draft');

    const log = await auditOf(draft.id);
    expect(log.map(({ action }) => action)).toEqual([
      'program_create',
      'program_update', 'program_status', // publish: saves, then opens
      'program_status', // close
      'program_update', 'program_status', // reopen
      'program_status', 'program_status', // archive, back to drafts
    ]);
    expect(log.every(({ actor }) => actor === userIds[0])).toBe(true);
    expect(JSON.stringify(log)).not.toContain('ZZLEAK');
    expect(JSON.stringify({ ...draft, program_coaches: null })).not.toContain('ZZLEAK');
  });

  test('an address already in use is reported on its field', async ({ page }) => {
    await page.goto('/admin/programs/new');
    await page.getByLabel('Title').fill('Copy');
    await page.getByLabel('Web address').fill('u9-open');
    await page.getByLabel('Description').fill('Copy');
    await page.getByLabel('Age group').selectOption('U9');
    await page.getByRole('button', { name: 'Save draft' }).click();
    await expect(page.getByText('Another program uses this address.')).toBeVisible();
    await expect(page.getByLabel('Web address')).toBeFocused();
  });

  test('cover: wrong files are refused by the form, the action and the bucket', async ({ page }) => {
    const slug = `s2-cover-${run}`;
    await page.goto('/admin/programs/new');
    const cover = page.getByLabel('Cover image');
    const big = Buffer.alloc(6 * 1024 * 1024);
    await cover.setInputFiles({ name: 'big.png', mimeType: 'image/png', buffer: big });
    await expect(page.getByText('This image is over 5 MB.')).toBeVisible();
    for (const [name, mimeType] of [['notes.txt', 'text/plain'], ['logo.svg', 'image/svg+xml']]) {
      await cover.setInputFiles({ name, mimeType, buffer: Buffer.from('<svg/>') });
      await expect(page.getByText('Choose a JPG, PNG or WebP image.')).toBeVisible();
    }

    await cover.setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') });
    await expect(page.getByText('This file could not be opened as an image.')).toBeVisible();
    await cover.setInputFiles({ name: 'small.png', mimeType: 'image/png', buffer: png(400, 300) });
    await expect(page.getByText('This image is 400 × 300 pixels. Choose one of at least 1200 × 630.')).toBeVisible();

    // Skip the form: the action itself refuses.
    const request = await capture(page, () => cover.setInputFiles({ name: 'ok.png', mimeType: 'image/png', buffer: PNG }));
    const cookie = session.cookies.map(({ name, value }) => `${name}=${value}`).join('; ');
    const ask = (file: object) => fetch(request.url(), {
      method: 'POST',
      headers: { 'next-action': request.headers()['next-action'], 'content-type': 'text/plain;charset=UTF-8', origin: 'http://localhost:3000', cookie },
      body: JSON.stringify([file]),
    }).then((r) => r.text());
    expect(await ask({ type: 'image/svg+xml', size: 10 })).toContain('"ok":false');
    expect(await ask({ type: 'image/png', size: big.length })).toContain('"ok":false');

    // Lie to the action: the bucket refuses the real file.
    const put = (url: string, type: string, body: Buffer) =>
      fetch(url, { method: 'PUT', headers: { 'content-type': type }, body: new Uint8Array(body) }).then((r) => r.ok);
    const issued = await ask({ type: 'image/png', size: 100 });
    const uploadUrl = issued.match(/"uploadUrl":"([^"]+)"/)![1];
    expect(await put(uploadUrl, 'image/png', big)).toBe(false);
    expect(await put(uploadUrl, 'text/html', Buffer.from('<script>'))).toBe(false);

    // A path that was never issued, and one that was issued but never uploaded, can't be saved.
    await page.getByLabel('Title').fill(`S2 Cover ${run}`);
    await page.getByLabel('Description').fill('Cover');
    await page.getByLabel('Age group').selectOption('U9');
    const neverUploaded = uploadUrl.match(/covers\/[\w-]+\.png/)![0];
    for (const path of ['covers/00000000-0000-4000-8000-000000000000.png', '../../secret.png', neverUploaded]) {
      await page.route('**/admin/programs/new', async (route) => {
        if (route.request().method() !== 'POST') return route.fallback();
        const body = JSON.parse(route.request().postData()!);
        body[1].cover_path = path;
        await route.continue({ postData: JSON.stringify(body) });
      });
      const [answer] = await Promise.all([
        page.waitForResponse((r) => r.request().method() === 'POST'),
        page.getByRole('button', { name: 'Save draft' }).click(),
      ]);
      await page.unroute('**/admin/programs/new');
      expect(await answer.text(), path).toContain('This image did not arrive.');
      await expect(page.getByText('This image did not arrive. Upload it again.')).toBeVisible();
      expect(await program(slug)).toBeNull();
    }

    // One that is uploaded and then removed without saving doesn't stay in the public bucket.
    const mine = async () => {
      const { data } = await db.from('audit_log').select('target').in('actor', userIds).eq('action', 'program_cover_issue').order('id', { ascending: false }).limit(1).throwOnError();
      return data![0].target.replace('program-covers/covers/', '') as string;
    };
    const inBucket = async (name: string) => (await db.storage.from('program-covers').list('covers', { search: name })).data?.length;
    await cover.setInputFiles({ name: 'unsaved.png', mimeType: 'image/png', buffer: PNG });
    await expect(page.getByRole('img', { name: 'The program’s cover' })).toBeVisible();
    const unsaved = await mine();
    expect(await inBucket(unsaved)).toBe(1);
    await page.getByRole('button', { name: 'Remove cover image' }).click();
    await expect.poll(() => inBucket(unsaved)).toBe(0);

    // A good one is stored, public, and gone from the bucket once it is replaced.
    await cover.setInputFiles({ name: 'ok.png', mimeType: 'image/png', buffer: PNG_WITH_LOCATION });
    await expect(page.getByRole('img', { name: 'The program’s cover' })).toBeVisible();
    await page.getByRole('button', { name: 'Save draft' }).click();
    await expect(page.getByText('Draft saved')).toBeVisible();
    const path = (await program(slug)).cover_path;
    expect(path).toMatch(/^covers\/[\w-]{36}\.jpg$/);
    const stored = async () => (await db.storage.from('program-covers').list('covers', { search: path.slice(7) })).data?.length;
    expect(await stored()).toBe(1);
    const published = await fetch(`${SUPABASE_URL}/storage/v1/object/public/program-covers/${path}`);
    expect(published.headers.get('content-type')).toBe('image/jpeg');
    // Redrawn before it left the browser, so nothing the camera wrote into the file is published.
    expect(PNG_WITH_LOCATION.includes('ZZLEAK_GPS')).toBe(true);
    expect(Buffer.from(await published.arrayBuffer()).includes('ZZLEAK_GPS')).toBe(false);
    await page.getByRole('button', { name: 'Remove cover image' }).click();
    await page.getByRole('button', { name: 'Save draft' }).click();
    await expect.poll(async () => (await program(slug)).cover_path).toBeNull();
    await expect.poll(stored).toBe(0);
  });

  test('anonymous action call rejected', async ({ page }) => {
    const slug = `s2-guard-${run}`;
    const { data } = await db.from('programs')
      .insert({ slug, title: 'S2 Guard', description_md: 'Guard', age_group: 'U9' }).select('id').single().throwOnError();
    await page.goto(`/admin/programs/${data.id}/edit`);
    await page.getByLabel('Title').fill('Changed');

    const save = await capture(page, () => page.getByRole('button', { name: 'Save draft' }).click());
    const upload = await capture(page, () =>
      page.getByLabel('Cover image').setInputFiles({ name: 'ok.png', mimeType: 'image/png', buffer: PNG }));
    const archive = await capture(page, async () => {
      await page.getByRole('button', { name: 'Archive program' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Archive program' }).click();
    });
    expect(new Set([save, upload, archive].map((r) => r.headers()['next-action'])).size).toBe(3);

    for (const [name, request] of Object.entries({ save, upload, archive })) {
      const response = await replay(request);
      expect.soft(response.status, `${name}, signed out`).toBe(404);
      expect.soft(await response.text(), name).not.toContain('"ok"');
      expect.soft((await replay(request, { cookie: 'sb-127-auth-token=garbage' })).status, `${name}, forged cookie`).toBe(404);
    }
    expect(await program(slug)).toMatchObject({ title: 'S2 Guard', status: 'draft' });
    expect(await auditOf(data.id)).toEqual([]);

    // The same requests do work for the admin, so the 404s above mean something.
    const cookie = session.cookies.map(({ name, value }) => `${name}=${value}`).join('; ');
    expect((await replay(save, { cookie })).status).toBe(200);
    expect((await program(slug)).title).toBe('Changed');
  });
});
