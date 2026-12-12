import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { closeRedis } from "../src/config/redis.js";
import { cachedPage, invalidateLeaderboard } from "../src/leaderboard/cache.js";
import { flushRedis, redisUrl } from "./queues/helpers.js";

beforeEach(async () => {
  vi.stubEnv("REDIS_URL", redisUrl());
  await flushRedis();
});
afterEach(async () => {
  await closeRedis();
  vi.unstubAllEnvs();
});

describe("Redis leaderboard page cache", () => {
  it("coalesces misses and changes keys when the projection revision advances", async () => {
    const load = vi.fn(async () => ({ rows: [1, 2] }));
    const requests = Array.from({ length: 12 }, () => cachedPage("1:global:p1", load));
    expect(await Promise.all(requests)).toEqual(Array(12).fill({ rows: [1, 2] }));
    expect(load).toHaveBeenCalledTimes(1);
    await invalidateLeaderboard();
    await cachedPage("1:global:p1", load);
    await cachedPage("2:global:p1", load);
    expect(load).toHaveBeenCalledTimes(3);
  });

  it("bypasses existing cache entries when benchmark mode requests it", async () => {
    expect(await cachedPage("p1", async () => "old")).toBe("old");
    expect(await cachedPage("p1", async () => "new", true)).toBe("new");
    expect(await cachedPage("p1", async () => "new")).toBe("old");
  });
});
