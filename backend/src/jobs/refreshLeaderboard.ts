import { eligibleAccount } from "../leaderboard/eligibility.js";
import { refreshActivityAfterAccountChange } from "./activityProjection.js";
import type { Prisma } from "@prisma/client";
import prisma from "../config/db.js";
import { currentStatsJoin } from "../services/platformStatsRead.js";
import { computeScore } from "../services/leaderboard.service.js";
import { CACHE_REVISION } from "../leaderboard/cache.js";
import { usesRedisLeaderboard } from "../leaderboard/boards.js";
import { projectLeaderboardUser } from "../leaderboard/projection.js";
import { publishBoardEvent } from "../leaderboard/events.js";
import { getConnectedRedis } from "../config/redis.js";
import { invalidateProgress } from "../services/progressCache.js";

export const PLATFORM_WEIGHTS: Record<string, number> = {
  codeforces: 0.6,
  leetcode: 0.8,
  codechef: 0.6,
};

/** Let independent user updates run concurrently while excluding durable reconciliation. */
export async function lockLeaderboard(tx: Prisma.TransactionClient, userId?: number) {
  if (userId === undefined || !usesRedisLeaderboard()) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(43214321)`;
    return;
  }
  await tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(43214321)`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(43214324, ${userId}::int)`;
}

export async function refreshLeaderboardScore(tx: Prisma.TransactionClient, userId: number) {
  const snapshots = await tx.$queryRaw<Array<{ rating: number | null; platform: string }>>`
    SELECT ps.rating, a.platform
    FROM "LinkedAccount" a
    ${currentStatsJoin}
    WHERE a."userId" = ${userId} AND ${eligibleAccount("a")} AND a.platform IN ('leetcode', 'codeforces', 'codechef')
    ORDER BY a.platform, ps.rating`;

  return snapshots.length === 0
    ? (await tx.leaderboard.deleteMany({ where: { userId } })).count
    : await tx.$executeRaw`
      INSERT INTO "Leaderboard" ("userId", score, rank, "updatedAt")
      VALUES (${userId}, ${snapshots.reduce((total, row) =>
          total + computeScore(row.platform, row.rating, PLATFORM_WEIGHTS[row.platform] ?? 1), 0)}, 0, CURRENT_TIMESTAMP)
      ON CONFLICT ("userId") DO UPDATE
      SET score = EXCLUDED.score, "updatedAt" = CURRENT_TIMESTAMP
      WHERE "Leaderboard".score IS DISTINCT FROM EXCLUDED.score`;
}

export async function refreshLeaderboardEntry(tx: Prisma.TransactionClient, userId: number, rerank = false) {
  const changed = await refreshLeaderboardScore(tx, userId);
  if (!usesRedisLeaderboard() && (changed || rerank)) await rerankLeaderboard(tx);
}

export async function rerankLeaderboard(tx: Prisma.TransactionClient) {
  await tx.$executeRaw`
    WITH ranks AS (
      SELECT l.id, ROW_NUMBER() OVER (ORDER BY round(l.score * 420) DESC, l."userId")::int AS rank
      FROM "Leaderboard" l JOIN "User" u ON u.id = l."userId"
      WHERE u."leaderboardVisibility" = 'GLOBAL_AND_GROUPS'
    )
    UPDATE "Leaderboard" l SET rank = COALESCE(r.rank, 0)
    FROM "Leaderboard" current LEFT JOIN ranks r ON current.id = r.id
    WHERE l.id = current.id AND l.rank IS DISTINCT FROM COALESCE(r.rank, 0)`;
}

export async function refreshUserLeaderboard(userId: number, projectionOnly = false) {
  if (!projectionOnly) await prisma.$transaction(async (tx) => {
    await lockLeaderboard(tx, userId);
    await refreshActivityAfterAccountChange(tx, userId);
    await refreshLeaderboardEntry(tx, userId, true);
  }, { timeout: 120_000, maxWait: 10_000 });
  await invalidateProgress(userId);
  if (!process.env.REDIS_URL) return;
  // A concurrent eligibility change replaces this marker and gets its own projection.
  const pending = await prisma.user.findUnique({ where: { id: userId }, select: { ownershipProjection: true } });
  const redis = await getConnectedRedis();
  if (usesRedisLeaderboard()) await projectLeaderboardUser(userId);
  if (pending?.ownershipProjection || !usesRedisLeaderboard()) {
    await redis.incr(CACHE_REVISION);
    if (pending?.ownershipProjection) {
      await prisma.user.updateMany({
        where: { id: userId, ownershipProjection: pending.ownershipProjection },
        data: { ownershipProjection: null },
      });
    }
    await publishBoardEvent(redis, { type: "refresh", family: "all" });
  }
  await publishBoardEvent(redis, { type: "account-refresh", family: `user:${userId}` });
}
