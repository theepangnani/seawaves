import { beforeEach, expect, test, vi } from 'vitest';
import { ALL_OFF } from '@/lib/pii/redact';
import { getPiiSettings } from '@/lib/pii/settings';

const single = vi.hoisted(() => vi.fn());
vi.mock('next/server', () => ({ connection: async () => {} }));
vi.mock('@/lib/db/service', () => ({
  createServiceClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ single }) }) }) }),
}));

beforeEach(() => {
  single.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

test('reads the row again on every call', async () => {
  single.mockResolvedValueOnce({ data: { ...ALL_OFF, pii_names: true }, error: null });
  single.mockResolvedValueOnce({ data: { ...ALL_OFF }, error: null });
  expect(await getPiiSettings()).toEqual({ ...ALL_OFF, pii_names: true });
  expect(await getPiiSettings()).toEqual(ALL_OFF);
});

test.each([
  ['a query error', () => single.mockResolvedValue({ data: null, error: { code: 'PGRST116' } })],
  ['a rejected query', () => single.mockRejectedValue(new Error('down'))],
  ['missing or non-boolean values', () => single.mockResolvedValue({ data: { pii_names: 'true', pii_age: 1 }, error: null })],
])('every switch is OFF on %s', async (_name, arrange) => {
  arrange();
  expect(await getPiiSettings()).toStrictEqual(ALL_OFF);
});
