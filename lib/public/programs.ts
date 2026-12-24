// TEMPORARY STUB (S4). Stream S3's lib/public/programs.ts replaces this whole file at merge.
import 'server-only';
import { createServiceClient } from '@/lib/db/service';

export type PublicProgram = {
  slug: string;
  title: string;
  schedule?: string;
  enrollState: 'open' | 'full' | 'closed' | 'deadline';
};

/** Null for a program that does not exist or that the public must not know about (draft, archived). */
export async function getProgramBySlug(slug: string): Promise<PublicProgram | null> {
  const db = createServiceClient();
  const { data: program, error } = await db
    .from('programs')
    .select('id, slug, title, schedule_text, capacity, enroll_deadline, status')
    .eq('slug', slug)
    .in('status', ['open', 'closed'])
    .maybeSingle();
  if (error) throw new Error(`Program lookup failed: ${error.code}`);
  if (!program) return null;

  let enrollState: PublicProgram['enrollState'] = 'open';
  if (program.status !== 'open') enrollState = 'closed';
  else if (program.enroll_deadline && Date.parse(program.enroll_deadline) < Date.now()) enrollState = 'deadline';
  else if (program.capacity !== null) {
    const { count, error: countError } = await db
      .from('enrollments')
      .select('id', { count: 'exact', head: true })
      .eq('program_id', program.id)
      .in('status', ['enrolled', 'flagged']);
    if (countError || count === null) throw new Error(`Program count failed: ${countError?.code}`);
    if (count >= program.capacity) enrollState = 'full';
  }
  return { slug: program.slug, title: program.title, schedule: program.schedule_text ?? undefined, enrollState };
}
