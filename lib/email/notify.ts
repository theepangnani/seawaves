import 'server-only';
import { sendEmail } from './send';
import type { EmailContent } from './templates/render';

/** Parent emails wait for the club's own sending domain (design §3.5). */
export const parentEmailsEnabled = () => process.env.PARENT_EMAILS_ENABLED === 'true';

type Outcome = { sentAt: string | null; error: string | null };

/** Never throws: the row is already saved, and no email problem may undo that. */
async function send(who: string, to: string | undefined, content: () => EmailContent): Promise<Outcome> {
  try {
    const result = to ? await sendEmail({ to, ...content() }) : { ok: false as const, error: 'not_configured' };
    return result.ok
      ? { sentAt: new Date().toISOString(), error: null }
      : { sentAt: null, error: `${who}:${result.error}` };
  } catch {
    return { sentAt: null, error: `${who}:failed` };
  }
}

export const sendToCommittee = (content: () => EmailContent) => send('committee', process.env.COMMITTEE_EMAIL, content);
export const sendToParent = (address: string, content: () => EmailContent) => send('parent', address, content);
