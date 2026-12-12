import type { AccountQueueTask } from "@prisma/client";
import prisma from "../config/db.js";
import { isPlatform } from "../platforms/index.js";
import logger from "../utils/logger.js";
import { getQueue } from "./index.js";
import { LEADERBOARD_QUEUE, syncQueueName } from "./config.js";

export async function publishAccountTask(task: AccountQueueTask): Promise<void> {
  const options = { jobId: `account-change-${task.id}`, priority: 1 };
  const requestId = task.requestId ?? undefined;
  if (task.accountId !== null && task.platform && isPlatform(task.platform)) {
    await getQueue(syncQueueName(task.platform)).add(
      "sync", { accountId: task.accountId, requestId }, options
    );
  } else {
    await getQueue(LEADERBOARD_QUEUE).add("refresh-user", { userId: task.userId, requestId }, options);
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
