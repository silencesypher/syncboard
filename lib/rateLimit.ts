// Rate limiting with Redis: "at most N attempts per time window".
//
// Fixed-window counter: the first attempt creates a counter that expires after the
// window; every attempt adds 1 (INCR is atomic, so parallel requests can't slip
// through between "read" and "write"). Over the limit = blocked until it expires.
// Redis is a good fit: it's shared by ALL app servers, and keys expire by themselves.
import { getRedis, withTimeout } from '@/lib/redis';

export type LimitResult = { limited: false } | { limited: true; retryAfterSeconds: number };

/** Counts one attempt for `key` and says whether the caller is over the limit. */
export async function hitRateLimit(key: string, limit: number, windowSeconds: number): Promise<LimitResult> {
  const redis = await getRedis();
  if (!redis) return { limited: false }; // no Redis configured: no rate limiting
  if (!redis.isReady) return failOpen('not connected');

  const fullKey = `ratelimit:${key}`;
  try {
    // MULTI/EXEC: the three commands run together, as one unit
    const [count, , ttl] = (await withTimeout(
      redis
        .multi()
        .incr(fullKey) //                          attempts so far (creates the key at 1)
        .expire(fullKey, windowSeconds, 'NX') //   start the window only on the first attempt
        .ttl(fullKey) //                           seconds until the window ends
        .exec(),
      1000
    )) as [number, boolean, number];

    return count > limit ? { limited: true, retryAfterSeconds: Math.max(ttl, 1) } : { limited: false };
  } catch (error) {
    return failOpen((error as Error).message);
  }
}

// "Fail open": if Redis is down we let the request through rather than locking
// everybody out. (A bank would choose "fail closed" instead.)
function failOpen(reason: string): LimitResult {
  console.error('[rate-limit] Redis unavailable, allowing request:', reason);
  return { limited: false };
}

/** Forgets the attempts for `key` (e.g. after a successful sign-in). */
export async function resetRateLimit(key: string): Promise<void> {
  const redis = await getRedis();
  if (redis?.isReady) await withTimeout(redis.del(`ratelimit:${key}`), 1000).catch(() => undefined);
}

/** "in 1 minute" / "in 14 minutes" */
export function formatRetryAfter(seconds: number): string {
  const minutes = Math.ceil(seconds / 60);
  return minutes === 1 ? 'in 1 minute' : `in ${minutes} minutes`;
}
