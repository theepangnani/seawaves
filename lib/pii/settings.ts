import 'server-only';
import { connection } from 'next/server';
import { createServiceClient } from '@/lib/db/service';
import { ALL_OFF, PII_SWITCHES, type PiiSettings } from './redact';

/**
 * Reads the switches fresh on every call: turning one off must take effect on the next request, so never
 * wrap this in a cache. If they can't be read, every switch counts as OFF.
 */
export async function getPiiSettings(): Promise<PiiSettings> {
  await connection();
  try {
    const { data, error } = await createServiceClient()
      .from('site_settings')
      .select(PII_SWITCHES.join(','))
      .eq('id', 1)
      .single<Record<string, unknown>>();
    if (error) throw new Error(error.code);
    return Object.fromEntries(PII_SWITCHES.map((name) => [name, data[name] === true])) as PiiSettings;
  } catch (error) {
    console.error('site_settings unreadable, all personal-data switches treated as OFF:', error instanceof Error ? error.message : 'unknown');
    return { ...ALL_OFF };
  }
}
