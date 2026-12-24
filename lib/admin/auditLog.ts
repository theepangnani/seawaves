import 'server-only';
import { createSessionClient } from '@/lib/db/session';
import { pageOf, type Page } from './query';

export type AuditRow = {
  id: number; actor: string | null; action: string; target: string | null;
  before: Record<string, unknown> | null; after: Record<string, unknown> | null; at: string;
};

/** Latest first. Call after requireAdmin(). */
export async function listAudit(page: number): Promise<Page<AuditRow>> {
  const db = await createSessionClient();
  return pageOf<AuditRow>(page, (from, to) =>
    db.from('audit_log').select('id, actor, action, target, before, after, at', { count: 'exact' })
      .order('id', { ascending: false }).range(from, to));
}
