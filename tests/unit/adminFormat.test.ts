import { expect, test } from 'vitest';
import { averageResponse } from '@/lib/admin/dashboard';
import { formatCalendarDate, formatDuration, monthStart } from '@/lib/admin/format';
import { filledAfter } from '@/lib/admin/shared';
import { describeAudit } from '@/app/admin/(guarded)/audit/describe';

test.each([
  ['2026-12-23T15:00:00Z', '2026-12-01T05:00:00.000Z'],
  ['2026-07-15T15:00:00Z', '2026-07-01T04:00:00.000Z'],
  // Clocks change on Nov 1 2026, after midnight.
  ['2026-11-20T15:00:00Z', '2026-11-01T04:00:00.000Z'],
  // Still December 31 in Markham.
  ['2027-01-01T03:00:00Z', '2026-12-01T05:00:00.000Z'],
])('the month of %s starts at %s', (now, start) => {
  expect(monthStart(new Date(now)).toISOString()).toBe(start);
});

test('a birth date does not shift by a day', () => {
  expect(formatCalendarDate('2019-02-13')).toContain('13');
});

test('durations use one readable unit', () => {
  const minute = 60_000;
  expect([0, 40 * minute, 60 * minute, 5 * 60 * minute, 72 * 60 * minute].map(formatDuration))
    .toEqual(['1 minute', '40 minutes', '1 hour', '5 hours', '3 days']);
});

test('average response time', () => {
  expect(averageResponse([])).toBeNull();
  expect(averageResponse([
    { created_at: '2026-12-01T10:00:00Z', contacted_at: '2026-12-01T11:00:00Z' },
    { created_at: '2026-12-01T10:00:00+00:00', contacted_at: '2026-12-01T13:00:00+00:00' },
  ])).toBe(2 * 3_600_000);
});

test('places filled after a status change', () => {
  expect(filledAfter(2, 'waitlist', 'enrolled')).toBe(3);
  expect(filledAfter(2, 'flagged', 'enrolled')).toBe(2);
  expect(filledAfter(2, 'enrolled', 'cancelled')).toBe(1);
});

test('audit entries read in plain words, also for actions this stream does not write', () => {
  expect(describeAudit({ action: 'pii_switch', before: { pii_names: false }, after: { pii_names: true } }))
    .toEqual({ title: 'Turned on: Names', changes: ['Off to On'] });
  expect(describeAudit({ action: 'enrollment_status', before: { status: 'waitlist' }, after: { status: 'enrolled' } }).changes)
    .toEqual(['Status: Waitlist to Enrolled']);
  expect(describeAudit({ action: 'program_status', before: null, after: { status: 'open' } }))
    .toEqual({ title: 'Program status', changes: ['Status: open'] });
});
