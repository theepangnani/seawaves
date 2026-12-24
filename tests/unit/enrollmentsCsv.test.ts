import { beforeEach, expect, test, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from '@/app/api/admin/enrollments.csv/route';

const { requireAdmin, audit, findProgram, exportBatches } = vi.hoisted(() => ({
  requireAdmin: vi.fn(), audit: vi.fn(), findProgram: vi.fn(), exportBatches: vi.fn(),
}));
vi.mock('@/lib/auth/requireAdmin', () => ({ requireAdmin }));
vi.mock('@/lib/audit', () => ({ audit }));
vi.mock('@/lib/admin/enrollments', () => ({ findProgram, exportBatches }));

const PROGRAM = '00000000-0000-4000-8000-000000000009';
const get = (program = PROGRAM) => GET(new NextRequest(`http://localhost/api/admin/enrollments.csv?program=${program}`));
const row = {
  status: 'enrolled', age_flag: false, child_first: '=1+1', child_last: 'ZZLEAK_LAST', child_dob: '2019-02-13',
  parent_name: 'ZZLEAK_PARENT', parent_email: 'a@example.test', parent_phone: '+1 416-555-0199', emergency_contact: 'x',
  medical_notes: 'ZZLEAK_NOTES', photo_consent: false, created_at: '2026-12-01T15:00:00Z',
};

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  requireAdmin.mockReset().mockResolvedValue({ userId: 'u1' });
  audit.mockReset().mockResolvedValue({ ok: true });
  findProgram.mockReset().mockResolvedValue({ id: PROGRAM, slug: 'u9-open' });
  exportBatches.mockReset().mockImplementation(async () => (async function* () { yield [row]; yield [row]; })());
});

test('exports every batch with formulas escaped, and medical notes as yes or no only', async () => {
  const response = await get();
  expect(response.headers.get('cache-control')).toContain('no-store');
  expect(response.headers.get('content-disposition')).toMatch(/^attachment; filename="enrollments-u9-open-\d{4}-\d\d-\d\d\.csv"$/);
  const text = await response.text();
  expect(text.trim().split('\r\n')).toHaveLength(3);
  expect(text).toContain(`"'=1+1"`);
  expect(text).toContain(`"'+1 416-555-0199"`);
  expect(text).not.toContain('ZZLEAK_NOTES');
  expect(audit).toHaveBeenCalledWith({ actor: 'u1', action: 'export', target: `programs/${PROGRAM}`, after: { file: 'enrollments_csv' } });
});

test('no audit entry, no export: the enrollments are not even read', async () => {
  audit.mockResolvedValue({ ok: false });
  const response = await get();
  expect(response.status).toBe(503);
  expect(response.headers.get('cache-control')).toContain('no-store');
  expect(exportBatches).not.toHaveBeenCalled();
});

test('a visitor who is not an admin gets nothing, before anything is read', async () => {
  requireAdmin.mockRejectedValue(new Error('404'));
  await expect(get()).rejects.toThrow('404');
  expect(findProgram).not.toHaveBeenCalled();
});

test('a missing, malformed or unknown program exports nothing', async () => {
  expect((await get('')).status).toBe(400);
  expect((await get('x,status.eq.enrolled')).status).toBe(400);
  findProgram.mockResolvedValue(null);
  expect((await get()).status).toBe(404);
  expect(audit).not.toHaveBeenCalled();
});
