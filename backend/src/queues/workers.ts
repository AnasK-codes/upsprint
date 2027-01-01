import { runContestSync } from "../contests/sync.js";
import { runNotifyTick } from "../notifications/tick.js";
import { processDigestJob, runDigestFanout } from "../digest/service.js";
import { publishAccountStatus } from "../leaderboard/events.js";
import { UnrecoverableError, Worker, type Job } from "bullmq";
import prisma from "../config/db.js";
import { jobDuration, jobOutcomes } from "../utils/metrics.js";
import { SpanKind } from "@opentelemetry/api";
import { contextFrom, withSpan } from "../telemetry/trace.js";
import { withJobContext } from "../utils/requestContext.js";
import { getConnectedRedis } from "../config/redis.js";
import logger from "../utils/logger.js";
import { PLATFORM_NAMES, type PlatformName } from "../platforms/index.js";
import { BACKOFF_TYPE, computeBackoff } from "./backoff.js";
import { CircuitBreaker } from "./circuitBreaker.js";
import {
  DIGEST_QUEUE,
  LEADERBOARD_QUEUE,
  SCHEDULER_QUEUE,
  getQueueConfig,
  platformConfig,
  syncQueueName,
} from "./config.js";
import { bullConnection } from "./connection.js";
import { isPermanentError } from "./errors.js";
import { getQueue } from "./index.js";
import {
  processCodeforcesBatch,
  processLeaderboardJob,
  processSyncJob,
  type ProcessResult,
} from "./processors.js";
import { runPartitionMaintenance } from "../jobs/partitionMaintenance.js";
import { runSchedulerTick } from "./scheduler.js";

const breakerKey = (p: PlatformName) => `upsprint:breaker:open:${p}`;

function jobContext(job: Job | undefined, queue: string) {
  return { jobId: job?.id, queue, requestId: job?.data?.requestId };
}

export function observedJob<T>(job: Job, platform: string, run: () => Promise<T>) {
  return withJobContext(jobContext(job, job.queueName), async () => {
    const finish = jobDuration.startTimer({ queue: job.queueName, platform });
    try {
      return await withSpan(`job ${job.queueName} ${job.name}`, {
        kind: SpanKind.CONSUMER, parent: contextFrom(job.data?._trace),
        attributes: { "messaging.system": "bullmq", "messaging.destination.name": job.queueName, "messaging.message.id": job.id ?? "", "job.attempt": job.attemptsMade + 1 },
      }, run);
    } finally {
      finish();
    }
  });
}

function attachLogging(worker: Worker, platform = "none") {
  worker.on("error", (error) => logger.error("Queue worker error", { queue: worker.name, error }));
  worker.on("completed", () => jobOutcomes.inc({ queue: worker.name, platform, outcome: "completed" }));
  worker.on("failed", (job, error) => {
    const final = error.name === "UnrecoverableError" || Boolean(job && job.attemptsMade >= (job.opts.attempts ?? 1));
    if (final) jobOutcomes.inc({ queue: worker.name, platform, outcome: "failed" });
    withJobContext(jobContext(job, worker.name), () => {
      logger[final ? "error" : "warn"]("Queue job failed", { attempt: job?.attemptsMade, final, error });
    });
  });
}

/**
 * Sync worker for one platform. Its queue gives it an isolated rate limiter,
 * concurrency and pause switch. Wraps the processor with the circuit breaker:
 * transient failures count against the platform, permanent ones (unknown user)
 * skip retries and are ignored by the breaker.
 */
export function createSyncWorker(platform: PlatformName): { worker: Worker; breaker: CircuitBreaker } {
  const cfg = getQueueConfig();
  const pc = platformConfig(platform);
  const queue = getQueue(syncQueueName(platform));

  const breaker = new CircuitBreaker(
    cfg.breaker,
    async (cooldownMs) => {
      logger.error(`[${platform}] circuit OPEN, pausing queue`, { cooldownMs });
      await queue.pause();
      // Marker so a restarted worker can tell a breaker pause from an operator pause.
      await (await getConnectedRedis()).set(breakerKey(platform), "1", "PX", cooldownMs);
    },
    async () => {
      logger.warn(`[${platform}] circuit cooldown over, resuming queue`);
      await queue.resume();
    }
  );

  const run = (job: Job): Promise<ProcessResult> =>
    platform === "codeforces" && job.name === "sync-batch"
      ? processCodeforcesBatch(job)
      : processSyncJob(job);

  const worker = new Worker(
    syncQueueName(platform),
    (job) => observedJob(job, platform, async () => {
      const attemptStartedAt = new Date();
      try {
        const result = await run(job);
        if (!result.neutral) breaker.record(true);
        return result;
      } catch (error) {
        const permanent = isPermanentError(error);
        // A Codeforces batch carries many accounts; every other sync job carries one.
        const ids: number[] = job.data.accountIds ?? (job.data.accountId === undefined ? [] : [job.data.accountId]);
        if (ids.length && (permanent || job.attemptsMade + 1 >= (job.opts.attempts ?? 1))) {
          const failed = await prisma.linkedAccount.updateManyAndReturn({
            where: {
              id: { in: ids },
              archivedAt: null,
              OR: [{ lastSyncedAt: null }, { lastSyncedAt: { lte: attemptStartedAt } }],
            },
            data: {
              syncStatus: "FAILED",
              lastError: permanent ? "Platform account not found." : "Platform sync failed. The next scheduled sync will retry.",
            },
            select: { id: true, userId: true },
          });
          for (const account of failed) await publishAccountStatus(account.userId, account.id, "FAILED");
        }
        if (permanent) {
          throw new UnrecoverableError(error instanceof Error ? error.message : String(error));
        }
        breaker.record(false);
        throw error;
      }
    }),
    {
      connection: bullConnection(),
      concurrency: pc.concurrency,
      limiter: { max: pc.rateMax, duration: pc.rateDurationMs },
      settings: {
        backoffStrategy: (attemptsMade, type) =>
          type === BACKOFF_TYPE ? computeBackoff(attemptsMade, cfg.backoffBaseMs, cfg.backoffMaxMs) : 0,
      },
    }
  );
  attachLogging(worker, platform);
  return { worker, breaker };
}

/** After a crash during a breaker cooldown the queue would stay paused forever. */
export async function reconcileBreakerPauses(): Promise<void> {
  for (const platform of PLATFORM_NAMES) {
    const queue = getQueue(syncQueueName(platform));
    if (await queue.isPaused()) {
      const remainingMs = await (await getConnectedRedis()).pttl(breakerKey(platform));
      if (remainingMs > 0) {
        // The process that opened the breaker is gone, so its timer is too. Finish the cooldown here.
        const resume = () => queue.resume().catch((error) => {
          logger.error(`[${platform}] could not resume queue, retrying`, { error });
          setTimeout(resume, 5_000).unref();
        });
        setTimeout(resume, remainingMs).unref();
      } else {
        logger.warn(`[${platform}] queue was paused without an active breaker, resuming`);
        await queue.resume();
      }
    }
  }
}

export interface WorkerHandle {
  close(): Promise<void>;
}

/** Starts every worker: per-platform sync, leaderboard, and the scheduler tick. */
export function startWorkers(): WorkerHandle {
  const syncs = PLATFORM_NAMES.map((p) => createSyncWorker(p));

  const cfg = getQueueConfig();
  const leaderboard = new Worker(LEADERBOARD_QUEUE, (job) =>
    observedJob(job, "none", () => processLeaderboardJob(job)), {
    connection: bullConnection(),
    concurrency: 1,
    settings: {
      backoffStrategy: (attemptsMade, type) =>
        type === BACKOFF_TYPE ? computeBackoff(attemptsMade, cfg.backoffBaseMs, cfg.backoffMaxMs) : 0,
    },
  });
  const scheduler = new Worker(SCHEDULER_QUEUE, (job) =>
    observedJob(job, "none", async () => {
      if (job.name === "maintain-stats-partitions") return runPartitionMaintenance();
      if (job.name === "contest-sync") return runContestSync();
      if (job.name === "notify-tick") return runNotifyTick();
      if (job.name === "digest-fanout") return runDigestFanout();
      return runSchedulerTick();
    }), {
    connection: bullConnection(),
    concurrency: 1,
    settings: {
      backoffStrategy: (attemptsMade, type) =>
        type === BACKOFF_TYPE ? computeBackoff(attemptsMade, cfg.backoffBaseMs, cfg.backoffMaxMs) : 0,
    },
  });
  const digest = new Worker(DIGEST_QUEUE, (job) => observedJob(job, "none", () => processDigestJob(job.data)), {
    connection: bullConnection(),
    concurrency: 2,
    settings: {
      backoffStrategy: (attemptsMade, type) =>
        type === BACKOFF_TYPE ? computeBackoff(attemptsMade, cfg.backoffBaseMs, cfg.backoffMaxMs) : 0,
    },
  });
  attachLogging(leaderboard);
  attachLogging(scheduler);
  attachLogging(digest);

  const workers = [...syncs.map((s) => s.worker), leaderboard, scheduler, digest];
  return {
    async close() {
      syncs.forEach((s) => s.breaker.dispose());
      // Waits for in-flight jobs to finish.
      await Promise.all(workers.map((w) => w.close()));
    },
  };
}
