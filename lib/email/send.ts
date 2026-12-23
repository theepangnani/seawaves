import 'server-only';

export type Email = { to: string | string[]; subject: string; html: string; text: string; replyTo?: string };
export type SendResult = { ok: true; id: string } | { ok: false; error: string };

const TIMEOUT_MS = 10_000;

/**
 * Sends through Resend. Never throws: an email problem must not undo an enrollment that is already saved.
 * `error` is a short code, safe for `notify_error` and logs. It never holds addresses or message text.
 */
export async function sendEmail({ to, subject, html, text, replyTo }: Email): Promise<SendResult> {
  const { RESEND_API_KEY: apiKey, EMAIL_FROM: from, COMMITTEE_EMAIL: committee } = process.env;
  if (!apiKey || !from) return { ok: false, error: 'not_configured' };
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to, subject, html, text, reply_to: replyTo ?? (committee || undefined) }),
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return { ok: false, error: `resend_${response.status}` };
    const { id } = (await response.json()) as { id: string };
    return { ok: true, id };
  } catch (error) {
    return { ok: false, error: error instanceof Error && error.name === 'TimeoutError' ? 'timeout' : 'network_error' };
  }
}
