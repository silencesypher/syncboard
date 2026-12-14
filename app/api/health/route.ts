import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getRedis, getRedisUrl, withTimeout } from '@/lib/redis';

// Always run on request: a cached "ok" would hide an outage
export const dynamic = 'force-dynamic';

type Check = 'ok' | 'error' | 'disabled';

/**
 * GET /api/health — for the hosting platform and Docker, not for people.
 * The platform uses it to decide whether a new version may receive traffic, and to
 * restart the app if it stops answering. It reveals nothing secret and needs no login.
 *
 *   database down -> 503: the app can't do anything useful, take it out of rotation
 *   Redis down    -> 200, status "degraded": the app still works (rate limiting is off and
 *                    live updates only reach people on the same server). Answering 503 would
 *                    make the platform restart or stop EVERY instance over a partial outage.
 */
export async function GET() {
  const [database, redis] = await Promise.all([checkDatabase(), checkRedis()]);
  const status = database !== 'ok' ? 'error' : redis === 'error' ? 'degraded' : 'ok';

  return NextResponse.json(
    { status, database, redis },
    { status: status === 'error' ? 503 : 200, headers: { 'Cache-Control': 'no-store' } }
  );
}

async function checkDatabase(): Promise<Check> {
  try {
    await withTimeout(prisma.$queryRaw`SELECT 1`, 2000);
    return 'ok';
  } catch {
    return 'error';
  }
}

async function checkRedis(): Promise<Check> {
  if (!getRedisUrl()) return 'disabled';
  try {
    const redis = await getRedis();
    if (!redis?.isReady) return 'error';
    await withTimeout(redis.ping(), 1000);
    return 'ok';
  } catch {
    return 'error';
  }
}
