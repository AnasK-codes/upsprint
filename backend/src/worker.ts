import { shutdownTelemetry } from "./telemetry/register.js";
import http from "node:http";
import express from "express";
import { requireMetricsToken } from "./middleware/metrics.middleware.js";
import { registry } from "./utils/metrics.js";
import { startWorkerMetricSampling } from "./queues/workerMetrics.js";
import { closeDb } from "./config/db.js";
import { closeRedis } from "./config/redis.js";
import { startAccountTaskDispatcher } from "./queues/accountTasks.js";
import { usesRedisLeaderboard } from "./leaderboard/boards.js";
import { redisLeaderboardStore } from "./leaderboard/redisStore.js";
import { LEADERBOARD_QUEUE } from "./queues/config.js";
import { closeQueues, getQueue } from "./queues/index.js";
import { registerSchedules } from "./queues/scheduler.js";
import { reconcileBreakerPauses, startWorkers } from "./queues/workers.js";
import { startEventBackbone } from "./events/runtime.js";
import logger from "./utils/logger.js";
import { withRetry } from "./utils/retry.js";
import { catchUpMissedRuns, restoreSchedules } from "./queues/catchUp.js";
import { useWorkerTimeouts } from "./queues/connection.js";

for (const key of ["DATABASE_URL", "REDIS_URL"]) {
  if (!process.env[key]) {
    logger.error(`Missing required environment variable: ${key}`);
    process.exit(1);
  }
}

const SHUTDOWN_TIMEOUT_MS = Number(process.env.SHUTDOWN_TIMEOUT_MS) || 30_000;
const HEALTH_PORT = Number(process.env.WORKER_HEALTH_PORT) || 4001;

useWorkerTimeouts();
await withRetry("resume paused queues", reconcileBreakerPauses);
const handle = startWorkers();
let scheduleCheck: NodeJS.Timeout | undefined;
if (process.env.BENCH_WORKER_NO_SCHEDULE !== "true") {
  await withRetry("register schedules", registerSchedules);
  await withRetry("catch up missed runs", () => catchUpMissedRuns());
  scheduleCheck = setInterval(() => {
    restoreSchedules().catch((error) => logger.warn("Schedule check failed", { error }));
  }, 5 * 60_000);
}
if (usesRedisLeaderboard() && !await withRetry("check the leaderboard", redisLeaderboardStore)) {
  await getQueue(LEADERBOARD_QUEUE).add("rebuild", {}, {
    jobId: "redis-initial-reconcile", removeOnComplete: true, removeOnFail: true,
  });
}
const stopAccountTasks = startAccountTaskDispatcher();
const stopEvents = await startEventBackbone();
logger.info("Worker started");

const stopMetricSampling = startWorkerMetricSampling();
const endpoints = express();
endpoints.get("/healthz", (_req, res) => res.json({ status: "ok" }));
endpoints.get("/metrics", requireMetricsToken, async (_req, res) => {
  res.setHeader("Content-Type", registry.contentType);
  res.send(await registry.metrics());
});
const health = http.createServer(endpoints).listen(HEALTH_PORT);

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`${signal} received, shutting down worker`);
  const force = setTimeout(() => {
    logger.error("Worker shutdown timed out, forcing exit");
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  force.unref();
  try {
    health.close();
    clearInterval(scheduleCheck);
    stopMetricSampling();
    await stopAccountTasks();
    await stopEvents();
    await handle.close(); // let active jobs finish
    await closeQueues();
    await Promise.all([closeDb(), closeRedis()]);
    logger.info("Worker shutdown complete");
    await shutdownTelemetry();
    process.exit(0);
  } catch (err) {
    logger.error("Error during worker shutdown", { error: err });
    process.exit(1);
  }
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
