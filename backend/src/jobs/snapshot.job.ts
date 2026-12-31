import prisma from "../config/db.js";
import { getAdapter } from "../platforms/index.js";
import logger from "../utils/logger.js";
import { recordJobRun } from "./jobRun.js";
import { writePlatformStats } from "./writePlatformStats.js";
import { backboneEnabled, emitEvent } from "../events/outbox.js";
import { refreshUserActivity, writeAccountActivity } from "./activityProjection.js";
import { fetchCodeforcesActivity } from "../services/codeforcesActivity.js";
import type { SnapshotStats } from "../platforms/types.js";
import { lockLeaderboard, refreshLeaderboardEntry } from "./refreshLeaderboard.js";
import { queueLeaderboardProjection, publishSoon } from "../queues/accountTasks.js";
import { publishAccountStatus } from "../leaderboard/events.js";
import { invalidateProgress } from "../services/progressCache.js";

export interface SnapshotAccount {
  id: number;
  userId: number;
  platform: string;
  username: string;
  submissionWatermark?: bigint | null;
}

/**
 * Fetches and stores a snapshot for a single linked account.
 *
 * Errors propagate to the caller: the queue worker needs them for retries and
 * the circuit breaker to classify failures.
 */
export async function processAccountSnapshot(acc: SnapshotAccount, refreshLeaderboard = false): Promise<void> {
  const startedAt = new Date();
  const adapter = getAdapter(acc.platform);
  const profile = await adapter.fetchProfile(acc.username, true);
  const stats = adapter.toStats(profile);
  await syncAccountStats(acc, stats, refreshLeaderboard, startedAt);
}

/** Both single-account and Codeforces-batch workers use the same history and write path. */
export async function syncAccountStats(
  account: SnapshotAccount, stats: SnapshotStats, refreshLeaderboard: boolean, startedAt: Date,
) {
  const adapter = getAdapter(account.platform);
  await adapter.enrichStats?.(account.username, stats);
  const submissions = account.platform === "codeforces"
    ? await fetchCodeforcesActivity(account.username, account.submissionWatermark ?? null)
    : undefined;

  const synced = await prisma.$transaction(async (tx) => {
    if (refreshLeaderboard) await lockLeaderboard(tx, account.userId);
    const accounts = await tx.$queryRaw<Array<{ id: number; userId: number; platform: string; lastSyncedAt: Date | null; syncStatus: string; verifiedAt: Date | null }>>`
      SELECT id, "userId", platform, "lastSyncedAt", "syncStatus", "verifiedAt"
      FROM "LinkedAccount" WHERE id = ${account.id} AND "archivedAt" IS NULL FOR UPDATE`;
    const current = accounts[0];
    if (!current || (current.lastSyncedAt && current.lastSyncedAt > startedAt)) return false;

    const ranked = refreshLeaderboard && current.verifiedAt !== null;
    const previous = ranked ? await tx.platformStatsCurrent.findUnique({
      where: { linkedAccountId: current.id }, select: { rating: true, problemsSolved: true, rankTitle: true },
    }) : null;
    // CodeChef ratings are read from page markup, and a rated account never becomes unrated.
    // A missing value keeps the last one instead of erasing it.
    if (current.platform === "codechef" && stats.rating === null) {
      const last = await tx.platformStatsCurrent.findUnique({
        where: { linkedAccountId: current.id }, select: { rating: true },
      });
      stats.rating = last?.rating || null;
    }
    const activityChanged = await writeAccountActivity(tx, current, stats, submissions);
    if (current.verifiedAt) {
      await refreshUserActivity(tx, current.userId);
      if (activityChanged && backboneEnabled()) {
        const user = await tx.user.findUniqueOrThrow({ where: { id: current.userId }, select: { combinedStreak: true, combinedActiveDays: true } });
        await emitEvent(tx, "user.activity", current.userId, { currentStreak: user.combinedStreak, activeDays: user.combinedActiveDays });
      }
    }
    const observedAt = new Date();
    await writePlatformStats(tx, current.id, stats, observedAt, current.verifiedAt ? current.userId : undefined);
    await tx.linkedAccount.update({
      where: { id: current.id },
      data: { syncStatus: "OK", lastSyncedAt: observedAt, lastError: null },
    });
    const scoreChanged = !previous || previous.rating !== stats.rating;
    if (ranked && scoreChanged) await refreshLeaderboardEntry(tx, current.userId);
    const visibleStatsChanged = scoreChanged || previous?.problemsSolved !== stats.problemsSolved ||
      previous?.rankTitle !== stats.rankTitle;
    const task = ranked && (visibleStatsChanged || activityChanged)
      ? await queueLeaderboardProjection(tx, current.userId, "sync") : undefined;
    return { userId: current.userId, statusChanged: current.syncStatus !== "OK", task };
  }, { timeout: 120_000, maxWait: 10_000 });

  if (!synced) return;
  await invalidateProgress(synced.userId);
  if (synced.task) await publishSoon(synced.task);
  if (synced.statusChanged) await publishAccountStatus(synced.userId, account.id, "OK");
  logger.info("Account snapshot processed", { accountId: account.id });
}

/**
 * Sequential reference path: syncs every account one by one in-process.
 * Production ingestion goes through the BullMQ queues (src/queues); this is kept
 * for benchmarks/scripts/time-sync.ts (M10), which measures the old sequential path.
 * A failing account is logged and skipped, as the old cron did.
 */
export async function runAllSnapshots() {
  return recordJobRun(
    "snapshot",
    async () => {
      const accounts = await prisma.linkedAccount.findMany({ where: { archivedAt: null } });
      for (const acc of accounts) {
        try {
          await processAccountSnapshot(acc);
        } catch (err: any) {
          logger.error(`Failed snapshot for ${acc.platform}:${acc.username}`, { error: err.message });
        }
      }
      return { accounts: accounts.length };
    },
    (r) => `${r.accounts} accounts processed`
  );
}
