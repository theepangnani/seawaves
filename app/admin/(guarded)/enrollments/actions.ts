'use server';

import { revalidatePath } from 'next/cache';
import { getMedicalNotes, getPlaces } from '@/lib/admin/enrollments';
import { rows } from '@/lib/admin/query';
import { isEnrollmentStatus, isUuid, NOT_LOGGED, placesText, STATUS_LABELS, takesPlace, type ActionResult } from '@/lib/admin/shared';
import { audit } from '@/lib/audit';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { createSessionClient } from '@/lib/db/session';

const CHANGED: ActionResult = { ok: false, message: 'This enrollment was changed or deleted in the meantime. Reload the page to see it.' };

/** `from` is the status the admin was looking at, so two admins can't overwrite each other unseen. */
export async function setEnrollmentStatus(id: string, from: string, to: string): Promise<ActionResult> {
  const { userId } = await requireAdmin();
  if (!isUuid(id) || !isEnrollmentStatus(from) || !isEnrollmentStatus(to)) return { ok: false, message: 'Choose a status from the list.' };
  if (from === to) return { ok: true, message: `Status is already ${STATUS_LABELS[to]}.` };

  const db = await createSessionClient();
  const { data, error } = await db.from('enrollments').update({ status: to }).eq('id', id).eq('status', from).select('program_id');
  if (error?.code === '23505') {
    return { ok: false, message: 'This child already has another active enrollment in this program. Cancel that one first.' };
  }
  if (error) {
    console.error('Enrollment status change failed:', error.code);
    return { ok: false, message: 'The status was not saved. Try again.' };
  }
  if (!data.length) return CHANGED;

  const logged = await audit({
    actor: userId, action: 'enrollment_status', target: `enrollments/${id}`, before: { status: from }, after: { status: to },
  });
  revalidatePath('/admin', 'layout');

  const saved = `Status changed to ${STATUS_LABELS[to]}.`;
  if (!logged.ok) return { ok: true, warn: true, message: `${saved} ${NOT_LOGGED}` };
  if (takesPlace(to)) {
    // Counted again after saving: someone else may have taken a place since the page was opened.
    const places = await getPlaces(data[0].program_id).catch(() => null);
    if (places && places.capacity !== null && places.filled > places.capacity) {
      return { ok: true, warn: true, message: `${saved} The program is over capacity: ${placesText(places)} places filled.` };
    }
  }
  return { ok: true, message: saved };
}

/** For privacy requests. It can't be undone, so it is logged first; the entry holds the id and nothing else. */
export async function deleteEnrollment(id: string): Promise<ActionResult> {
  const { userId } = await requireAdmin();
  if (!isUuid(id)) return CHANGED;

  const db = await createSessionClient();
  const failed: ActionResult = { ok: false, message: 'The enrollment was not deleted. Try again.' };
  try {
    if (!rows(await db.from('enrollments').select('id').eq('id', id)).length) return CHANGED;
    const entry = { actor: userId, target: `enrollments/${id}` };
    if (!(await audit({ ...entry, action: 'enrollment_delete' })).ok) {
      return { ok: false, message: 'The enrollment was not deleted, because the audit log entry could not be written. Try again.' };
    }
    const { error } = await db.from('enrollments').delete().eq('id', id);
    if (error) {
      await audit({ ...entry, action: 'enrollment_delete_failed' });
      console.error('Enrollment delete failed:', error.code);
      return failed;
    }
  } catch (error) {
    console.error('Enrollment delete failed:', error instanceof Error ? error.message : 'unknown');
    return failed;
  }
  return { ok: true, message: 'Enrollment deleted.' };
}

/** Medical notes leave the server only through here, for one record at a time. */
export async function showMedicalNotes(id: string): Promise<{ ok: true; notes: string } | { ok: false }> {
  await requireAdmin();
  if (!isUuid(id)) return { ok: false };
  const notes = await getMedicalNotes(id).catch(() => null);
  return notes === null ? { ok: false } : { ok: true, notes };
}
