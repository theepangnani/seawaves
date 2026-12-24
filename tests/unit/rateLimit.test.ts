import { createHash } from 'node:crypto';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { rateLimit } from '@/lib/forms/rateLimit';

const rpc = vi.hoisted(() => vi.fn());
const requestHeaders = vi.hoisted(() => ({ current: new Headers() }));
vi.mock('@/lib/db/service', () => ({ createServiceClient: () => ({ rpc }) }));
vi.mock('next/headers', () => ({ headers: async () => requestHeaders.current }));

type Args = { p_ip_hash: string; p_bucket: string; p_limit: number; p_window_sec: number };

/** Stands in for check_rate_limit(): fixed windows aligned to the epoch, true = allowed. */
function fakeDatabase() {
  const counts = new Map<string, number>();
  rpc.mockImplementation(async (_name: string, a: Args) => {
    const window = Math.floor(Date.now() / 1000 / a.p_window_sec);
    const key = [a.p_ip_hash, a.p_bucket, window].join('|');
    counts.set(key, (counts.get(key) ?? 0) + 1);
    return { data: counts.get(key)! <= a.p_limit, error: null };
  });
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-28T10:09:00Z') });
  vi.stubEnv('IP_HASH_SALT', 'test-salt');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  requestHeaders.current = new Headers({ 'x-forwarded-for': '10.0.0.1, 203.0.113.7' });
  rpc.mockReset();
  fakeDatabase();
});
afterEach(() => vi.useRealTimers());

const enroll = () => rateLimit('enroll', 5, 600);

test('allows up to the limit, then refuses until the window rolls over', async () => {
  for (let i = 0; i < 5; i++) expect(await enroll()).toEqual({ allowed: true });
  expect(await enroll()).toEqual({ allowed: false, reason: 'limited', retryAfterSec: 60 });
  vi.advanceTimersByTime(59_000);
  expect(await enroll()).toMatchObject({ allowed: false, retryAfterSec: 1 });
  vi.advanceTimersByTime(1_000);
  expect(await enroll()).toEqual({ allowed: true });
});

test('sends the salted hash, never the address', async () => {
  await enroll();
  expect(rpc).toHaveBeenCalledWith('check_rate_limit', {
    p_ip_hash: createHash('sha256').update('203.0.113.7test-salt').digest('hex'),
    p_bucket: 'enroll',
    p_limit: 5,
    p_window_sec: 600,
  });
  expect(JSON.stringify(rpc.mock.calls)).not.toContain('203.0.113.7');
});

test("counts by the address the host's proxy adds, whatever the visitor sends in front of it", async () => {
  const requests: Record<string, string>[] = [
    { 'x-forwarded-for': '203.0.113.7' },
    { 'x-forwarded-for': '198.51.100.1, 203.0.113.7' },
    { 'x-real-ip': '203.0.113.7', 'x-forwarded-for': '198.51.100.2' },
  ];
  for (const headers of requests) {
    requestHeaders.current = new Headers(headers);
    await enroll();
  }
  expect(new Set(rpc.mock.calls.map(([, args]) => (args as Args).p_ip_hash)).size).toBe(1);
});

test.each([
  ['a database error', () => rpc.mockResolvedValue({ data: null, error: { code: '22023' } })],
  ['a rejected call', () => rpc.mockRejectedValue(new Error('down'))],
  ['an answer that is not a boolean', () => rpc.mockResolvedValue({ data: null, error: null })],
  ['a missing salt', () => vi.stubEnv('IP_HASH_SALT', '')],
])('refuses on %s', async (_name, arrange) => {
  arrange();
  expect(await enroll()).toMatchObject({ allowed: false, reason: 'unavailable' });
});
