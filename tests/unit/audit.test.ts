import { beforeEach, expect, test, vi } from 'vitest';
import { audit } from '@/lib/audit';

const { from, insert } = vi.hoisted(() => ({ from: vi.fn(), insert: vi.fn() }));
vi.mock('@/lib/db/service', () => ({ createServiceClient: () => ({ from }) }));

beforeEach(() => {
  insert.mockReset().mockResolvedValue({ error: null });
  from.mockReset().mockReturnValue({ insert });
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

const entry = { actor: 'u1', action: 'pii_switch', target: 'site_settings', before: { pii_names: false }, after: { pii_names: true } };

test('writes the entry to audit_log', async () => {
  expect(await audit(entry)).toEqual({ ok: true });
  expect(from).toHaveBeenCalledWith('audit_log');
  expect(insert).toHaveBeenCalledWith(entry);
});

test('a failed write is reported, not thrown', async () => {
  insert.mockResolvedValue({ error: { code: '42501' } });
  expect(await audit(entry)).toEqual({ ok: false });
  insert.mockRejectedValue(new Error('down'));
  expect(await audit(entry)).toEqual({ ok: false });
});
