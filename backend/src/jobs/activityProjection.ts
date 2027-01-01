import { eligibleAccount } from "../leaderboard/eligibility.js";
import { Prisma } from "@prisma/client";
import prisma from "../config/db.js";
import { invalidateProgress } from "../services/progressCache.js";
import { summarizeActivity } from "../utils/activityDays.js";
import type { SnapshotStats } from "../platforms/types.js";
import type { fetchCodeforcesActivity } from "../services/codeforcesActivity.js";

export async function refreshUserActivity(tx: Prisma.TransactionClient, userId: number, now = new Date()) {
  const user = await tx.user.findUnique({ where: { id: userId }, select: { timezone: true } });
  if (!user) return;
  const rows = await tx.$queryRaw<Array<{ date: Date }>>`
    SELECT DISTINCT d.date
    FROM "DailyActivity" d JOIN "LinkedAccount" a ON a.id = d."linkedAccountId"
    WHERE a."userId" = ${userId} AND ${eligibleAccount("a")} AND d.count > 0
  `;
  const frozen = await tx.streakFreeze.findMany({ where: { userId }, select: { date: true } });
  const summary = summarizeActivity(rows.map((row) => row.date), user.timezone, now, frozen.map((row) => row.date));
  await tx.user.update({
    where: { id: userId },
    data: {
      combinedActiveDays: summary.totalActiveDays, combinedStreak: summary.currentStreak,
      combinedLastActivityDate: summary.lastActivityDate,
    },
  });
}

export async function rebuildCodeforcesDays(tx: Prisma.TransactionClient, accountId: number, timezone: string) {
  await tx.$executeRaw`
    WITH counts AS (
      SELECT timezone(${timezone}, "submittedAt" AT TIME ZONE 'UTC')::date AS day, COUNT(*)::int AS count
      FROM "CodeforcesAcceptedSubmission" WHERE "linkedAccountId" = ${accountId}
      GROUP BY 1
    )
    INSERT INTO "DailyActivity" ("linkedAccountId", date, count, "updatedAt")
    SELECT ${accountId}, day, count, CURRENT_TIMESTAMP FROM counts
    ON CONFLICT ("linkedAccountId", date) DO UPDATE
    SET count = EXCLUDED.count, "updatedAt" = EXCLUDED."updatedAt"
    WHERE "DailyActivity".count IS DISTINCT FROM EXCLUDED.count
  `;
}

async function storedDays(tx: Prisma.TransactionClient, linkedAccountId: number) {
  return (await tx.dailyActivity.findMany({ where: { linkedAccountId, count: { gt: 0 } }, select: { date: true } }))
    .map((row) => row.date);
}

export async function refreshAccountActivity(tx: Prisma.TransactionClient, accountId: number, timezone: string, now = new Date()) {
  const days = await storedDays(tx, accountId);
  await tx.linkedAccount.update({
    where: { id: accountId },
    data: summarizeActivity(days, timezone, now),
  });
}

/**
 * Streaks are stored numbers, updated when an account syncs. If a platform is down for days nothing would
 * end them, so the nightly job recomputes those whose last active day is too old to count.
 */
export async function expireStreaks(now = new Date()) {
  const cutoff = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1));
  let cursor = 0, refreshed = 0;
  for (;;) {
    const users = await prisma.user.findMany({
      where: { id: { gt: cursor }, OR: [
        { combinedStreak: { gt: 0 }, combinedLastActivityDate: { lt: cutoff } },
        { accounts: { some: { archivedAt: null, currentStreak: { gt: 0 }, lastActivityDate: { lt: cutoff } } } },
      ] },
      select: { id: true, timezone: true }, orderBy: { id: "asc" }, take: 200,
    });
    if (!users.length) return refreshed;
    cursor = users[users.length - 1].id;
    for (const user of users) {
      await prisma.$transaction(async (tx) => {
        const accounts = await tx.$queryRaw<Array<{ id: number }>>`
          SELECT id FROM "LinkedAccount" WHERE "userId" = ${user.id} AND "archivedAt" IS NULL ORDER BY id FOR UPDATE`;
        for (const { id } of accounts) await refreshAccountActivity(tx, id, user.timezone, now);
        await refreshUserActivity(tx, user.id, now);
      });
      await invalidateProgress(user.id);
      refreshed++;
    }
  }
}

export async function writeAccountActivity(
  tx: Prisma.TransactionClient,
  account: { id: number; userId: number; platform: string },
  stats: SnapshotStats,
  submissionSync: Awaited<ReturnType<typeof fetchCodeforcesActivity>> | undefined
) {
  const linkedAccountId = account.id;
  let changed = false;
  const user = await tx.user.findUniqueOrThrow({
    where: { id: account.userId }, select: { timezone: true },
  });

  if (submissionSync) {
    const submissions = submissionSync.accepted.map((row) => ({ ...row, linkedAccountId }));
    let inserted = 0;
    for (let offset = 0; offset < submissions.length; offset += 500) {
      const result = await tx.codeforcesAcceptedSubmission.createMany({
        data: submissions.slice(offset, offset + 500), skipDuplicates: true,
      });
      inserted += result.count;
    }
    await tx.linkedAccount.updateMany({
      where: {
        id: linkedAccountId, OR: [{ submissionWatermark: null }, { submissionWatermark: { lt: submissionSync.watermark } }],
      },
      data: { submissionWatermark: submissionSync.watermark },
    });

    changed = inserted > 0;
    const previous = inserted === 0 ? await tx.platformStatsCurrent.findUnique({
      where: { linkedAccountId }, select: { problemsSolved: true },
    }) : null;
    if (previous?.problemsSolved != null) {
      stats.problemsSolved = previous.problemsSolved;
    } else {
      await rebuildCodeforcesDays(tx, linkedAccountId, user.timezone);
      const [problems] = await tx.$queryRaw<Array<{ count: number }>>`
        SELECT COUNT(DISTINCT "problemKey")::int count FROM "CodeforcesAcceptedSubmission"
        WHERE "linkedAccountId" = ${linkedAccountId}
      `;
      stats.problemsSolved = problems.count;
      const tags = await tx.$queryRaw<Array<{ tag: string; count: number }>>`
        SELECT tag, COUNT(DISTINCT "problemKey")::int count
        FROM "CodeforcesAcceptedSubmission", LATERAL unnest(tags) AS tag
        WHERE "linkedAccountId" = ${linkedAccountId}
        GROUP BY tag
      `;
      stats.tags = Object.fromEntries(tags.map(({ tag, count }) => [tag, count]));
    }
  }

  if (stats.calendar) {
    // Some platforms export per-day totals with no individual timestamps. Keep the
    // provider's date labels, since those events cannot be precisely re-bucketed.
    const calendar = new Map<number, number>();
    for (const [timestamp, count] of Object.entries(stats.calendar)) {
      const date = new Date(Number(timestamp) * 1000);
      date.setUTCHours(0, 0, 0, 0);
      if (Number.isFinite(date.getTime()) && Number.isSafeInteger(count) && count >= 0 && count <= 2147483647) {
        calendar.set(date.getTime(), count);
      }
    }
    if (calendar.size) {
      const values = Array.from(calendar, ([ms, count]) =>
        Prisma.sql`(${linkedAccountId}, ${new Date(ms)}, ${count}, CURRENT_TIMESTAMP)`);
      const written = await tx.$executeRaw`
        INSERT INTO "DailyActivity" ("linkedAccountId", date, count, "updatedAt")
        VALUES ${Prisma.join(values)}
        ON CONFLICT ("linkedAccountId", date) DO UPDATE
        SET count = EXCLUDED.count, "updatedAt" = EXCLUDED."updatedAt"
        WHERE "DailyActivity".count IS DISTINCT FROM EXCLUDED.count
      `;
      changed ||= written > 0;
    }
  }

  // Only ever switched on: one page without the heatmap does not mean the platform stopped having one.
  const reported = Boolean(stats.calendar || submissionSync);
  const days = await storedDays(tx, linkedAccountId);
  const summary = summarizeActivity(days, user.timezone);
  const before = await tx.linkedAccount.updateMany({
    where: {
      id: linkedAccountId,
      OR: [
        ...(reported ? [{ activitySupported: false }] : []),
        { currentStreak: { not: summary.currentStreak } },
        { totalActiveDays: { not: summary.totalActiveDays } },
        ...(summary.lastActivityDate
          ? [{ lastActivityDate: null }, { lastActivityDate: { not: summary.lastActivityDate } }]
          : [{ lastActivityDate: { not: null } }]),
      ],
    },
    data: { ...(reported ? { activitySupported: true } : {}), ...summary },
  });
  return changed || before.count > 0;
}

/** A profile timezone update or disconnect is applied by the same queued refresh. */
export async function refreshActivityAfterAccountChange(tx: Prisma.TransactionClient, userId: number) {
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: {
      timezone: true,
      accounts: { where: { archivedAt: null }, select: { id: true, platform: true, _count: { select: { acceptedSubmissions: true } } } },
    },
  });
  if (!user) return;
  for (const account of user.accounts) {
    if (account.platform === "codeforces" && account._count.acceptedSubmissions) {
      await tx.dailyActivity.deleteMany({ where: { linkedAccountId: account.id } });
      await rebuildCodeforcesDays(tx, account.id, user.timezone);
    }
    await refreshAccountActivity(tx, account.id, user.timezone);
  }
  await refreshUserActivity(tx, userId);
}
