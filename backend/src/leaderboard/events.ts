import type { Redis } from "ioredis";
import { getConnectedRedis } from "../config/redis.js";
import logger from "../utils/logger.js";

export const EVENT_STREAM = "lb:verified:events";
export const EVENT_CHANNEL = "lb:verified:event:";
export type BoardEvent =
  | { type: "rank"; family: string; userId: number; name: string | null; changes: Record<string, { before: number | null; after: number | null }> }
  | { type: "refresh"; family: "all" }
  | { type: "account-refresh"; family: `user:${number}` }
  | { type: "account"; family: `user:${number}`; accountId: number; status: "OK" | "FAILED" };

const appendAndPublish = `
  local id = redis.call('XADD', KEYS[1], 'MAXLEN', '~', '5000', '*', 'data', ARGV[2])
  redis.call('PUBLISH', ARGV[1], cjson.encode({id = id, event = cjson.decode(ARGV[2])}))
  return id
`;

export async function publishBoardEvent(redis: Redis, event: BoardEvent) {
  // Preserve stream ID order across concurrent publishers.
  await redis.eval(appendAndPublish, 1, EVENT_STREAM, EVENT_CHANNEL + event.family, JSON.stringify(event));
}

export async function publishAccountStatus(userId: number, accountId: number, status: "OK" | "FAILED") {
  if (!process.env.REDIS_URL) return;
  try {
    await publishBoardEvent(await getConnectedRedis(), { type: "account", family: `user:${userId}`, accountId, status });
  } catch (error) {
    logger.warn("Account event publication failed", { accountId, error });
  }
}
