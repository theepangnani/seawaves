import 'server-only';
import { createSessionClient } from '@/lib/db/session';
import { listPrograms } from './enrollments';
import { monthStart } from './format';
import { allRows, rows } from './query';
import { takesPlace, type EnrollmentStatus, type Places } from './shared';

export type ProgramCount = { id: string; name: string; places: Places; waitlist: number };
type Dashboard = { programs: ProgramCount[]; inquiriesThisMonth: number; averageResponseMs: number | null };

type Contacted = { created_at: string; contacted_at: string };

export const averageResponse = (contacted: Contacted[]): number | null =>
  contacted.length === 0
    ? null
    : contacted.reduce((sum, row) => sum + Date.parse(row.contacted_at) - Date.parse(row.created_at), 0) / contacted.length;

/** Open and closed programs, open ones first. Call after requireAdmin(). */
export async function getDashboard(now = new Date()): Promise<Dashboard> {
  const db = await createSessionClient();
  const [programs, enrollments, month, contacted] = await Promise.all([
    listPrograms(),
    allRows<{ program_id: string; status: EnrollmentStatus }>((from, to) =>
      db.from('enrollments').select('program_id, status').neq('status', 'cancelled').order('id').range(from, to)),
    db.from('inquiries').select('id', { count: 'exact' }).gte('created_at', monthStart(now).toISOString()).limit(1),
    allRows<Contacted>((from, to) =>
      db.from('inquiries').select('created_at, contacted_at').not('contacted_at', 'is', null).order('id').range(from, to)),
  ]);
  rows(month);
  if (month.count === null) throw new Error('Database read failed (no count)');

  const counts = new Map<string, { filled: number; waitlist: number }>();
  for (const { program_id, status } of enrollments) {
    const count = counts.get(program_id) ?? { filled: 0, waitlist: 0 };
    if (takesPlace(status)) count.filled += 1;
    else count.waitlist += 1;
    counts.set(program_id, count);
  }
  return {
    programs: programs
      .filter(({ status }) => status === 'open' || status === 'closed')
      .sort((a, b) => Number(b.status === 'open') - Number(a.status === 'open'))
      .map(({ id, name, capacity }) => {
        const { filled, waitlist } = counts.get(id) ?? { filled: 0, waitlist: 0 };
        return { id, name, places: { filled, capacity }, waitlist };
      }),
    inquiriesThisMonth: month.count,
    averageResponseMs: averageResponse(contacted),
  };
}
