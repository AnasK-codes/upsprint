import prisma from "../config/db.js";
import logger from "../utils/logger.js";
import { weekStartOf } from "../digest/service.js";
import { LEADERBOARD_QUEUE, SCHEDULER_QUEUE, getQueueConfig } from "./config.js";
import { getQueue } from "./index.js";
import { registerSchedules } from "./scheduler.js";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/**
 * Registering a schedule only plans its next run, so a run that fell due while no worker was up is lost.
 * That is normal on a host that sleeps when idle. At startup, queue each job whose last run is older than
 * its latest due time. A restart inside the same period finds the run recorded and adds nothing.
 */
export async function catchUpMissedRuns(now = Date.now()): Promise<string[]> {
  const cfg = getQueueConfig();
  const latest = (period: number, offset = 0) => Math.floor((now - offset) / period) * period + offset;
  const monday = Date.parse(`${weekStartOf(new Date(now))}T04:00:00Z`);
  const jobs = [
    { run: "snapshot", queue: SCHEDULER_QUEUE, job: "tick", due: latest(cfg.syncIntervalMs) },
    { run: "contest-sync", queue: SCHEDULER_QUEUE, job: "contest-sync", due: latest(6 * HOUR_MS, 5 * 60_000) },
    { run: "stats-partitions", queue: SCHEDULER_QUEUE, job: "maintain-stats-partitions", due: latest(DAY_MS, 2.25 * HOUR_MS) },
    // LEADERBOARD_CRON can move this one, so go by age rather than by a fixed hour.
    { run: "leaderboard", queue: LEADERBOARD_QUEUE, job: "rebuild", due: now - DAY_MS },
    // A weekly summary that is more than two days late is better skipped.
    { run: "digest-fanout", queue: SCHEDULER_QUEUE, job: "digest-fanout", due: now >= monday && now < monday + 2 * DAY_MS ? monday : null },
  ];
  const queued: string[] = [];
  for (const { run, queue, job, due } of jobs) {
    if (due === null) continue;
    // A run that is still going, or was cut off by a restart, does not count as done.
    const done = await prisma.jobRun.findFirst({ where: { jobName: run, status: "success", startedAt: { gte: new Date(due) } }, select: { id: true } });
    if (done) continue;
    await getQueue(queue).add(job, {}, { jobId: `catch-up-${job}-${Math.floor(due / HOUR_MS)}`, removeOnComplete: true, removeOnFail: true });
    queued.push(job);
  }
  if (queued.length) logger.info("Queued scheduled jobs missed while no worker was running", { jobs: queued });
  return queued;
}

/**
 * Schedules live only in Redis. One that restarts without persistence comes back empty, and nothing would
 * run again until the worker restarted. Returns true if the schedules were missing and have been put back.
 */
export async function restoreSchedules(): Promise<boolean> {
  if (await getQueue(SCHEDULER_QUEUE).getJobSchedulersCount()) return false;
  logger.warn("Schedules are missing from Redis, registering them again");
  await registerSchedules();
  await catchUpMissedRuns();
  // The Redis boards went with them. Reads use PostgreSQL until this has run.
  await getQueue(LEADERBOARD_QUEUE).add("rebuild", {}, { jobId: "redis-initial-reconcile", removeOnComplete: true, removeOnFail: true });
  return true;
}
