import { describe, expect, test } from 'vitest';
import { COVER_MAX_BYTES, coverProblem } from '@/lib/forms/coverRules';
import { EMPTY_PROGRAM, endOfTorontoDay, fieldErrors, programSchema, slugify, torontoDate } from '@/lib/forms/programSchema';

const VALID = { ...EMPTY_PROGRAM, title: 'U9 Summer', slug: 'u9-summer', description_md: 'Fun.', age_group: 'U9' as const };
const errorsFor = (patch: object) => {
  const result = programSchema.safeParse({ ...VALID, ...patch });
  return result.success ? {} : fieldErrors(result.error);
};

test('accepts the minimum and turns empty fields into null', () => {
  expect(programSchema.parse(VALID)).toMatchObject({ title: 'U9 Summer', season: null, capacity: null, start_date: null, enroll_deadline: null, coaches: [] });
});

test('unknown keys, such as a status, never get through', () => {
  expect(programSchema.parse({ ...VALID, status: 'open', id: 'x' })).not.toHaveProperty('status');
});

describe('slug', () => {
  test.each(['u9', 'u9-summer-2027'])('accepts %s', (slug) => expect(errorsFor({ slug })).toEqual({}));
  test.each(['', 'U9', 'u9 summer', '-u9', 'u9-', 'u9--x', 'été', '../admin', 'a/b', 'x'.repeat(81)])('rejects "%s"', (slug) =>
    expect(errorsFor({ slug })).toHaveProperty('slug'));
  test.each([
    ['U9 Été: Learn & Play!', 'u9-ete-learn-play'],
    ['  Kids’ Camp  ', 'kids-camp'],
    ['!!!', ''],
    [`${'a'.repeat(79)} b`, 'a'.repeat(79)],
  ])('slugify(%s)', (title, slug) => expect(slugify(title)).toBe(slug));
});

describe('capacity', () => {
  test.each([['1', 1], [' 20 ', 20], ['1000', 1000], ['', null]])('"%s" becomes %s', (capacity, expected) =>
    expect(programSchema.parse({ ...VALID, capacity }).capacity).toBe(expected));
  test.each(['0', '-1', '1.5', '1001', 'ten', '1e2'])('rejects "%s"', (capacity) =>
    expect(errorsFor({ capacity })).toHaveProperty('capacity'));
});

describe('dates', () => {
  test('the same day is fine for all three', () => {
    expect(errorsFor({ start_date: '2027-05-03', end_date: '2027-05-03', enroll_deadline: '2027-05-03' })).toEqual({});
  });
  test.each([
    ['end before start', { start_date: '2027-05-03', end_date: '2027-05-02' }, 'end_date'],
    ['deadline after the end', { end_date: '2027-05-03', enroll_deadline: '2027-05-04' }, 'enroll_deadline'],
    ['a day that does not exist', { start_date: '2027-02-30' }, 'start_date'],
    ['another format', { start_date: '03/05/2027' }, 'start_date'],
    ['birth years the wrong way round', { birth_year_min: '2020', birth_year_max: '2018' }, 'birth_year_max'],
  ])('rejects %s', (_name, patch, field) => expect(Object.keys(errorsFor(patch))).toEqual([field]));

  test.each([
    ['2027-07-01', '2027-07-02T03:59:59.000Z'],
    ['2027-01-15', '2027-01-16T04:59:59.000Z'],
    ['2027-03-14', '2027-03-15T03:59:59.000Z'], // clocks go forward
    ['2027-11-07', '2027-11-08T04:59:59.000Z'], // clocks go back
  ])('the deadline %s lasts until the end of that day in Toronto', (date, instant) => {
    expect(endOfTorontoDay(date)).toBe(instant);
    expect(torontoDate(instant)).toBe(date);
  });
});

test('coaches: blank rows are dropped, long names point at their row', () => {
  expect(programSchema.parse({ ...VALID, coaches: ['', ' ZZLEAK_A '] }).coaches).toEqual(['ZZLEAK_A']);
  expect(errorsFor({ coaches: ['ok', 'x'.repeat(81)] })).toHaveProperty(['coaches.1']);
});

test.each([
  ['image/png', 1, true], ['image/jpeg', COVER_MAX_BYTES, true], ['image/webp', 10, true],
  ['image/png', COVER_MAX_BYTES + 1, false], ['image/png', 0, false], ['image/png', NaN, false],
  ['image/svg+xml', 10, false], ['image/gif', 10, false], ['text/plain', 10, false], ['', 10, false], ['toString', 10, false],
])('cover %s of %s bytes: %s', (type, size, ok) => {
  expect(coverProblem({ type, size }) === null).toBe(ok);
});
