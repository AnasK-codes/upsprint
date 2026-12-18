import type { Prisma } from "@prisma/client";
import { eligibleAccount } from "../leaderboard/eligibility.js";
import type { Metrics } from "./rules.js";

type Db = Prisma.TransactionClient;
export const MIN_BATCH = 10;

/** Everything is computed from verified, non-archived accounts, so unverified handles earn nothing. */
export async function computeMetrics(db: Db, userId: number): Promise<Metrics> {
  const [user, solved, contests, triple, batch] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { combinedStreak: true } }),
    db.$queryRaw<[{ total: bigint }]>`
      SELECT COALESCE(sum(s."problemsSolved"), 0) AS total
      FROM "LinkedAccount" a JOIN "PlatformStatsCurrent" s ON s."linkedAccountId" = a.id
      WHERE a."userId" = ${userId} AND ${eligibleAccount("a")}`,
    db.$queryRaw<Array<{ platform: string; contests: bigint; gain: bigint }>>`
      SELECT c.platform, count(*) AS contests,
        COALESCE(sum(c."newRating" - c."oldRating") FILTER (
          WHERE c.date >= now() - interval '30 days' AND c."oldRating" IS NOT NULL AND c."newRating" IS NOT NULL), 0) AS gain
      FROM "ContestResult" c JOIN "LinkedAccount" a ON a.id = c."linkedAccountId"
      WHERE a."userId" = ${userId} AND ${eligibleAccount("a")}
      GROUP BY c.platform`,
    db.$queryRaw<Array<{ platforms: bigint }>>`
      SELECT count(DISTINCT a.platform) AS platforms
      FROM "DailyActivity" d JOIN "LinkedAccount" a ON a.id = d."linkedAccountId"
      WHERE a."userId" = ${userId} AND ${eligibleAccount("a")} AND d.count > 0
      GROUP BY d.date ORDER BY platforms DESC LIMIT 1`,
    // Rank among visible, scored users of the same batch. A small batch makes "top 10" meaningless,
    // so the metric is unknown (no badge) until the batch has at least MIN_BATCH ranked users.
    db.$queryRaw<Array<{ rank: bigint; size: bigint }>>`
      SELECT 1 + (
          SELECT count(*) FROM "User" o JOIN "Leaderboard" t ON t."userId" = o.id
          WHERE o.batch = me.batch AND o."leaderboardVisibility" = 'GLOBAL_AND_GROUPS' AND round(t.score * 420) > round(mine.score * 420)
        ) AS rank,
        (SELECT count(*) FROM "User" o JOIN "Leaderboard" t ON t."userId" = o.id
          WHERE o.batch = me.batch AND o."leaderboardVisibility" = 'GLOBAL_AND_GROUPS') AS size
      FROM "User" me JOIN "Leaderboard" mine ON mine."userId" = me.id
      WHERE me.id = ${userId} AND me.batch IS NOT NULL AND me."leaderboardVisibility" = 'GLOBAL_AND_GROUPS'`,
  ]);
  const batchRank = batch[0] && Number(batch[0].size) >= MIN_BATCH ? Number(batch[0].rank) : null;
  return {
    streak: user?.combinedStreak ?? 0,
    solved: Number(solved[0]?.total ?? 0),
    contests: contests.reduce((total, row) => total + Number(row.contests), 0),
    ratingGain30d: contests.reduce((best, row) => Math.max(best, Number(row.gain)), 0),
    platformsInOneDay: Number(triple[0]?.platforms ?? 0),
    batchRank,
  };
}
