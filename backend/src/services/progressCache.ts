import { getConnectedRedis } from "../config/redis.js";
import logger from "../utils/logger.js";

/** Short backstop: percentiles also move when other users' scores change. */
const TTL_SECONDS = 120;
const revisionKey = (userId: number) => `progress:rev:${userId}`;

/** Bump this user's revision so every cached range and view is skipped from now on. */
export async function invalidateProgress(userId: number) {
  if (!process.env.REDIS_URL) return;
  try {
    await (await getConnectedRedis()).incr(revisionKey(userId));
  } catch (error) {
    logger.warn("Progress cache revision could not be refreshed", { userId, error });
  }
}

/** Cache per user, range and viewer kind. Falls back to the loader if Redis is unavailable. */
export async function cachedProgress<T>(userId: number, scope: string, load: () => Promise<T>): Promise<T> {
  if (!process.env.REDIS_URL) return load();
  let key: string;
  let redis: Awaited<ReturnType<typeof getConnectedRedis>>;
  try {
    redis = await getConnectedRedis();
    key = `progress:${userId}:${(await redis.get(revisionKey(userId))) ?? 0}:${scope}`;
    const hit = await redis.get(key);
    if (hit !== null) return JSON.parse(hit) as T;
  } catch {
    return load();
  }
  const value = await load();
  // A null result (hidden or unknown user) is cheap to recompute and must not outlive a privacy change.
  if (value !== null) await redis.set(key, JSON.stringify(value), "EX", TTL_SECONDS).catch(() => undefined);
  return value;
}
