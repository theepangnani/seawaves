import { expect, test, type APIRequestContext } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { existsSync } from 'node:fs';
import { ALL_OFF, PII_SWITCHES, type PiiSwitch } from '../../lib/pii/redact';
import { publicTargets, SEEDED_PROGRAMS, type Target } from './helpers/routes';

// The release gate for the site's first rule: no personal data is public unless its switch is on (SW-07).
if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
if (!['127.0.0.1', 'localhost'].includes(new URL(url || 'http://unset').hostname)) throw new Error('This spec flips personal-data switches: local Supabase only.');
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY ?? '', { auth: { persistSession: false } });

const FACEBOOK = { 'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)' };
const EMPTY = 'The database lacks the seeded personal values, so finding no leak would prove nothing. Run `npm run db:reset`.';

type Settings = Record<PiiSwitch, boolean>;
type Finds = (text: string) => string[];

async function setSwitches(settings: Settings) {
  await db.from('site_settings').update(settings).eq('id', 1).throwOnError();
}
async function readSwitches() {
  const { data } = await db.from('site_settings').select(PII_SWITCHES.join(',')).eq('id', 1).single().throwOnError();
  return data;
}

/** Every personal value in supabase/seed.sql, read back from the database. */
async function seededValues() {
  const slugs = SEEDED_PROGRAMS.map(({ slug }) => slug);
  const { data: coachRows } = await db.from('program_coaches').select('display_name, programs!inner(slug)').in('programs.slug', slugs)
    .returns<{ display_name: string; programs: { slug: string } }[]>().throwOnError();
  const { data: enrollments } = await db.from('enrollments')
    .select('parent_name, parent_email, parent_phone, child_first, child_last, child_dob, medical_notes, emergency_contact')
    .eq('parent_name', 'ZZLEAK_PARENT_NAME').throwOnError();
  const { data: inquiries } = await db.from('inquiries').select('name, phone, question').eq('name', 'ZZLEAK_INQUIRY_NAME').throwOnError();

  const coaches = Object.fromEntries(slugs.map((slug) => [slug, (coachRows ?? []).filter((row) => row.programs.slug === slug).map((row) => row.display_name)]));
  for (const slug of slugs) expect(coaches[slug], `${EMPTY} (coaches of ${slug})`).not.toEqual([]);
  expect(enrollments, `${EMPTY} (enrollment)`).toHaveLength(1);
  expect(inquiries, `${EMPTY} (inquiry)`).toHaveLength(1);

  const values = [...Object.values(coaches).flat(), ...Object.values(enrollments![0]), ...Object.values(inquiries![0])];
  return { coaches, values: values as string[], dob: enrollments![0].child_dob as string };
}

/** Finds personal values however a page may have written them: any case, phone punctuation or date format. */
function finder(values: string[], dob: string): Finds {
  const [year, month, day] = dob.split('-');
  const [m, d] = [`0?${Number(month)}`, `0?${Number(day)}`];
  const monthName = `${new Date(dob).toLocaleString('en', { month: 'short', timeZone: 'UTC' })}[a-z]*`;
  const gap = '[^0-9a-z]{1,3}';
  const dates = [
    `${year}${gap}${m}${gap}${d}(?!\\d)`, `${year}${month}${day}`, `\\b${m}${gap}${d}${gap}${year}`, `\\b${d}${gap}${m}${gap}${year}`,
    `${monthName}${gap}${d}${gap}${year}`, `\\b${d}${gap}${monthName}${gap}${year}`, `${Date.parse(dob) / 1000}`,
  ];
  const phones = [...new Set(values.flatMap((value) => value.match(/\d{3}-\d{3}-\d{4}/g) ?? []))];
  const patterns: [RegExp, string?][] = [
    [/ZZLEAK\w*/gi],
    [new RegExp(dates.join('|'), 'gi'), dob],
    ...phones.map((phone): [RegExp, string] => [new RegExp(phone.replaceAll('-', '').split('').join('\\D{0,6}'), 'g'), phone]),
  ];
  return (text) => [...new Set(patterns.flatMap(([pattern, name]) => (text.match(pattern) ?? []).map((match) => name ?? match.toUpperCase())))].sort();
}

/** The inline React payload, put back together: a value can be split over two of its chunks. */
const inlinePayload = (html: string) =>
  [...html.matchAll(/self\.__next_f\.push\((\[.*?\])\)<\/script>/gs)].map((match) => JSON.parse(match[1])[1] ?? '').join('');

/** Requests one address in every form a visitor can get it, and returns each part under its own name. */
async function read(request: APIRequestContext, { path, status, isPage, shows = '', showsWhenLive }: Target) {
  const parts: Record<string, string> = {};
  let cacheControl = '';
  for (const [as, headers] of Object.entries(isPage ? { browser: undefined, Facebook: FACEBOOK } : { browser: undefined })) {
    const response = await request.get(path, { headers, maxRedirects: 0 });
    expect(response.status(), `${path} for ${as}`).toBe(status);
    parts[`headers for ${as}`] = JSON.stringify(response.headersArray());
    const body = parts[`HTML for ${as}`] = await response.text();
    cacheControl = response.headers()['cache-control'] ?? '';
    if (!isPage) continue;
    expect(body, `${path} for ${as}`).toContain(shows);
    if (showsWhenLive && cacheControl.includes('no-store')) expect(body, `${path} for ${as}`).toMatch(showsWhenLive);
    parts[`__next_f payload for ${as}`] = inlinePayload(body);
    expect(parts[`__next_f payload for ${as}`], `${path}: no inline payload found, so it was not checked`).not.toBe('');
  }
  if (isPage) {
    // In-app navigation. Next can answer 200 here with the not-found page inside, so only the content counts.
    const response = await request.get(path, { headers: { RSC: '1' } });
    expect(response.headers()['content-type'], `${path} as RSC`).toContain('text/x-component');
    const body = parts['RSC payload'] = await response.text();
    expect(body, `${path} as RSC`).toContain(shows);
  }
  return { parts, cacheControl };
}

// "-exclusive-": never next to another spec, whatever `workers` is. programs.spec.ts and admin-data.spec.ts flip
// switches in the same database, and other specs look at the pages while names are on here.
test.describe('personal data', { lock: '-exclusive-' }, () => {
  test.describe.configure({ timeout: 180_000 });

  let coaches: Record<string, string[]>;
  let find: Finds;
  let targets: Target[];

  // What each switch makes public in Release 1. A new use of a switch must be added here on purpose.
  const NOTHING = (): string[] => [];
  const SHOWN: Record<PiiSwitch, (target: Target) => string[]> = {
    pii_names: ({ detailsOf, status }) => (detailsOf && status === 200 ? [...coaches[detailsOf]].sort() : []),
    pii_age: NOTHING,
    pii_phone: NOTHING,
    pii_email: NOTHING,
    pii_jersey: NOTHING,
    pii_photos: NOTHING,
  };

  /** Requests every public address once, with these switches stored, and compares what it shows with what it may show. */
  async function check(request: APIRequestContext, settings: Settings, shown: (target: Target) => string[]) {
    const wrong: { where: string; found: string[]; allowed: string[] }[] = [];
    for (const target of targets) {
      const { parts, cacheControl } = await read(request, target);
      const expected = shown(target);
      for (const [part, text] of Object.entries(parts)) {
        const allowed = part.startsWith('headers') ? [] : expected;
        const found = find(text);
        if (found.join() !== allowed.join()) wrong.push({ where: `${target.path}, ${part}`, found, allowed });
      }
      // Nothing between the server and the visitor may keep a page that can show personal data.
      if (expected.length) expect(cacheControl, target.path).toContain('no-store');
    }
    expect(wrong, 'personal data on public pages').toEqual([]);
    expect(await readSwitches(), 'another process changed the switches during this check, so it proves nothing').toEqual(settings);
  }

  test.beforeAll(async () => {
    await setSwitches(ALL_OFF);
    const seeded = await seededValues();
    coaches = seeded.coaches;
    find = finder(seeded.values, seeded.dob);
    for (const value of seeded.values) expect(find(String(value)), `the gate can't recognise ${value}`).not.toEqual([]);
    targets = publicTargets();
  });
  // Also after a failure or a timeout.
  test.afterEach(() => setSwitches(ALL_OFF));
  test.afterAll(() => setSwitches(ALL_OFF));

  test('all switches off: no seeded value on any public route', async ({ request }) => {
    await check(request, ALL_OFF, NOTHING);
  });

  for (const name of PII_SWITCHES) {
    test(`${name}: on shows only what it is for, off removes it on the very next request`, async ({ request }) => {
      const on = { ...ALL_OFF, [name]: true };
      await setSwitches(on);
      await check(request, on, SHOWN[name]);
      await setSwitches(ALL_OFF);
      await check(request, ALL_OFF, NOTHING);
    });
  }

  test('the gate recognises other ways to write a phone number or a birth date', () => {
    const [phone] = find('(416) 555-0199');
    expect(phone).toBe('416-555-0199');
    for (const text of ['+14165550199', '416.555.0199', '416&nbsp;555&nbsp;0199']) expect(find(text), text).toEqual([phone]);
    for (const text of ['Feb 13, 2019', 'February 13, 2019', 'Feb. 13, 2019', '13 February 2019', '2/13/2019', '13/02/2019', '2019-02-13T00:00:00Z', '20190213']) {
      expect(find(text), text).toEqual(['2019-02-13']);
    }
    expect(find('May 3 to August 27, 2027. Enroll by December 31, 2099 at 6:59 pm')).toEqual([]);
  });
});
