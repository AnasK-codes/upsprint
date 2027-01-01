import prisma from "../config/db.js";
import { invalidateLeaderboard } from "../leaderboard/cache.js";
import { reconcileRedisLeaderboard } from "../leaderboard/projection.js";
import logger from "../utils/logger.js";
import { recordJobRun } from "./jobRun.js";
import { expireStreaks } from "./activityProjection.js";
import { leaderboardRebuild } from "../utils/metrics.js";
import { currentStatsJoin } from "../services/platformStatsRead.js";
import { eligibleAccount } from "../leaderboard/eligibility.js";
import { lockLeaderboard, rerankLeaderboard, refreshUserLeaderboard } from "./refreshLeaderboard.js";

/** Repair changed durable scores, then publish a fully verified Redis version. */
export async function rebuildLeaderboard() {
  return recordJobRun("leaderboard", async () => {
    const start = Date.now();
    leaderboardRebuild.runs.inc();
    try {
      await expireStreaks();
      const { totalUsers, snapshots } = await prisma.$transaction(async (tx) => {
        await lockLeaderboard(tx);
        const [counts] = await tx.$queryRaw<{ totalUsers: number; snapshots: number }[]>`
          WITH latest AS MATERIALIZED (
            SELECT a."userId", a.platform, ps.rating FROM "LinkedAccount" a ${currentStatsJoin} WHERE ${eligibleAccount("a")} AND a.platform IN ('leetcode', 'codeforces', 'codechef')
          ), scores AS MATERIALIZED (
            SELECT "userId",
              sum(CASE platform
                WHEN 'codeforces' THEN LEAST(1::float8, COALESCE(rating, 0) / 4000::float8) * 0.6 * 1000
                WHEN 'codechef' THEN LEAST(1::float8, COALESCE(rating, 0) / 3500::float8) * 0.6 * 1000
                WHEN 'leetcode' THEN LEAST(1::float8, COALESCE(rating, 0) / 3000::float8) * 0.8 * 1000
                ELSE LEAST(1::float8, COALESCE(rating, 0) / 3000::float8) * 1000
              END ORDER BY platform, rating) AS score
            FROM latest GROUP BY "userId"
          ), upserted AS (
            INSERT INTO "Leaderboard" ("userId", score, rank, "updatedAt")
            SELECT "userId", score, 0, CURRENT_TIMESTAMP FROM scores
            ON CONFLICT ("userId") DO UPDATE SET score = EXCLUDED.score, "updatedAt" = CURRENT_TIMESTAMP
            WHERE "Leaderboard".score IS DISTINCT FROM EXCLUDED.score
          ), removed AS (
            DELETE FROM "Leaderboard" l WHERE NOT EXISTS (SELECT 1 FROM scores s WHERE s."userId" = l."userId")
          )
          SELECT (SELECT count(*)::int FROM scores) AS "totalUsers",
            (SELECT count(*)::int FROM latest) AS snapshots
        `;
        await rerankLeaderboard(tx);
        return counts;
      }, { timeout: 120_000, maxWait: 10_000 });
      const reconcileStarted = performance.now();
      const reconcile = await reconcileRedisLeaderboard();
      const reconcileMs = reconcile.version ? performance.now() - reconcileStarted : null;
      await invalidateLeaderboard();
      // Repair markers left by failed projection jobs, including SQL cache invalidation.
      if (process.env.REDIS_URL) {
        let cursor = 0;
        for (;;) {
          const pending = await prisma.user.findMany({
            where: { id: { gt: cursor }, ownershipProjection: { not: null } },
            select: { id: true }, orderBy: { id: "asc" }, take: 100,
          });
          if (!pending.length) break;
          for (const { id } of pending) await refreshUserLeaderboard(id, true);
          cursor = pending[pending.length - 1].id;
        }
      }

      const durationMs = Date.now() - start;
      leaderboardRebuild.snapshots.inc(snapshots);
      leaderboardRebuild.lastDuration.set(durationMs / 1000);
      leaderboardRebuild.users.set(totalUsers);
      logger.info("leaderboard.rebuild complete", { totalUsers, snapshots, durationMs, reconcile });
      return { totalUsers, snapshots, durationMs, reconcile, reconcileMs };
    } catch (error) {
      logger.error("leaderboard.rebuild failed", { error, durationMs: Date.now() - start });
      leaderboardRebuild.lastFailure.set(Date.now() / 1000);
      throw error;
    }
  }, (result) => `${result.totalUsers} users ranked`);
}
