'use server';

import { revalidatePath } from 'next/cache';
import { isUuid, NOT_LOGGED, type ActionResult } from '@/lib/admin/shared';
import { audit } from '@/lib/audit';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { createSessionClient } from '@/lib/db/session';

export async function markContacted(id: string): Promise<ActionResult> {
  const { userId } = await requireAdmin();
  if (!isUuid(id)) return { ok: false, message: 'This inquiry was not found. Reload the page.' };

  const contactedAt = new Date().toISOString();
  const db = await createSessionClient();
  // Only the first admin to call is recorded.
  const { data, error } = await db.from('inquiries')
    .update({ contacted_at: contactedAt, contacted_by: userId }).eq('id', id).is('contacted_at', null).select('id');
  if (error) {
    console.error('Mark contacted failed:', error.code);
    return { ok: false, message: 'The inquiry was not marked. Try again.' };
  }
  if (!data.length) return { ok: false, message: 'Someone already marked this inquiry. Reload the page to see it.' };

  const logged = await audit({
    actor: userId, action: 'inquiry_contacted', target: `inquiries/${id}`, before: { contacted_at: null }, after: { contacted_at: contactedAt },
  });
  revalidatePath('/admin', 'layout');
  return logged.ok
    ? { ok: true, message: 'Marked contacted.' }
    : { ok: true, warn: true, message: `Marked contacted. ${NOT_LOGGED}` };
}
