import { beforeEach, expect, it } from "vitest";
import { createUserWithCookie, prisma, resetDb } from "./helpers.js";
import { maintainStatsPartitions } from "../src/jobs/partitionMaintenance.js";

beforeEach(resetDb);

async function setupAccount() {
  const { userId } = await createUserWithCookie();
  return prisma.linkedAccount.create({ data: { userId, platform: "leetcode", username: "sample" } });
}

it("moves rows from the default partition and prunes a 30-day dashboard query", async () => {
  const account = await setupAccount();
  const dates = ["2025-08-15", "2025-09-15", "2025-10-02", "2025-11-15"];
  await prisma.dailyStat.createMany({
    data: dates.map((date) => ({ linkedAccountId: account.id, date: new Date(date), observedAt: new Date(date), rating: 1500 })),
  });
  for (const date of dates) {
    await prisma.$executeRaw`SELECT upsprint_ensure_month_partition('DailyStat', ${date}::date)`;
  }

  const explain = await prisma.$queryRaw<Array<{ "QUERY PLAN": string }>>`
    EXPLAIN (ANALYZE, BUFFERS, COSTS OFF)
    SELECT date, rating FROM "DailyStat"
    WHERE "linkedAccountId" = ${account.id} AND date >= '2025-09-15' AND date < '2025-10-15'
    ORDER BY date
  `;
  const plan = explain.map((r) => r["QUERY PLAN"]).join("\n");
  expect(plan).toContain("DailyStat_p202509");
  expect(plan).toContain("DailyStat_p202510");
  expect(plan).not.toMatch(/DailyStat_(?:p202508|p202511|default)/);
  expect(await prisma.dailyStat.count()).toBe(4);
});

it("pre-creates future partitions and expires only raw data older than the cutoff", async () => {
  const account = await setupAccount();
  await prisma.$executeRaw`SELECT upsprint_ensure_month_partition('RawPlatformArchive', '2026-05-01')`;
  await prisma.$executeRaw`SELECT upsprint_ensure_month_partition('RawPlatformArchive', '2026-06-01')`;
  await prisma.rawPlatformArchive.createMany({
    data: ["2026-05-15", "2026-06-01", "2026-06-20", "2026-07-01"].map((date) => ({
      linkedAccountId: account.id, capturedAt: new Date(date), payloadHash: "demo", payload: {},
    })),
  });
  await prisma.dailyStat.create({
    data: { linkedAccountId: account.id, date: new Date("2026-05-15"), observedAt: new Date("2026-05-15"), rating: 1000 },
  });

  const result = await maintainStatsPartitions(new Date("2026-07-10T00:00Z"));
  expect(result.droppedPartitions).toBeGreaterThanOrEqual(1);
  expect(result.removedBoundaryRows).toBe(1);
  expect(await prisma.rawPlatformArchive.count()).toBe(2);
  expect(await prisma.dailyStat.count()).toBe(1);
  const [tables] = await prisma.$queryRaw<Array<{ old: string | null; next: string | null }>>`
    SELECT to_regclass('public."RawPlatformArchive_p202605"')::text AS old,
           to_regclass('public."DailyStat_p202610"')::text AS next
  `;
  expect(tables.old).toBeNull();
  expect(tables.next).toContain("DailyStat_p202610");
});
