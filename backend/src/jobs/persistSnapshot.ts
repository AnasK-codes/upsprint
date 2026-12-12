import type { Prisma } from "@prisma/client";
import logger from "../utils/logger.js";
import type { SnapshotStats } from "../platforms/types.js";

/** Subset of LinkedAccount the persistence logic needs. */
export interface AccountRef {
  id: number;
  username: string;
  lastActivityDate?: Date | string | null;
  currentStreak?: number | null;
  totalActiveDays?: number | null;
}

const ONE_DAY_SECS = 86400;

/**
 * Stores a snapshot for one account.
 *
 * Without a calendar (Codeforces, CodeChef) it simply inserts a PlatformSnapshot.
 * With a calendar (LeetCode) it also:
 * - computes the current streak in O(S) by walking back from today,
 * - skips every DB write when nothing changed since the last sync,
 * - delta-syncs DailyActivity from the last known activity date.
 */
export async function persistSnapshot(
  tx: Prisma.TransactionClient, acc: AccountRef, stats: SnapshotStats
): Promise<void> {
  const snapshotData = {
    linkedAccountId: acc.id,
    rating: stats.rating,
    rankTitle: stats.rankTitle,
    problemsSolved: stats.problemsSolved,
    rawData: stats.rawData,
  };

  const calendar = stats.calendar;
  if (!calendar) {
    await tx.platformSnapshot.create({ data: snapshotData });
    return;
  }

  const calendarKeys = Object.keys(calendar);
  const totalActiveDays = calendarKeys.length;

  // Latest activity date from the calendar
  let maxTimestamp = 0;
  for (const key of calendarKeys) {
    const ts = Number(key);
    if (ts > maxTimestamp) maxTimestamp = ts;
  }
  const lastActivityDate: Date | null = maxTimestamp > 0 ? new Date(maxTimestamp * 1000) : null;

  // O(S) streak: walk backward from today using O(1) set lookups.
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const todayUnix = Math.floor(today.getTime() / 1000);

  const activeDaySet = new Set<number>();
  for (const key of calendarKeys) {
    const ts = Number(key);
    activeDaySet.add(ts - (ts % ONE_DAY_SECS));
  }

  let currentStreak = 0;
  let checkDay = todayUnix - (todayUnix % ONE_DAY_SECS);
  // No activity today keeps the streak alive if yesterday had some.
  if (!activeDaySet.has(checkDay)) checkDay -= ONE_DAY_SECS;
  while (activeDaySet.has(checkDay)) {
    currentStreak++;
    checkDay -= ONE_DAY_SECS;
  }

  // Short-circuit: identical activity date, streak and day count means no new data.
  const prevLastActivity = acc.lastActivityDate ? new Date(acc.lastActivityDate).getTime() : 0;
  const newLastActivity = lastActivityDate ? lastActivityDate.getTime() : 0;
  const unchanged =
    newLastActivity === prevLastActivity &&
    currentStreak === (acc.currentStreak ?? 0) &&
    totalActiveDays === (acc.totalActiveDays ?? 0);
  if (unchanged) {
    const latest = await tx.platformSnapshot.findFirst({
      where: { linkedAccountId: acc.id },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { rating: true, problemsSolved: true },
    });
    if (latest && latest.rating === stats.rating && latest.problemsSolved === stats.problemsSolved) {
      logger.info("No snapshot changes detected", { accountId: acc.id });
      return;
    }
  }

  await tx.platformSnapshot.create({ data: snapshotData });

  // Delta sync: only upsert days on or after the last known activity day
  // (everything for a new account).
  const syncFromTime = acc.lastActivityDate
    ? new Date(acc.lastActivityDate).setUTCHours(0, 0, 0, 0)
    : 0;

  const operations: Array<Promise<unknown>> = [];
  for (const [timestampStr, count] of Object.entries(calendar)) {
    const date = new Date(Number(timestampStr) * 1000);
    date.setUTCHours(0, 0, 0, 0);
    if (date.getTime() >= syncFromTime) {
      operations.push(
        tx.dailyActivity.upsert({
          where: { linkedAccountId_date: { linkedAccountId: acc.id, date } },
          update: { count: Number(count) },
          create: { linkedAccountId: acc.id, date, count: Number(count) },
        })
      );
    }
  }
  const activityRecords = operations.length;
  operations.push(
    tx.linkedAccount.update({
      where: { id: acc.id },
      data: { currentStreak, totalActiveDays, lastActivityDate },
    })
  );

  await Promise.all(operations);
  logger.info(
    `Updated streak (${currentStreak}) for ${acc.username} [${activityRecords} activity records synced]`
  );
}
