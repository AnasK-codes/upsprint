import prisma from "../config/db.js";
import { getAdapter } from "../platforms/index.js";
import logger from "../utils/logger.js";
import { recordJobRun } from "./jobRun.js";
import { persistSnapshot, type AccountRef } from "./persistSnapshot.js";
import type { SnapshotStats } from "../platforms/types.js";
import { lockLeaderboard, refreshLeaderboardEntry } from "./refreshLeaderboard.js";
import { invalidateLeaderboard } from "../utils/cache.js";

export interface SnapshotAccount extends AccountRef {
  platform: string;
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
  const profile = await adapter.fetchProfile(acc.username);
  await saveAccountSnapshot(acc.id, adapter.toStats(profile), refreshLeaderboard, startedAt);
}

export async function saveAccountSnapshot(
  accountId: number, stats: SnapshotStats, refreshLeaderboard: boolean, startedAt: Date
) {
  const synced = await prisma.$transaction(async (tx) => {
    if (refreshLeaderboard) await lockLeaderboard(tx);
    const accounts = await tx.$queryRaw<Array<AccountRef & { userId: number; lastSyncedAt: Date | null }>>`
      SELECT id, "userId", username, "lastActivityDate", "currentStreak", "totalActiveDays", "lastSyncedAt"
      FROM "LinkedAccount" WHERE id = ${accountId} FOR UPDATE`;
    const account = accounts[0];
    // The account may have been disconnected or synced by another job during the lookup.
    if (!account || (account.lastSyncedAt && account.lastSyncedAt > startedAt)) return false;

    await persistSnapshot(tx, account, stats);
    await tx.linkedAccount.update({
      where: { id: account.id },
      data: { syncStatus: "OK", lastSyncedAt: new Date(), lastError: null },
    });
    if (refreshLeaderboard) await refreshLeaderboardEntry(tx, account.userId);
    return true;
  }, { timeout: 120_000, maxWait: 10_000 });

  if (synced && refreshLeaderboard) await invalidateLeaderboard();
  if (synced) logger.info("Account snapshot processed", { accountId });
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
