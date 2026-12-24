import 'server-only';
import { createSessionClient } from '@/lib/db/session';
import { torontoDate, type ProgramFormValues, type ProgramStatus } from '@/lib/forms/programSchema';

// Reads run as the signed-in admin, under RLS. Callers still start with requireAdmin().

export type AdminProgramSummary = {
  id: string;
  title: string;
  ageGroup: string;
  startDate: string | null;
  endDate: string | null;
  capacity: number | null;
  status: ProgramStatus;
  /** Places taken: enrolled plus "Check age", the same count enroll() uses. */
  enrolled: number;
  waitlist: number;
};

const LIST_ORDER: Record<ProgramStatus, number> = { open: 0, draft: 1, closed: 2, archived: 3 };

/** Null when the list could not be loaded. */
export async function listPrograms(): Promise<AdminProgramSummary[] | null> {
  const supabase = await createSessionClient();
  const { data, error } = await supabase
    .from('programs')
    .select('id, title, age_group, start_date, end_date, capacity, status, taken:enrollments(count), waiting:enrollments(count)')
    .in('taken.status', ['enrolled', 'flagged'])
    .eq('waiting.status', 'waitlist')
    .order('start_date', { ascending: true, nullsFirst: false })
    .order('title');
  if (error) {
    console.error('Programs could not be loaded:', error.code);
    return null;
  }
  return data
    .map((p): AdminProgramSummary => ({
      id: p.id,
      title: p.title,
      ageGroup: p.age_group,
      startDate: p.start_date,
      endDate: p.end_date,
      capacity: p.capacity,
      status: p.status,
      enrolled: p.taken[0]?.count ?? 0,
      waitlist: p.waiting[0]?.count ?? 0,
    }))
    .sort((a, b) => LIST_ORDER[a.status] - LIST_ORDER[b.status]);
}

export type AdminProgram = { id: string; status: ProgramStatus; values: ProgramFormValues };

/** Null when there is no such program. Throws when it could not be loaded, so a blip never looks like a deletion. */
export async function getProgram(id: string): Promise<AdminProgram | null> {
  const supabase = await createSessionClient();
  const { data: p, error } = await supabase
    .from('programs')
    .select('*, program_coaches(display_name, sort)')
    .eq('id', id)
    .order('sort', { referencedTable: 'program_coaches' })
    .maybeSingle();
  if (error) throw new Error(`Program could not be loaded: ${error.code}`);
  if (!p) return null;
  const text = (value: string | number | null) => (value === null ? '' : String(value));
  return {
    id: p.id,
    status: p.status,
    values: {
      title: p.title,
      slug: p.slug,
      description_md: p.description_md,
      age_group: p.age_group,
      birth_year_min: text(p.birth_year_min),
      birth_year_max: text(p.birth_year_max),
      season: text(p.season),
      start_date: text(p.start_date),
      end_date: text(p.end_date),
      schedule_text: text(p.schedule_text),
      location: text(p.location),
      capacity: text(p.capacity),
      enroll_deadline: p.enroll_deadline ? torontoDate(p.enroll_deadline) : '',
      price_text: text(p.price_text),
      cover_path: p.cover_path,
      coaches: p.program_coaches.map((c: { display_name: string }) => c.display_name),
    },
  };
}
