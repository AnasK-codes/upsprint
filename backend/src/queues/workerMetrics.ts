import prisma from "../config/db.js";
import logger from "../utils/logger.js";
import { dataFreshness, queueDepth } from "../utils/metrics.js";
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
    ]).then((results) => {
      if (results[0].status === "rejected") queueDepth.reset();
      if (results[1].status === "rejected") dataFreshness.set(Number.NaN);
      for (const result of results) {
        if (result.status === "rejected") logger.warn("Worker metrics sampling failed", { error: result.reason });
      }
    }).finally(() => { active = undefined; });
  };
  const timer = setInterval(sample, 10_000);
  sample();
  return () => clearInterval(timer);
}
