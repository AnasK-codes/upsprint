import { createHash, randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import type { Request, Response } from "express";
import type { Redis } from "ioredis";
import { Counter, Gauge } from "prom-client";
import { getConnectedRedis } from "../config/redis.js";
import { registry } from "../utils/metrics.js";
import logger from "../utils/logger.js";

export const CACHE_REVISION = "lb:revision";
const hits = new Counter({
  name: "upsprint_leaderboard_cache_requests_total",
  help: "Leaderboard cache requests by outcome. Hit ratio is hits divided by hits plus misses.",
  labelNames: ["outcome"] as const,
  registers: [registry],
});
new Gauge({
  name: "upsprint_leaderboard_cache_hit_ratio",
  help: "Fraction of successful Redis page cache lookups served from cache on this replica",
  registers: [registry],
  async collect() {
    const { values } = await hits.get();
    const hit = values.find((value) => value.labels.outcome === "hit")?.value ?? 0;
    const miss = values.find((value) => value.labels.outcome === "miss")?.value ?? 0;
    this.set(hit + miss ? hit / (hit + miss) : 0);
  },
});
const hash = (value: string) => createHash("sha256").update(value).digest("base64url");
const unlock = "if redis.call('GET',KEYS[1]) == ARGV[1] then return redis.call('DEL',KEYS[1]) end return 0";

export async function invalidateLeaderboard() {
  if (!process.env.REDIS_URL) return;
  try {
    await (await getConnectedRedis()).incr(CACHE_REVISION);
  } catch (error) {
    logger.warn("Leaderboard cache revision could not be refreshed", { error });
  }
}

export async function cachedPage<T>(scope: string, load: () => Promise<T>, bypass = false) {
  if (bypass || !process.env.REDIS_URL) return load();
  let redis: Redis;
  let key: string;
  let lock: string;
  let locked = false;
  const token = randomUUID();
  try {
    redis = await getConnectedRedis();
    const revision = await redis.get(CACHE_REVISION);
    key = `lb:page:${revision ?? 0}:${hash(scope)}`;
    lock = `${key}:lock`;
    for (let attempt = 0; attempt < 10; attempt++) {
      const value = await redis.get(key);
      if (value !== null) {
        hits.inc({ outcome: "hit" });
        return JSON.parse(value) as T;
      }
      locked = await redis.set(lock, token, "PX", 4_000, "NX") === "OK";
      if (locked) break;
      await sleep(30 + Math.random() * 20);
    }
  } catch {
    hits.inc({ outcome: "error" });
    return load();
  }
  hits.inc({ outcome: "miss" });
  try {
    const value = await load();
    if (locked) await redis.set(key, JSON.stringify(value), "EX", 12 + Math.floor(Math.random() * 4)).catch(() => undefined);
    return value;
  } finally {
    if (locked) await redis.eval(unlock, 1, lock, token).catch(() => undefined);
  }
}

export function bypassCache(req: Request) {
  return process.env.BENCH_BYPASS_CACHE === "true" && req.get("X-Bench-Cache") === "bypass";
}

export function sendLeaderboard(req: Request, res: Response, body: unknown, isPrivate = false) {
  if (isPrivate || bypassCache(req)) {
    res.set("Cache-Control", "private, no-store");
    return res.json(body);
  }
  const json = JSON.stringify(body);
  res.set({
    "Cache-Control": "public, max-age=0, s-maxage=5, stale-while-revalidate=5",
    ETag: `"${hash(json)}"`,
  });
  if (req.fresh) return res.status(304).end();
  return res.type("json").send(json);
}
