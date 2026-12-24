'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { deleteCover, discardUnusedCover, issueCoverUpload, isUsableCover } from '@/lib/admin/covers';
import { audit } from '@/lib/audit';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { createSessionClient } from '@/lib/db/session';
import { coverProblem, coverUrl } from '@/lib/forms/coverRules';
import {
  endOfTorontoDay, fieldErrors, NEXT_STATUSES, PROGRAM_STATUSES, programSchema,
  type FieldErrors, type ProgramFormValues, type ProgramStatus,
} from '@/lib/forms/programSchema';

// Every export here is a public HTTP endpoint. Its first line must be `await requireAdmin()`:
// tests/unit/adminActionsGuard.test.ts fails otherwise. Writes run as the admin, so RLS is a second check.

type Failure = { ok: false; message: string; errors?: FieldErrors };
export type SaveResult = { ok: true; id: string; warning?: string } | Failure;
export type StatusResult = { ok: true } | Failure;
export type CoverUploadResult = { ok: true; path: string; uploadUrl: string; previewUrl: string } | Failure;

const NOT_SAVED = 'The program was not saved. Try again.';
const CHECK_FIELDS = 'Fix the highlighted fields, then save again.';
const GONE = 'This program no longer exists.';

// Free text is audited by field name only: an admin could type a coach's name or phone number into it.
const AUDITED_VALUES = [
  'slug', 'age_group', 'birth_year_min', 'birth_year_max', 'start_date', 'end_date', 'capacity', 'enroll_deadline', 'cover_path',
] as const;
const AUDITED_NAMES = ['title', 'description_md', 'season', 'schedule_text', 'location', 'price_text'] as const;

/** Creates a draft when `id` is null. Never changes the status: that is setStatus(). */
export async function saveProgram(id: string | null, values: ProgramFormValues): Promise<SaveResult> {
  const { userId } = await requireAdmin();
  const parsedId = z.uuid().nullable().safeParse(id);
  if (!parsedId.success) return { ok: false, message: GONE };
  const parsed = programSchema.safeParse(values);
  if (!parsed.success) return { ok: false, message: CHECK_FIELDS, errors: fieldErrors(parsed.error) };

  const { coaches, enroll_deadline, ...fields } = parsed.data;
  const row = { ...fields, enroll_deadline: enroll_deadline && endOfTorontoDay(enroll_deadline) };
  const supabase = await createSessionClient();

  const { data: current, error: readError } = parsedId.data
    ? await supabase.from('programs').select('*').eq('id', parsedId.data).maybeSingle()
    : { data: null, error: null };
  if (readError) return failed('read', readError.code);
  if (parsedId.data && !current) return { ok: false, message: GONE };

  const oldCover: string | null = current?.cover_path ?? null;
  if (row.cover_path && row.cover_path !== oldCover && !(await isUsableCover(row.cover_path, parsedId.data))) {
    return { ok: false, message: CHECK_FIELDS, errors: { cover_path: 'This image did not arrive. Upload it again.' } };
  }

  const { data: saved, error } = current
    ? await supabase.from('programs').update({ ...row, updated_at: new Date().toISOString() }).eq('id', current.id).select('id').single()
    : await supabase.from('programs').insert({ ...row, status: 'draft' }).select('id').single();
  if (error?.code === '23505') {
    return { ok: false, message: CHECK_FIELDS, errors: { slug: 'Another program uses this address. Choose a different one.' } };
  }
  if (error) return failed('write', error.code);

  const coachesChanged = await saveCoaches(saved.id, coaches);
  await audit({
    actor: userId,
    action: current ? 'program_update' : 'program_create',
    target: `programs/${saved.id}`,
    ...changes(current, row, coachesChanged === true),
  });
  if (oldCover && oldCover !== row.cover_path) await deleteCover(oldCover);
  revalidatePath('/programs');

  // Still a success with an id: the program exists, and a second press must not create it twice.
  return coachesChanged === null
    ? { ok: true, id: saved.id, warning: 'The program was saved, but the coaches were not. Save again.' }
    : { ok: true, id: saved.id };
}

export async function setStatus(id: string, status: ProgramStatus): Promise<StatusResult> {
  const { userId } = await requireAdmin();
  const input = z.object({ id: z.uuid(), status: z.enum(PROGRAM_STATUSES) }).safeParse({ id, status });
  if (!input.success) return { ok: false, message: GONE };

  const supabase = await createSessionClient();
  const { data: current, error: readError } = await supabase
    .from('programs').select('status').eq('id', input.data.id).maybeSingle<{ status: ProgramStatus }>();
  if (readError) return failed('read', readError.code);
  if (!current) return { ok: false, message: GONE };
  if (!NEXT_STATUSES[current.status].includes(input.data.status)) {
    return { ok: false, message: 'The status has changed since you opened this page. Reload it and try again.' };
  }

  const { data: updated, error } = await supabase
    .from('programs')
    .update({ status: input.data.status, updated_at: new Date().toISOString() })
    .eq('id', input.data.id)
    .eq('status', current.status) // Another tab may have changed it since the read.
    .select('id');
  if (error) return failed('status', error.code);
  if (updated.length === 0) return { ok: false, message: 'The status has changed since you opened this page. Reload it and try again.' };

  await audit({
    actor: userId, action: 'program_status', target: `programs/${input.data.id}`,
    before: { status: current.status }, after: { status: input.data.status },
  });
  revalidatePath('/programs');
  return { ok: true };
}

/** A 5 MB file doesn't fit through a server action, so the browser uploads straight to a signed URL. */
export async function uploadCover(file: { type: string; size: number }): Promise<CoverUploadResult> {
  const { userId } = await requireAdmin();
  const input = z.object({ type: z.string(), size: z.number() }).safeParse(file);
  const problem = input.success ? coverProblem(input.data) : 'Choose a JPG, PNG or WebP image.';
  if (!input.success || problem) return { ok: false, message: problem ?? '' };

  const issued = await issueCoverUpload(userId, input.data.type, input.data.size);
  if (!issued) return { ok: false, message: 'The upload could not start. Try again.' };
  return { ok: true, ...issued, previewUrl: coverUrl(issued.path) };
}

/** The bucket is public, so an image the admin decided against shouldn't stay in it. */
export async function discardCover(path: string): Promise<void> {
  await requireAdmin();
  const input = z.string().max(100).safeParse(path);
  if (input.success) await discardUnusedCover(input.data);
}

/** Logs the database's error code only: its message can quote the submitted values. */
function failed(step: string, code: string): Failure {
  console.error(`Program ${step} failed:`, code);
  return { ok: false, message: NOT_SAVED };
}

/** True if the list changed, false if not, null if it could not be saved. */
async function saveCoaches(programId: string, names: string[]): Promise<boolean | null> {
  const supabase = await createSessionClient();
  const { data: old, error: readError } = await supabase
    .from('program_coaches').select('id, display_name').eq('program_id', programId).order('sort');
  if (readError) {
    console.error('Coaches read failed:', readError.code);
    return null;
  }
  if (old.length === names.length && old.every((coach, i) => coach.display_name === names[i])) return false;

  // Insert before delete: a failure in between leaves duplicates to fix, not lost names.
  if (names.length) {
    const { error } = await supabase
      .from('program_coaches').insert(names.map((display_name, sort) => ({ program_id: programId, display_name, sort })));
    if (error) {
      console.error('Coaches insert failed:', error.code);
      return null;
    }
  }
  if (old.length) {
    const { error } = await supabase.from('program_coaches').delete().in('id', old.map(({ id }) => id));
    if (error) {
      console.error('Coaches delete failed:', error.code);
      return null;
    }
  }
  return true;
}

function changes(before: Record<string, unknown> | null, after: Record<string, unknown>, coaches: boolean) {
  const same = (key: string) => {
    const [a, b] = [before?.[key] ?? null, after[key] ?? null];
    return key === 'enroll_deadline' && a && b ? Date.parse(String(a)) === Date.parse(String(b)) : a === b;
  };
  const values = AUDITED_VALUES.filter((key) => !same(key));
  const edited = [...AUDITED_NAMES.filter((key) => !same(key)), ...(coaches ? ['coaches'] : [])];
  const pick = (row: Record<string, unknown>) => Object.fromEntries(values.map((key) => [key, row[key] ?? null]));
  return { before: before ? pick(before) : undefined, after: { ...pick(after), ...(edited.length ? { text_edited: edited } : {}) } };
}
