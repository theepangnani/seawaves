import 'server-only';
import { createSessionClient } from '@/lib/db/session';
import { pageOf, type Page } from './query';
import { committeeMissed } from './shared';

export type AdminInquiry = {
  id: string; name: string; phone: string; ageGroup: string; question: string;
  createdAt: string; contactedAt: string | null; contactedBy: string | null;
  /** The committee's email failed, so nobody but this list knows. */
  notEmailed: boolean;
};

/** Waiting: longest wait first. Contacted: latest first. Call after requireAdmin(). */
export async function listInquiries({ contacted, page }: { contacted: boolean; page: number }): Promise<Page<AdminInquiry>> {
  const db = await createSessionClient();
  type Row = {
    id: string; name: string; phone: string; age_group: string; question: string;
    created_at: string; contacted_at: string | null; contacted_by: string | null; notify_error: string | null;
  };
  const result = await pageOf<Row>(page, (from, to) => {
    const query = db.from('inquiries')
      .select('id, name, phone, age_group, question, created_at, contacted_at, contacted_by, notify_error', { count: 'exact' });
    const sorted = contacted
      ? query.not('contacted_at', 'is', null).order('contacted_at', { ascending: false })
      : query.is('contacted_at', null).order('created_at');
    return sorted.order('id').range(from, to);
  });
  return {
    ...result,
    items: result.items.map((row) => ({
      id: row.id,
      name: row.name,
      phone: row.phone,
      ageGroup: row.age_group,
      question: row.question,
      createdAt: row.created_at,
      contactedAt: row.contacted_at,
      contactedBy: row.contacted_by,
      notEmailed: committeeMissed(row.notify_error),
    })),
  };
}
