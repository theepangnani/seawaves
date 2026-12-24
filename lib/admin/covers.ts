import 'server-only';
import { randomUUID } from 'node:crypto';
import { audit } from '@/lib/audit';
import { createSessionClient } from '@/lib/db/session';
import { COVER_BUCKET, coverExtension, coverProblem } from '@/lib/forms/coverRules';

const ISSUED = 'program_cover_issue';
const target = (path: string) => `${COVER_BUCKET}/${path}`;

/**
 * Signs one upload to a path chosen here. The audit row doubles as the record of which paths were issued,
 * so no upload is offered when it can't be written.
 */
export async function issueCoverUpload(actor: string, type: string, size: number): Promise<{ path: string; uploadUrl: string } | null> {
  const path = `covers/${randomUUID()}.${coverExtension(type)}`;
  const supabase = await createSessionClient();
  const { data, error } = await supabase.storage.from(COVER_BUCKET).createSignedUploadUrl(path);
  if (error) {
    console.error('Cover upload could not be signed:', error.name);
    return null;
  }
  const { ok } = await audit({ actor, action: ISSUED, target: target(path), after: { type, size } });
  return ok ? { path, uploadUrl: data.signedUrl } : null;
}

/** True when the path was issued by issueCoverUpload(), the file arrived, and no other program uses it. */
export async function isUsableCover(path: string, programId: string | null): Promise<boolean> {
  const supabase = await createSessionClient();
  const issued = await supabase.from('audit_log').select('id').eq('action', ISSUED).eq('target', target(path)).limit(1);
  if (issued.error || issued.data.length !== 1) return false;

  const users = await supabase.from('programs').select('id').eq('cover_path', path).limit(2);
  if (users.error || users.data.some(({ id }) => id !== programId)) return false;

  const { data: file, error } = await supabase.storage.from(COVER_BUCKET).info(path);
  return !error && coverProblem({ type: file.contentType ?? '', size: file.size ?? 0 }) === null;
}

/** For an image that was uploaded but never saved. Leaves alone anything a program uses or this site never issued. */
export async function discardUnusedCover(path: string): Promise<void> {
  if (await isUsableCover(path, null)) await deleteCover(path);
}

/**
 * The bucket is public, so a replaced photo must not stay reachable. A browser or the CDN may keep it for the
 * minute set in CoverField. Best effort: the save already happened.
 */
export async function deleteCover(path: string): Promise<void> {
  const supabase = await createSessionClient();
  const { error } = await supabase.storage.from(COVER_BUCKET).remove([path]);
  if (error) console.error('An old cover was not deleted:', error.name);
}
