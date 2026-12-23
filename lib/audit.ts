import 'server-only';
import { createServiceClient } from '@/lib/db/service';

export type AuditEntry = {
  /** From requireAdmin().userId. */
  actor: string;
  /** e.g. 'export', 'pii_switch', 'program_status'. */
  action: string;
  /** Table and id, e.g. 'programs/3f2a…'. Never a person's name or contact details. */
  target?: string;
  /** Changed fields only. No personal data: the log outlives a privacy-request deletion. */
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
};

/** Writes one audit_log row. Never throws; check `ok` before going on where the record is mandatory (exports). */
export async function audit({ actor, action, target, before, after }: AuditEntry): Promise<{ ok: boolean }> {
  try {
    const { error } = await createServiceClient().from('audit_log').insert({ actor, action, target, before, after });
    if (error) throw new Error(error.code);
    return { ok: true };
  } catch (error) {
    console.error(`Audit entry "${action}" was not written:`, error instanceof Error ? error.message : 'unknown');
    return { ok: false };
  }
}
