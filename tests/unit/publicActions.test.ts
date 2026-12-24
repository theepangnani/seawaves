import { beforeEach, expect, test, vi } from 'vitest';
import { enrollAction } from '@/lib/actions/enroll';
import { inquireAction } from '@/lib/actions/inquire';
import { HONEYPOT } from '@/lib/forms/formState';

const { calls, results, rateLimit, fetchMock } = vi.hoisted(() => ({
  /** Everything the actions did, in order. */
  calls: [] as { what: string; with?: unknown }[],
  results: {} as Record<string, { data: unknown; error: { code: string; message?: string; details?: string } | null }>,
  rateLimit: vi.fn(),
  fetchMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  redirect: (url: string) => { throw new Error(`REDIRECT ${url}`); },
}));
vi.mock('@/lib/forms/rateLimit', () => ({ rateLimit }));
vi.mock('@/lib/db/service', () => ({
  createServiceClient: () => {
    const query = (what: string, payload?: unknown) => {
      calls.push({ what, with: payload });
      const chain: Record<string, unknown> = {};
      for (const step of ['select', 'eq', 'single', 'maybeSingle']) chain[step] = () => chain;
      chain.then = (resolve: (value: unknown) => unknown) => Promise.resolve(results[what] ?? { data: null, error: null }).then(resolve);
      return chain;
    };
    return {
      rpc: (name: string, args: unknown) => query(name, args),
      from: (table: string) => ({
        select: () => query(`select ${table}`),
        insert: (row: unknown) => query(`insert ${table}`, row),
        update: (row: unknown) => query(`update ${table}`, row),
      }),
    };
  },
}));

const MEDICAL = 'ZZLEAK_MEDICAL';
const enrollment = {
  slug: 's4-unit', parentName: 'ZZLEAK_PARENT', parentEmail: 'zzleak@example.test', parentPhone: '416-555-0150',
  childFirst: 'ZZLEAK_FIRST', childLast: 'ZZLEAK_LAST', childDob: '2019-05-04', emergencyContact: 'ZZLEAK_AUNT 416-555-0151',
  medicalNotes: MEDICAL, photoConsent: 'yes', privacy: 'on',
};
const inquiry = { name: 'ZZLEAK_ASKER', phone: '416-555-0152', ageGroup: 'Not sure', question: 'ZZLEAK_QUESTION' };

const form = (fields: Record<string, string>) => {
  const formData = new FormData();
  for (const [name, value] of Object.entries(fields)) formData.set(name, value);
  return formData;
};
const enroll = (change: Record<string, string> = {}) => enrollAction({}, form({ ...enrollment, ...change }));
const inquire = (change: Record<string, string> = {}) => inquireAction({}, form({ ...inquiry, ...change }));
const did = () => calls.map(({ what }) => what);
const payload = (what: string) => calls.find((call) => call.what === what)?.with;
const emails = () => fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body) as { to: string; subject: string; html: string; text: string });
let logged: () => string;

beforeEach(() => {
  calls.length = 0;
  for (const key of Object.keys(results)) delete results[key];
  results['select programs'] = { data: { id: 'program-1', title: 'U9 Learn to Play', season: null, schedule_text: null, location: null, price_text: null }, error: null };
  results.enroll = { data: { id: 'enrollment-1', status: 'enrolled', age_flag: false }, error: null };
  results['insert inquiries'] = { data: { id: 'inquiry-1' }, error: null };
  rateLimit.mockReset().mockImplementation(async (bucket: string) => { calls.push({ what: `limit ${bucket}` }); return { allowed: true }; });
  fetchMock.mockReset().mockImplementation(async () => { calls.push({ what: 'email' }); return Response.json({ id: 'mail' }); });
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('RESEND_API_KEY', 're_test');
  vi.stubEnv('EMAIL_FROM', 'no-reply@example.test');
  vi.stubEnv('COMMITTEE_EMAIL', 'committee@example.test');
  vi.stubEnv('PARENT_EMAILS_ENABLED', 'false');
  const spies = (['log', 'info', 'warn', 'error'] as const).map((level) => vi.spyOn(console, level).mockImplementation(() => {}));
  logged = () => JSON.stringify(spies.flatMap((spy) => spy.mock.calls));
});

test('limits, stores, then emails, then records the email, then redirects', async () => {
  await expect(enroll()).rejects.toThrow('REDIRECT /programs/s4-unit/enroll/done?status=enrolled');
  expect(did()).toEqual(['limit enroll', 'select programs', 'enroll', 'email', 'update enrollments']);
  expect(rateLimit).toHaveBeenCalledWith('enroll', 5, 600);
  expect(payload('update enrollments')).toEqual({ committee_notified_at: expect.any(String), parent_notified_at: null, notify_error: null });
});

test('the notice version comes from the server, whatever the form says', async () => {
  await expect(enroll({ privacy_notice_version: 'forged', privacyNoticeVersion: 'forged' })).rejects.toThrow('REDIRECT');
  expect(payload('enroll')).toMatchObject({ p: { program_id: 'program-1', privacy_notice_version: '2026-12-v1', photo_consent: true, medical_notes: MEDICAL } });
});

test.each([
  ['enrolled', false, 'status=enrolled', 'Enrolled'],
  ['flagged', true, 'status=enrolled&age=1', 'Enrolled, check age'],
  ['waitlist', false, 'status=waitlist', 'Waitlist'],
  ['waitlist', true, 'status=waitlist&age=1', 'Waitlist, check age'],
])('%s with age flag %s goes to ?%s, and the committee reads "%s"', async (status, ageFlag, query, told) => {
  results.enroll = { data: { id: 'enrollment-1', status, age_flag: ageFlag }, error: null };
  await expect(enroll()).rejects.toThrow(new Error(`REDIRECT /programs/s4-unit/enroll/done?${query}`));
  expect(emails()[0].text).toContain(`Status: ${told}\n`);
});

test.each([
  ['a refusal by Resend', () => fetchMock.mockResolvedValue(Response.json({ message: 'ZZLEAK' }, { status: 422 })), 'committee:resend_422'],
  ['a network failure', () => fetchMock.mockRejectedValue(new TypeError('ZZLEAK')), 'committee:network_error'],
  ['a missing committee address', () => vi.stubEnv('COMMITTEE_EMAIL', ''), 'committee:not_configured'],
])('%s still enrolls, and is recorded', async (_name, arrange, notifyError) => {
  arrange();
  await expect(enroll()).rejects.toThrow('REDIRECT /programs/s4-unit/enroll/done?status=enrolled');
  expect(payload('update enrollments')).toEqual({ committee_notified_at: null, parent_notified_at: null, notify_error: notifyError });
  expect(logged()).toContain(JSON.stringify(['Email not sent:', ...notifyError.split(':')]));
  expect(logged()).not.toContain('ZZLEAK');
});

test('a failure to record the email still enrolls', async () => {
  results['update enrollments'] = { data: null, error: { code: '57014' } };
  await expect(enroll()).rejects.toThrow('REDIRECT');
});

test('the parent is emailed only when PARENT_EMAILS_ENABLED is true', async () => {
  await expect(enroll()).rejects.toThrow('REDIRECT');
  expect(emails().map(({ to }) => to)).toEqual(['committee@example.test']);
  fetchMock.mockClear();
  calls.length = 0;
  vi.stubEnv('PARENT_EMAILS_ENABLED', 'true');
  await expect(enroll()).rejects.toThrow('REDIRECT');
  expect(emails().map(({ to }) => to).sort()).toEqual(['committee@example.test', 'zzleak@example.test']);
  expect(payload('update enrollments')).toMatchObject({ parent_notified_at: expect.any(String), notify_error: null });
  // Anyone can enter anyone's address, so nothing typed goes to it.
  expect(JSON.stringify(emails().find(({ to }) => to === 'zzleak@example.test'))).not.toContain('ZZLEAK');
});

test('medical notes never reach an email', async () => {
  vi.stubEnv('PARENT_EMAILS_ENABLED', 'true');
  await expect(enroll()).rejects.toThrow('REDIRECT');
  expect(JSON.stringify(emails())).not.toContain(MEDICAL);
  expect(emails().find(({ to }) => to.startsWith('committee'))!.text).toContain('Medical notes: Yes');
});

test.each([
  ['ENROLL_CLOSED', 'P0001', 'Enrollment closed — contact us'],
  ['ENROLL_DUPLICATE', '23505', 'We may already have this enrollment. Contact us to check.'],
  ['ENROLL_INVALID', '22023', "We couldn't save your enrollment. Try again in a few minutes, or contact us."],
  ['duplicate key (child_first)=(ZZLEAK_FIRST)', 'XX000', "We couldn't save your enrollment. Try again in a few minutes, or contact us."],
])('%s is explained, keeps what was typed and is logged without it', async (message, code, text) => {
  results.enroll = { data: null, error: { code, message, details: 'ZZLEAK_FIRST' } };
  const state = await enroll();
  expect(state.message!.text).toBe(text);
  expect(state.values).toMatchObject({ childFirst: 'ZZLEAK_FIRST', medicalNotes: MEDICAL });
  expect(fetchMock).not.toHaveBeenCalled();
  expect(logged()).not.toContain('ZZLEAK');
});

test('a missing program looks the same as a closed one', async () => {
  results['select programs'] = { data: null, error: null };
  expect((await enroll()).message!.text).toBe('Enrollment closed — contact us');
  expect((await enroll({ slug: '../admin' })).message!.text).toBe('Enrollment closed — contact us');
});

test('invalid answers stop before the database', async () => {
  const state = await enroll({ parentEmail: 'ZZLEAK', privacy: '' });
  expect(Object.keys(state.errors!)).toEqual(['parentEmail', 'privacy']);
  expect(did()).toEqual(['limit enroll']);
  expect(logged()).not.toContain('ZZLEAK');
});

test.each(['limited', 'unavailable'])('a rate limit answer of "%s" refuses politely and stores nothing', async (reason) => {
  rateLimit.mockResolvedValue({ allowed: false, reason, retryAfterSec: 120 });
  expect((await enroll()).message!.text).toMatch(reason === 'limited' ? /Try again in 2 minutes/ : /Try again in a few minutes/);
  expect((await inquire()).message!.text).toMatch(reason === 'limited' ? /Try again in 2 minutes/ : /Try again in a few minutes/);
  expect(did()).toEqual([]);
});

test('a filled honeypot looks like success and does nothing, not even count', async () => {
  await expect(enroll({ [HONEYPOT]: 'ZZLEAK' })).rejects.toThrow('REDIRECT /programs/s4-unit/enroll/done?status=enrolled');
  expect(await inquire({ [HONEYPOT]: 'ZZLEAK' })).toEqual({ sent: true });
  expect(did()).toEqual([]);
  expect(logged()).not.toContain('ZZLEAK');
});

test('an inquiry is limited, stored, emailed and recorded in that order', async () => {
  expect(await inquire()).toEqual({ sent: true });
  expect(did()).toEqual(['limit inquire', 'insert inquiries', 'email', 'update inquiries']);
  expect(payload('insert inquiries')).toEqual({ name: 'ZZLEAK_ASKER', phone: '416-555-0152', age_group: 'Not sure', question: 'ZZLEAK_QUESTION' });
  expect(payload('update inquiries')).toEqual({ committee_notified_at: expect.any(String), notify_error: null });
});

test('an inquiry survives an email failure, and a database failure is reported', async () => {
  fetchMock.mockRejectedValue(new TypeError('ZZLEAK'));
  expect(await inquire()).toEqual({ sent: true });
  expect(payload('update inquiries')).toEqual({ committee_notified_at: null, notify_error: 'committee:network_error' });
  results['insert inquiries'] = { data: null, error: { code: '23514', details: 'ZZLEAK' } };
  expect(await inquire()).toMatchObject({ message: { text: expect.stringContaining("couldn't send") }, values: { name: 'ZZLEAK_ASKER' } });
  expect(logged()).not.toContain('ZZLEAK');
});
