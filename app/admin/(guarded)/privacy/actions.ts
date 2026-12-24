'use server';

import { revalidatePath } from 'next/cache';
import { changeSwitch, isPiiSwitch } from '@/lib/admin/settings';
import { NOT_LOGGED, type ActionResult } from '@/lib/admin/shared';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { SWITCHES } from './switches';

export async function setPiiSwitch(name: string, on: boolean): Promise<ActionResult> {
  const { userId } = await requireAdmin();
  // An unknown name would otherwise become a column name in the update.
  if (!isPiiSwitch(name) || typeof on !== 'boolean') return { ok: false, message: 'This switch does not exist.' };

  const outcome = await changeSwitch(userId, name, on);
  // Everything, public pages included: they must follow the switch on the next request.
  revalidatePath('/', 'layout');

  const { label } = SWITCHES[name];
  const state = on ? 'on' : 'off';
  switch (outcome) {
    case 'done':
      return { ok: true, message: `${label}: turned ${state}.` };
    case 'unchanged':
      return { ok: true, message: `${label}: already ${state}.` };
    case 'not_logged':
      return on
        ? { ok: false, message: `${label}: still off. The change could not be recorded in the audit log, so it was not made. Try again.` }
        : { ok: true, warn: true, message: `${label}: turned off. ${NOT_LOGGED}` };
    case 'failed':
      return { ok: false, message: `${label}: the change did not go through. Check the switch below, then try again.` };
  }
}
