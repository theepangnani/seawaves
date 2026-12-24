import 'server-only';
import { audit } from '@/lib/audit';
import { createSessionClient } from '@/lib/db/session';
import { PII_SWITCHES, type PiiSettings, type PiiSwitch } from '@/lib/pii/redact';
import { rows } from './query';

export const isPiiSwitch = (value: unknown): value is PiiSwitch => (PII_SWITCHES as readonly unknown[]).includes(value);

/**
 * The switches as stored. Unlike getPiiSettings(), which treats an unreadable row as all OFF, this throws:
 * telling an admin "Off" when the truth is unknown would be wrong.
 */
export async function readSwitches(): Promise<PiiSettings> {
  const db = await createSessionClient();
  const [row] = rows<Record<string, unknown>>(await db.from('site_settings').select(PII_SWITCHES.join(',')).eq('id', 1));
  if (!row) throw new Error('site_settings has no row');
  return Object.fromEntries(PII_SWITCHES.map((name) => [name, row[name] === true])) as PiiSettings;
}

export type SwitchOutcome = 'done' | 'unchanged' | 'not_logged' | 'failed';

/** Writes only when it changes something, and says whether it did. */
async function store(name: PiiSwitch, on: boolean): Promise<boolean> {
  const db = await createSessionClient();
  return rows(await db.from('site_settings').update({ [name]: on }).eq('id', 1).eq(name, !on).select('id')).length > 0;
}

/**
 * OFF happens first and is logged after, so nothing can delay it. ON is logged first: if that fails, the
 * switch is never touched and nothing becomes public without a record. Call after requireAdmin().
 */
export async function changeSwitch(actor: string, name: PiiSwitch, on: boolean): Promise<SwitchOutcome> {
  const entry = { actor, target: 'site_settings', before: { [name]: !on }, after: { [name]: on } };
  try {
    if (!on) {
      if (!(await store(name, false))) return 'unchanged';
      return (await audit({ ...entry, action: 'pii_switch' })).ok ? 'done' : 'not_logged';
    }
    if ((await readSwitches())[name]) return 'unchanged';
  } catch {
    return 'failed';
  }
  if (!(await audit({ ...entry, action: 'pii_switch' })).ok) return 'not_logged';
  try {
    return (await store(name, true)) ? 'done' : 'unchanged';
  } catch {
    await audit({ ...entry, action: 'pii_switch_failed' });
    return 'failed';
  }
}
