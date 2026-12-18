import type { AccountQueueTask, Prisma } from "@prisma/client";
import prisma from "../config/db.js";
import { backboneEnabled, emitEvent } from "../events/outbox.js";
import { isPlatform } from "../platforms/index.js";
import { withTraceData } from "../telemetry/trace.js";
import { getContext } from "../utils/requestContext.js";
import logger from "../utils/logger.js";
import { getQueue } from "./index.js";
import { LEADERBOARD_QUEUE, syncQueueName } from "./config.js";

/**
 * Ask for the user's boards to be re-projected. With the event backbone on this is an
 * outbox event handled by the leaderboard-updater consumer; otherwise a BullMQ task.
 */
export async function queueLeaderboardProjection(tx: Prisma.TransactionClient, userId: number, reason = "projection") {
  if (backboneEnabled()) { await emitEvent(tx, "stats.changed", userId, { reason }); return; }
  if (!process.env.REDIS_URL) return;
  return tx.accountQueueTask.create({ data: { userId, requestId: getContext()?.requestId, projectionOnly: true } });
}

export async function publishSoon(task: AccountQueueTask) {
  if (!process.env.REDIS_URL) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      publishAccountTask(task),
      new Promise<void>((resolve) => { timer = setTimeout(resolve, 100); }),
    ]);
  } catch (error) {
    logger.warn("Immediate account task publication failed", { taskId: task.id, error });
  } finally {
    clearTimeout(timer);
  }
}

export async function publishAccountTask(task: AccountQueueTask): Promise<void> {
  const options = { jobId: `account-change-${task.id}`, priority: 1 };
  const requestId = task.requestId ?? undefined;
  if (task.accountId !== null && task.platform && isPlatform(task.platform)) {
    await getQueue(syncQueueName(task.platform)).add(
      "sync", withTraceData({ accountId: task.accountId, requestId }), options
    );
  } else {
    await getQueue(LEADERBOARD_QUEUE).add("refresh-user", withTraceData({ userId: task.userId, requestId, projectionOnly: task.projectionOnly }), options);
  }
  await prisma.accountQueueTask.deleteMany({ where: { id: task.id } });
}

/** Worker-owned recovery of committed tasks whose immediate publication did not finish. */
export function startAccountTaskDispatcher() {
  let active: Promise<void> | undefined;
  const tick = () => {
    if (active) return;
    active = (async () => {
      const tasks = await prisma.accountQueueTask.findMany({ orderBy: { id: "asc" }, take: 100 });
      await Promise.all(tasks.map(publishAccountTask));
    })().catch((error) => { logger.warn("Account task publication failed", { error }); })
      .finally(() => { active = undefined; });
  };
  const timer = setInterval(tick, 2_000);
  tick();
  return async () => {
    clearInterval(timer);
    await active;
  };
}
