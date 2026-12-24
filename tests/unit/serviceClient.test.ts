import { beforeEach, expect, test, vi } from 'vitest';
import { createServiceClient } from '@/lib/db/service';

const request = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://db.test');
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-key');
  request.mockReset().mockImplementation(async () => new Response('{}', { status: 503 }));
  vi.stubGlobal('fetch', request);
});

test('a read has a time limit, is not cached and is not repeated', async () => {
  const timeout = vi.spyOn(AbortSignal, 'timeout');
  await createServiceClient().from('programs').select('id');
  expect(request).toHaveBeenCalledOnce();
  expect(request.mock.lastCall?.[1]).toMatchObject({ cache: 'no-store', signal: expect.any(AbortSignal) });
  expect(timeout).toHaveBeenCalledExactlyOnceWith(5_000);
});

test('a write has no time limit, so a saved enrollment is never reported as failed', async () => {
  const timeout = vi.spyOn(AbortSignal, 'timeout');
  await createServiceClient().rpc('enroll', { p: {} });
  expect(request).toHaveBeenCalledOnce();
  expect(timeout).not.toHaveBeenCalled();
});
