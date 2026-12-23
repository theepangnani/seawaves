import { beforeEach, expect, test, vi } from 'vitest';
import { requireAdmin } from '@/lib/auth/requireAdmin';

const { getUser, rpc, createSessionClient } = vi.hoisted(() => ({
  getUser: vi.fn(), rpc: vi.fn(), createSessionClient: vi.fn(),
}));
vi.mock('@/lib/db/session', () => ({ createSessionClient }));
vi.mock('next/headers', () => ({ cookies: async () => ({}) }));
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('404'); } }));

beforeEach(() => {
  createSessionClient.mockReset().mockResolvedValue({ auth: { getUser }, rpc });
  getUser.mockReset().mockResolvedValue({ data: { user: { id: 'u1' } }, error: null });
  rpc.mockReset().mockResolvedValue({ data: true, error: null });
});

test('returns the verified admin', async () => {
  expect(await requireAdmin()).toEqual({ userId: 'u1' });
  expect(rpc).toHaveBeenCalledWith('is_admin');
});

test.each([
  ['signed out', () => getUser.mockResolvedValue({ data: { user: null }, error: null })],
  ['session error', () => getUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: { message: 'expired' } })],
  ['signed in but not an admin', () => rpc.mockResolvedValue({ data: false, error: null })],
  ['is_admin permission error', () => rpc.mockResolvedValue({ data: null, error: { code: '42501' } })],
  ['is_admin error alongside true', () => rpc.mockResolvedValue({ data: true, error: { code: 'x' } })],
  ['truthy but not true', () => rpc.mockResolvedValue({ data: 'true', error: null })],
  ['auth unreachable', () => getUser.mockRejectedValue(new Error('down'))],
  ['client cannot be built', () => createSessionClient.mockRejectedValue(new Error('missing env'))],
])('404 when %s', async (_name, arrange) => {
  arrange();
  await expect(requireAdmin()).rejects.toThrow('404');
});
