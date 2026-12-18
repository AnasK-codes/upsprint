import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startWorkerMetricSampling } from "../src/queues/workerMetrics.js";
import { freshnessTargetSeconds, registry } from "../src/utils/metrics.js";
import { prisma, resetDb } from "./helpers.js";

beforeEach(resetDb);
afterEach(() => vi.unstubAllEnvs());

const HOUR = 3_600_000;
const sampled = async () => {
  const stop = startWorkerMetricSampling();
  await new Promise((resolve) => setTimeout(resolve, 400));
  stop();
  const read = async (name: string) => Number((await registry.getSingleMetricAsString(name)).split("\n").find((line) => line.startsWith(name))?.split(" ")[1]);
  return { ratio: await read("upsprint_accounts_fresh_ratio"), tracked: await read("upsprint_accounts_tracked") };
};

async function account(userId: number, handle: string, lastSyncedAt: Date | null, extra: { archived?: boolean } = {}) {
  return prisma.linkedAccount.create({ data: { userId, platform: "leetcode", username: handle, lastSyncedAt, archivedAt: extra.archived ? new Date() : null } });
}

describe("freshness SLI", () => {
  it("defaults the target to twice the sync interval and honours an override", () => {
    expect(freshnessTargetSeconds()).toBe(12 * 3600);
    vi.stubEnv("SYNC_INTERVAL_HOURS", "1");
    expect(freshnessTargetSeconds()).toBe(2 * 3600);
    vi.stubEnv("FRESHNESS_TARGET_HOURS", "3");
    expect(freshnessTargetSeconds()).toBe(3 * 3600);
  });

  it("is the share of synced accounts within the target, leaving out never-synced and archived ones", async () => {
    const user = await prisma.user.create({ data: { email: "f@example.test" } });
    await account(user.id, "fresh1", new Date(Date.now() - 1 * HOUR));
    await account(user.id, "fresh2", new Date(Date.now() - 11 * HOUR));
    await account(user.id, "fresh3", new Date(Date.now() - 2 * HOUR));
    await account(user.id, "stale", new Date(Date.now() - 13 * HOUR));
    await account(user.id, "never", null);
    await account(user.id, "gone", new Date(Date.now() - 50 * HOUR), { archived: true });
    expect(await sampled()).toEqual({ ratio: 0.75, tracked: 4 });
  });

  it("reports no data, not a perfect score, when nothing has synced", async () => {
    const user = await prisma.user.create({ data: { email: "f@example.test" } });
    await account(user.id, "never", null);
    const result = await sampled();
    expect(result.tracked).toBe(0);
    expect(result.ratio).toBeNaN();
  });
});
