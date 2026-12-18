import prisma from "../config/db.js";
import logger from "../utils/logger.js";
import { accountsFresh, accountsTracked, dataFreshness, freshnessTargetSeconds, queueDepth } from "../utils/metrics.js";
import { getQueueCounts } from "./index.js";

/** Sample shared state in the worker so scraping does not block on Postgres or Redis. */
export function startWorkerMetricSampling() {
  let active: Promise<void> | undefined;
  const sample = () => {
    if (active) return;
    active = Promise.allSettled([
      (async () => {
        const counts = await getQueueCounts();
        for (const [queue, { waiting, prioritized, delayed, active, failed, paused }] of Object.entries(counts)) {
          for (const [state, value] of Object.entries({ waiting, prioritized, delayed, active, failed, paused })) {
            queueDepth.set({ queue, state }, Number(value));
          }
        }
      })(),
      (async () => {
        const latest = await prisma.linkedAccount.findFirst({
          where: { archivedAt: null, lastSyncedAt: { not: null } },
          orderBy: { lastSyncedAt: "desc" },
          select: { lastSyncedAt: true },
        });
        const timestamp = latest?.lastSyncedAt?.getTime();
        dataFreshness.set(timestamp === undefined ? Number.NaN : Math.max(0, (Date.now() - timestamp) / 1000));
      })(),
      (async () => {
        const [row] = await prisma.$queryRaw<Array<{ tracked: number; fresh: number }>>`
          SELECT count(*)::int AS tracked,
            count(*) FILTER (WHERE "lastSyncedAt" >= now() - make_interval(secs => ${freshnessTargetSeconds()}))::int AS fresh
          FROM "LinkedAccount" WHERE "archivedAt" IS NULL AND "lastSyncedAt" IS NOT NULL`;
        accountsTracked.set(row.tracked);
        // With nothing tracked there is nothing stale: report no data rather than a misleading 1 or 0.
        accountsFresh.set(row.tracked ? row.fresh / row.tracked : Number.NaN);
      })(),
    ]).then((results) => {
      if (results[0].status === "rejected") queueDepth.reset();
      if (results[1].status === "rejected") dataFreshness.set(Number.NaN);
      if (results[2].status === "rejected") { accountsFresh.set(Number.NaN); accountsTracked.set(Number.NaN); }
      for (const result of results) {
        if (result.status === "rejected") logger.warn("Worker metrics sampling failed", { error: result.reason });
      }
    }).finally(() => { active = undefined; });
  };
  const timer = setInterval(sample, 10_000);
  sample();
  return () => clearInterval(timer);
}
