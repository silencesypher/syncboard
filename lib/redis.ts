// One shared Redis connection for the whole process (API routes, rate limiting).
// Redis is OPTIONAL: without REDIS_URL the app still works as a single server.
import { createClient } from 'redis';

export type RedisClient = ReturnType<typeof createClient>;

declare global {
  // eslint-disable-next-line no-var
  var redisClient: Promise<RedisClient | null> | undefined;
}

/** A readable error message (connection errors can be an AggregateError with an empty message) */
function describe(error: unknown): string {
  const e = error as { message?: string; code?: string; errors?: { message?: string }[] };
  return e?.message || e?.errors?.[0]?.message || e?.code || String(error);
}

/**
 * Where Redis is, or undefined when it isn't configured.
 * Either REDIS_URL (redis://user:password@host:port), or REDIS_HOST + REDIS_PORT:
 * some hosts (Render's Blueprints) hand out the address as separate host and port.
 */
export function getRedisUrl(): string | undefined {
  if (process.env.REDIS_URL) return process.env.REDIS_URL;
  if (process.env.REDIS_HOST) return `redis://${process.env.REDIS_HOST}:${process.env.REDIS_PORT || 6379}`;
  return undefined;
}

/** Creates a client that is already connected. Throws if Redis can't be reached at all. */
export async function createRedisClient(name: string): Promise<RedisClient> {
  const url = getRedisUrl();
  let hasConnected = false;

  const client = createClient({
    url,
    // If Redis goes down, fail commands immediately instead of queueing them
    // (a queued command would make the request that needs it hang).
    disableOfflineQueue: true,
    socket: {
      // Called after every failed connection attempt; returns how long to wait, or an Error to give up.
      reconnectStrategy: (retries, cause) => {
        // Never connected: the address is probably wrong. Give up, so startup fails with a clear
        // message instead of retrying for ever. (The host only: the URL may contain a password.)
        if (!hasConnected) return new Error(`Could not connect to Redis at ${new URL(url ?? '').host}: ${describe(cause)}`);
        // Was connected before: a temporary outage. Keep retrying, waiting up to 5 s between attempts.
        return Math.min(retries * 200, 5000);
      },
    },
  });
  client.on('ready', () => (hasConnected = true));
  // Without an 'error' listener, a lost connection would crash the whole server.
  client.on('error', (error) => console.error(`[redis:${name}]`, describe(error)));

  await client.connect();
  return client;
}

/** The shared client, or null when Redis isn't configured or can't be reached. */
export function getRedis(): Promise<RedisClient | null> {
  if (!getRedisUrl()) return Promise.resolve(null);

  globalThis.redisClient ??= createRedisClient('app').catch((error) => {
    console.error('[redis] could not connect:', describe(error));
    globalThis.redisClient = undefined; // try again on the next call
    return null;
  });
  return globalThis.redisClient;
}

/** Rejects if `promise` takes longer than `ms`: a slow Redis must not make requests hang. */
export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`Redis did not answer within ${ms} ms`)), ms)),
  ]);
}
