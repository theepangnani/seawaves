import { beforeEach, expect, test, vi } from 'vitest';
import { sendEmail } from '@/lib/email/send';

const email = { to: 'parent@example.test', subject: 'Hello', html: '<p>Hi</p>', text: 'Hi' };
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('RESEND_API_KEY', 're_test');
  vi.stubEnv('EMAIL_FROM', 'no-reply@example.test');
  vi.stubEnv('COMMITTEE_EMAIL', 'committee@example.test');
});

test('sends, with replies going to the committee', async () => {
  fetchMock.mockResolvedValue(Response.json({ id: 'abc' }));
  expect(await sendEmail(email)).toEqual({ ok: true, id: 'abc' });
  expect(JSON.parse(fetchMock.mock.calls[0][1]!.body as string)).toEqual({
    ...email, from: 'no-reply@example.test', reply_to: 'committee@example.test',
  });
});

test('a refusal becomes a code, without the address Resend echoes back', async () => {
  fetchMock.mockResolvedValue(Response.json({ message: 'Invalid to: parent@example.test' }, { status: 422 }));
  expect(await sendEmail(email)).toEqual({ ok: false, error: 'resend_422' });
});

test.each([
  ['network failure', new TypeError('fetch failed for parent@example.test'), 'network_error'],
  ['timeout', new DOMException('timed out', 'TimeoutError'), 'timeout'],
])('%s returns an error and does not throw', async (_name, thrown, error) => {
  fetchMock.mockRejectedValue(thrown);
  expect(await sendEmail(email)).toEqual({ ok: false, error });
});

test('without an API key it reports so and sends nothing', async () => {
  vi.stubEnv('RESEND_API_KEY', '');
  expect(await sendEmail(email)).toEqual({ ok: false, error: 'not_configured' });
  expect(fetchMock).not.toHaveBeenCalled();
});
