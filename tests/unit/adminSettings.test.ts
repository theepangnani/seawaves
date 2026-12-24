import { beforeEach, expect, test, vi } from 'vitest';
import { changeSwitch, isPiiSwitch } from '@/lib/admin/settings';

const { audit, calls, state } = vi.hoisted(() => ({
  audit: vi.fn(),
  calls: [] as string[],
  state: { row: { pii_names: false } as Record<string, boolean>, updateFails: false },
}));
vi.mock('@/lib/audit', () => ({ audit }));
// Just enough of the query builder: select().eq(), and update().eq('id').eq(name, old).select().
vi.mock('@/lib/db/session', () => ({
  createSessionClient: async () => ({
    from: () => ({
      select: () => ({ eq: async () => ({ data: [{ ...state.row }], error: null }) }),
      update: (change: Record<string, boolean>) => ({
        eq: () => ({
          eq: (name: string, old: boolean) => ({
            select: async () => {
              calls.push('update');
              if (state.updateFails) return { data: null, error: { code: '42501' } };
              if (state.row[name] !== old) return { data: [], error: null };
              Object.assign(state.row, change);
              return { data: [{ id: 1 }], error: null };
            },
          }),
        }),
      }),
    }),
  }),
}));

beforeEach(() => {
  calls.length = 0;
  state.row = { pii_names: false };
  state.updateFails = false;
  audit.mockReset().mockImplementation(async ({ action }) => { calls.push(action); return { ok: true }; });
});

test('ON is recorded with old and new values before it takes effect', async () => {
  expect(await changeSwitch('u1', 'pii_names', true)).toBe('done');
  expect(calls).toEqual(['pii_switch', 'update']);
  expect(audit).toHaveBeenCalledWith({
    actor: 'u1', action: 'pii_switch', target: 'site_settings', before: { pii_names: false }, after: { pii_names: true },
  });
  expect(state.row.pii_names).toBe(true);
});

test('ON without an audit entry never touches the switch', async () => {
  audit.mockResolvedValue({ ok: false });
  expect(await changeSwitch('u1', 'pii_names', true)).toBe('not_logged');
  expect(calls).toEqual([]);
  expect(state.row.pii_names).toBe(false);
});

test('OFF takes effect even when it cannot be recorded', async () => {
  state.row.pii_names = true;
  audit.mockResolvedValue({ ok: false });
  expect(await changeSwitch('u1', 'pii_names', false)).toBe('not_logged');
  expect(state.row.pii_names).toBe(false);
});

test('a failed ON is reported and recorded as failed', async () => {
  state.updateFails = true;
  expect(await changeSwitch('u1', 'pii_names', true)).toBe('failed');
  expect(calls).toEqual(['pii_switch', 'update', 'pii_switch_failed']);
});

test('no change, no entry', async () => {
  expect(await changeSwitch('u1', 'pii_names', false)).toBe('unchanged');
  state.row.pii_names = true;
  expect(await changeSwitch('u1', 'pii_names', true)).toBe('unchanged');
  expect(audit).not.toHaveBeenCalled();
});

test('only the six switches are accepted', () => {
  expect(isPiiSwitch('pii_photos')).toBe(true);
  for (const name of ['privacy_notice_version', 'id', '__proto__', 'toString', '', null, ['pii_names']]) expect(isPiiSwitch(name)).toBe(false);
});
