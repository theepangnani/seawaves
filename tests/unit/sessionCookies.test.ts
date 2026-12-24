import { afterEach, expect, test, vi } from 'vitest';
import { sessionCookies } from '@/lib/db/cookies';

afterEach(() => { vi.unstubAllEnvs(); });

test.each([
  ['https://example.test', true],
  ['http://localhost:3000', false],
  [undefined, false],
])('with SITE_URL %s, secure is %s, and scripts never see the cookie', (url, secure) => {
  vi.stubEnv('SITE_URL', url);
  expect(sessionCookies()).toEqual({ httpOnly: true, secure });
});
