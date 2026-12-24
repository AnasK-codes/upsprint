import fs from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { importBackend } from "../lib/backend-env.mjs";

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

export async function measureProjection(prisma, projectUser, queueProjection, publishTask, apiBase) {
  const users = await prisma.leaderboard.findMany({
    where: { user: { leaderboardVisibility: "GLOBAL_AND_GROUPS" } },
    orderBy: { userId: "asc" }, select: { userId: true, score: true, updatedAt: true }, take: 3,
  });
  if (users.length < 3) throw new Error("The benchmark needs three visible leaderboard users");

  async function readRank(userId) {
    const response = await fetch(new URL(`/leaderboard/user/${userId}`, apiBase), { signal: AbortSignal.timeout(3_000) });
    if (!response.ok) throw new Error(`Rank endpoint returned ${response.status}`);
    return response.json();
  }

  const runs = [];
  for (const { userId, score, updatedAt } of users) {
    const before = await readRank(userId);
    if (before.score !== score) throw new Error("The active board is out of date before the timing run");
    try {
      // Compare with what the database stored, which can differ from the JS sum in the last digit.
      const bumped = await prisma.leaderboard.update({ where: { userId }, data: { score: score + 1 } });
      const updateStart = performance.now();
      await projectUser(userId);
      const m8UserMs = performance.now() - updateStart;
      if ((await readRank(userId)).score !== bumped.score) throw new Error("Redis did not serve the incremental score");

      const { stored, task } = await prisma.$transaction(async (tx) => {
        const row = await tx.leaderboard.update({ where: { userId }, data: { score: score + 2 } });
        return { stored: row.score, task: await queueProjection(tx, userId) };
      });
      if (!task) throw new Error("Redis is required to queue a leaderboard projection");
      const committedAt = performance.now();
      await publishTask(task);
      for (;;) {
        const row = await readRank(userId);
        if (row.score === stored) break;
        if (performance.now() - committedAt > 15_000) throw new Error("Leaderboard update was not visible after 15 seconds");
        await delay(25);
      }
      runs.push({ userId, m8UserMs, m11VisibleMs: performance.now() - committedAt });
    } finally {
      await prisma.leaderboard.update({ where: { userId }, data: { score, updatedAt } });
      await projectUser(userId);
    }
  }
  return {
    runs,
    m8UserMedianMs: median(runs.map((run) => run.m8UserMs)),
    m11MedianMs: median(runs.map((run) => run.m11VisibleMs)),
    m11MaxMs: Math.max(...runs.map((run) => run.m11VisibleMs)),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.env.LEADERBOARD_BACKEND !== "redis" || !process.env.REDIS_URL) {
    throw new Error("Start the API and worker with the Redis leaderboard backend before measuring");
  }
  const { default: prisma, closeDb } = await importBackend("config/db.js");
  const { closeRedis } = await importBackend("config/redis.js");
  const { closeQueues } = await importBackend("queues/index.js");
  const { projectLeaderboardUser } = await importBackend("leaderboard/projection.js");
  const { redisLeaderboardStore } = await importBackend("leaderboard/redisStore.js");
  const { queueLeaderboardProjection, publishAccountTask } = await importBackend("queues/accountTasks.js");
  try {
    if (!await redisLeaderboardStore()) throw new Error("No verified active Redis leaderboard");
    const out = process.argv[2] ?? "phase4-projection.json";
    const result = await measureProjection(prisma, projectLeaderboardUser, queueLeaderboardProjection, publishAccountTask,
      process.env.API_BASE ?? "http://localhost:4000");
    await fs.writeFile(out, JSON.stringify(result, null, 2) + "\n");
    console.log(JSON.stringify(result));
  } finally {
    await Promise.all([closeDb(), closeRedis(), closeQueues()]);
  }
}
