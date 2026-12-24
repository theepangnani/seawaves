import { beforeEach, expect, test, vi } from 'vitest';
import { ALL_OFF, redact } from '@/lib/pii/redact';
import { getOpenPrograms, getProgramBySlug } from '@/lib/public/programs';

type Result = { data?: unknown; count?: number | null; error: { code: string; message?: string } | null };

const { settings, results, queries } = vi.hoisted(() => ({
  settings: vi.fn(),
  results: {} as Record<string, Result>,
  queries: [] as { table: string; calls: [string, ...unknown[]][] }[],
}));

vi.mock('@/lib/pii/redact', { spy: true });
vi.mock('@/lib/pii/settings', () => ({ getPiiSettings: settings }));
vi.mock('@/lib/db/service', () => ({
  createServiceClient: () => ({
    storage: { from: (bucket: string) => ({ getPublicUrl: (path: string) => ({ data: { publicUrl: `http://db.test/${bucket}/${path}` } }) }) },
    from: (table: string) => {
      const query = { table, calls: [] as [string, ...unknown[]][] };
      queries.push(query);
      // Every builder method records itself; awaiting the builder gives the table's result.
      const builder: object = new Proxy({}, {
        get: (_target, method: string) =>
          method === 'then'
            ? (resolve: (value: Result) => void) => resolve(results[table])
            : (...args: unknown[]) => { query.calls.push([method, ...args]); return builder; },
      });
      return builder;
    },
  }),
}));

const ROW = {
  id: 'ZZLEAK_ID', slug: 'u9', title: 'U9 Test', description_md: 'Play **well**.', age_group: 'U9',
  birth_year_min: 2018, birth_year_max: 2020, season: 'Summer 2027', start_date: '2027-05-03', end_date: '2027-08-27',
  schedule_text: 'Mondays', location: 'Example Park', capacity: 2, enroll_deadline: null, price_text: 'Free',
  cover_path: null, status: 'open', internal_note: 'ZZLEAK_NOTE',
};
const program = (over: object = {}) => { results.programs = { data: { ...ROW, ...over }, error: null }; };
const taken = (count: number) => { results.enrollments = { count, error: null }; };
const tables = () => queries.map((query) => query.table);

beforeEach(() => {
  queries.length = 0;
  settings.mockReset().mockResolvedValue({ ...ALL_OFF });
  program();
  taken(1);
  results.program_coaches = { data: [{ display_name: 'ZZLEAK_COACH' }], error: null };
});

test('with pii_names off, program_coaches is never queried and there is no coaches key', async () => {
  settings.mockResolvedValue({ pii_names: false, pii_age: true, pii_phone: true, pii_email: true, pii_jersey: true, pii_photos: true });
  const result = await getProgramBySlug('u9');
  expect(tables()).not.toContain('program_coaches');
  expect(result).not.toHaveProperty('coaches');
  expect(JSON.stringify(result)).not.toContain('ZZLEAK');
});

test('with pii_names on, coaches are included and only their names are read', async () => {
  settings.mockResolvedValue({ ...ALL_OFF, pii_names: true });
  expect((await getProgramBySlug('u9'))?.coaches).toEqual(['ZZLEAK_COACH']);
  expect(queries.find((query) => query.table === 'program_coaches')?.calls).toContainEqual(['select', 'display_name']);
});

// The first lock hides a mistake in the second, so check what the second one is given.
test('redact() gets the real switches on the program page, and all off in the list', async () => {
  const real = { ...ALL_OFF, pii_age: true };
  settings.mockResolvedValue(real);
  await getProgramBySlug('u9');
  expect(vi.mocked(redact).mock.lastCall?.[2]).toEqual(real);
  settings.mockResolvedValue({ ...ALL_OFF, pii_names: true });
  results.programs = { data: [ROW], error: null };
  await getOpenPrograms();
  expect(vi.mocked(redact).mock.lastCall?.[2]).toEqual(ALL_OFF);
});

test('the object holds exactly the public fields, never the id, the capacity or the count', async () => {
  expect(await getProgramBySlug('u9')).toStrictEqual({
    slug: 'u9', title: 'U9 Test', descriptionHtml: '<p>Play <strong>well</strong>.</p>', descriptionText: 'Play well.',
    ageGroup: 'U9', birthYears: 'Born 2018 to 2020', season: 'Summer 2027', dates: 'May 3 to August 27, 2027',
    schedule: 'Mondays', location: 'Example Park', priceText: 'Free', status: 'open', isFull: false, enrollState: 'open',
  });
});

test('the list never reads coaches, even with the switch on', async () => {
  settings.mockResolvedValue({ ...ALL_OFF, pii_names: true });
  results.programs = { data: [ROW], error: null };
  const [first] = await getOpenPrograms();
  expect(first).toMatchObject({ slug: 'u9', enrollState: 'open' });
  expect(first).not.toHaveProperty('coaches');
  expect(tables()).not.toContain('program_coaches');
  expect(queries[0].calls).toContainEqual(['eq', 'status', 'open']);
});

test('only open and closed programs are asked for, by named columns', async () => {
  await getProgramBySlug('u9');
  const { calls } = queries[0];
  expect(calls).toContainEqual(['in', 'status', ['open', 'closed']]);
  expect(calls.find(([method]) => method === 'select')?.[1]).not.toContain('*');
});

test('an unknown slug is null, and a malformed one is null without a query', async () => {
  results.programs = { data: null, error: null };
  expect(await getProgramBySlug('nope')).toBeNull();
  queries.length = 0;
  for (const slug of ['U9', 'a b', '%00', "x'--", '']) expect(await getProgramBySlug(slug)).toBeNull();
  expect(queries).toHaveLength(0);
});

test('enrollState and isFull', async () => {
  const past = '2020-01-01T00:00:00+00:00';
  const cases = [
    [{}, 1, 'open', false],
    [{}, 2, 'full', true],
    [{}, 3, 'full', true],
    [{ capacity: null }, 500, 'open', false],
    [{ enroll_deadline: past }, 2, 'deadline', true],
    [{ enroll_deadline: past, status: 'closed' }, 0, 'closed', false],
    [{ status: 'closed' }, 2, 'closed', true],
  ] as const;
  for (const [over, count, enrollState, isFull] of cases) {
    program(over);
    taken(count);
    expect(await getProgramBySlug('u9'), JSON.stringify(over)).toMatchObject({ enrollState, isFull });
  }
});

test('a deadline at the end of the day in Toronto holds until that moment, and is shown in Toronto time', async () => {
  vi.useFakeTimers();
  try {
    program({ enroll_deadline: '2027-05-02T03:59:59+00:00' }); // May 1, 11:59:59 pm in Toronto
    vi.setSystemTime('2027-05-02T03:59:00Z');
    const before = await getProgramBySlug('u9');
    expect(before?.enrollState).toBe('open');
    expect(before?.enrollBy).toMatch(/^May 1, 2027.* 11:59\spm$/);
    vi.setSystemTime('2027-05-02T04:00:00Z');
    expect((await getProgramBySlug('u9'))?.enrollState).toBe('deadline');
  } finally {
    vi.useRealTimers();
  }
});

test.each(['programs', 'enrollments', 'program_coaches'])('a failed read of %s throws the code only', async (table) => {
  settings.mockResolvedValue({ ...ALL_OFF, pii_names: true });
  results[table] = { data: null, count: null, error: { code: '42501', message: 'ZZLEAK_DETAIL' } };
  const error = await getProgramBySlug('u9').catch((e: unknown) => e);
  expect(String(error)).toContain('42501');
  expect(String(error)).not.toContain('ZZLEAK');
});

test('a missing count is an error, not an empty program', async () => {
  results.enrollments = { count: null, error: null };
  await expect(getProgramBySlug('u9')).rejects.toThrow('places taken');
});

test('dates, birth years and cover', async () => {
  const cases = [
    [{ start_date: '2026-10-05', end_date: '2027-04-03' }, { dates: 'October 5, 2026 to April 3, 2027' }],
    [{ end_date: null }, { dates: 'From May 3, 2027' }],
    [{ start_date: null }, { dates: 'Until August 27, 2027' }],
    [{ end_date: '2027-05-03' }, { dates: 'May 3, 2027' }],
    [{ birth_year_max: null }, { birthYears: 'Born in 2018 or later' }],
    [{ birth_year_min: null }, { birthYears: 'Born in 2020 or earlier' }],
    [{ cover_path: 'a/b.jpg' }, { coverUrl: 'http://db.test/program-covers/a/b.jpg' }],
  ] as const;
  for (const [over, expected] of cases) {
    program(over);
    expect(await getProgramBySlug('u9')).toMatchObject(expected);
  }
});
