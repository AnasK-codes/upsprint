import prisma from "../config/db.js";
import {
  fetchLatestSnapshotsWithAccountUser,
  computeScore,
} from "../services/leaderboard.service.js";
import { invalidateLeaderboard } from "../utils/cache.js";
import logger from "../utils/logger.js";
import { competitionRanks } from "../utils/ranking.js";
import { recordJobRun } from "./jobRun.js";
import { leaderboardRebuild } from "../utils/metrics.js";

import { lockLeaderboard, PLATFORM_WEIGHTS } from "./refreshLeaderboard.js";

/**
 * Rebuilds the Global Leaderboard.
 * 
 * Strategy:
 * 1. Fetch latest snapshots for all users across all platforms (optimized single query).
 * 2. Aggregate scores in-memory:
 *    - Score = (NormalizedRating * PlatformWeight * 1000)
 *    - Users can have multiple platforms; scores are summed (or averaged, based on specific logic).
 * 3. Sort users by total score descending.
 * 4. Atomic Replace:
 *    - We first DELETE all entries to remove stale users (e.g. those who disconnected accounts).
 *    - Then we BULK INSERT the represented rankings.
 * 
 * This ensures the leaderboard is always consistent with the latest snapshot data.
 * @returns Stats about the rebuild (users ranked, duration).
 */
export async function rebuildLeaderboard() {
  return recordJobRun(
    "leaderboard",
    () => rebuildLeaderboardInner(),
    (r) => `${r.totalUsers} users ranked`
  );
}

async function rebuildLeaderboardInner() {
  const start = Date.now();
  leaderboardRebuild.runs.inc();
  try {
    logger.info("leaderboard.rebuild started");
    const { totalUsers, snapshots } = await prisma.$transaction(async (tx) => {
      await lockLeaderboard(tx);
      const latest = await fetchLatestSnapshotsWithAccountUser(tx);
      leaderboardRebuild.snapshots.inc(latest.length);

      const scores = new Map<number, number>();
      for (const snapshot of latest) {
        const platform = snapshot.platform ?? snapshot.rawData?.platform ?? "codeforces";
        const score = computeScore(platform, snapshot.rating, PLATFORM_WEIGHTS[platform] ?? 1);
        scores.set(snapshot.userId, (scores.get(snapshot.userId) ?? 0) + score);
      }
      const rows = Array.from(scores, ([userId, score]) => ({ userId, score }))
        .sort((a, b) => b.score - a.score || a.userId - b.userId);
      const hidden = new Set((await tx.user.findMany({
        where: { leaderboardVisibility: "GROUPS_ONLY" }, select: { id: true },
      })).map((u) => u.id));
      const visible = rows.filter((r) => !hidden.has(r.userId));
      const ranks = competitionRanks(visible, (r) => r.score);
      const entries = [
        ...visible.map((r, i) => ({ ...r, rank: ranks[i] })),
        ...rows.filter((r) => hidden.has(r.userId)).map((r) => ({ ...r, rank: 0 })),
      ];

      await tx.leaderboard.deleteMany();
      for (let i = 0; i < entries.length; i += 200) {
        await tx.leaderboard.createMany({ data: entries.slice(i, i + 200) });
      }
      return { totalUsers: rows.length, snapshots: latest.length };
    }, { timeout: 120_000, maxWait: 10_000 });
    await invalidateLeaderboard();

    const durationMs = Date.now() - start;
    leaderboardRebuild.lastDuration.set(durationMs / 1000);
    leaderboardRebuild.users.set(totalUsers);
    logger.info("leaderboard.rebuild complete", { totalUsers, snapshots, durationMs });
    return { totalUsers, snapshots, durationMs };
  } catch (error) {
    logger.error("leaderboard.rebuild failed", { error, durationMs: Date.now() - start });
    leaderboardRebuild.lastFailure.set(Date.now() / 1000);
    throw error;
  }
}
