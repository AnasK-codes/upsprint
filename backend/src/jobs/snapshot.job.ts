import prisma from "../config/db.js";
import { getAdapter } from "../platforms/index.js";
import logger from "../utils/logger.js";
import { recordJobRun } from "./jobRun.js";
import { writePlatformStats } from "./writePlatformStats.js";
import { writeAccountActivity } from "./activityProjection.js";
import { fetchCodeforcesActivity } from "../services/codeforcesActivity.js";
import type { SnapshotStats } from "../platforms/types.js";
import { lockLeaderboard, refreshLeaderboardEntry } from "./refreshLeaderboard.js";
import { invalidateLeaderboard } from "../utils/cache.js";

export interface SnapshotAccount {
  id: number;
  platform: string;
  username: string;
  submissionWatermark?: bigint | null;
}

/**
 * Fetches and stores a snapshot for a single linked account.
 *
 * Errors propagate to the caller: the queue worker needs them for retries and
 * the circuit breaker, and the connect endpoint needs them to roll back.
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
    if (refreshLeaderboard) await lockLeaderboard(tx);
    const accounts = await tx.$queryRaw<Array<{ id: number; userId: number; platform: string; lastSyncedAt: Date | null }>>`
      SELECT id, "userId", platform, "lastSyncedAt"
      FROM "LinkedAccount" WHERE id = ${account.id} FOR UPDATE`;
    const current = accounts[0];
    if (!current || (current.lastSyncedAt && current.lastSyncedAt > startedAt)) return false;

    await writeAccountActivity(tx, current, stats, submissions);
    const observedAt = new Date();
    await writePlatformStats(tx, current.id, stats, observedAt);
    await tx.linkedAccount.update({
      where: { id: current.id },
      data: { syncStatus: "OK", lastSyncedAt: observedAt, lastError: null },
    });
    if (refreshLeaderboard) await refreshLeaderboardEntry(tx, current.userId);
    return true;
  }, { timeout: 120_000, maxWait: 10_000 });

  if (synced && refreshLeaderboard) await invalidateLeaderboard();
  if (synced) logger.info("Account snapshot processed", { accountId: account.id });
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
      const accounts = await prisma.linkedAccount.findMany();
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
