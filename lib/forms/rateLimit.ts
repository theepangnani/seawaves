import 'server-only';
import { createHash } from 'node:crypto';
import { headers } from 'next/headers';
import { requireEnv } from '@/lib/db/env';
import { createServiceClient } from '@/lib/db/service';

export type RateLimitResult =
  | { allowed: true }
  /** `limited`: too many attempts. `unavailable`: the check itself failed, so the request is refused. */
  | { allowed: false; reason: 'limited' | 'unavailable'; retryAfterSec: number };

/**
 * Counts one attempt by this visitor in a fixed window, e.g. rateLimit('enroll', 5, 600).
 * The count itself is atomic in Postgres (check_rate_limit). Only a salted hash of the IP leaves this file.
 */
export async function rateLimit(bucket: string, limit: number, windowSec: number): Promise<RateLimitResult> {
  const requestHeaders = await headers();
  // Windows are aligned to the epoch, as in check_rate_limit.
  const retryAfterSec = windowSec - (Math.floor(Date.now() / 1000) % windowSec);
  try {
    const { data: allowed, error } = await createServiceClient().rpc('check_rate_limit', {
      p_ip_hash: hashIp(clientIp(requestHeaders)),
      p_bucket: bucket,
      p_limit: limit,
      p_window_sec: windowSec,
    });
    if (error) throw new Error(error.code);
    if (allowed === true) return { allowed: true };
    if (allowed === false) return { allowed: false, reason: 'limited', retryAfterSec };
    throw new Error('unexpected answer');
  } catch (error) {
    console.error('Rate limit check failed:', error instanceof Error ? error.message : 'unknown');
    return { allowed: false, reason: 'unavailable', retryAfterSec };
  }
}

/** The host's proxy sets X-Real-IP, and adds the last X-Forwarded-For entry. A visitor can fake the earlier ones. */
function clientIp(requestHeaders: Headers): string {
  return requestHeaders.get('x-real-ip')?.trim()
    || requestHeaders.get('x-forwarded-for')?.split(',').at(-1)?.trim()
    || 'unknown';
}

const hashIp = (ip: string) => createHash('sha256').update(ip + requireEnv('IP_HASH_SALT')).digest('hex');
