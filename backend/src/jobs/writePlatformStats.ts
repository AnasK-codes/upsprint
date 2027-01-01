import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import type { SnapshotStats } from "../platforms/types.js";
import { backboneEnabled, emitEvent } from "../events/outbox.js";

/**
 * Platforms sometimes leave out a value they showed before. None of these ever goes back to "none" for a
 * real account, so a missing one is a bad read and the last known value stays. Changes `stats` in place.
 */
async function keepKnownValues(tx: Prisma.TransactionClient, linkedAccountId: number, stats: SnapshotStats) {
  const last = await tx.platformStatsCurrent.findUnique({ where: { linkedAccountId } });
  if (!last) return;
  stats.rating ??= last.rating;
  stats.maxRating ??= last.maxRating;
  stats.rankTitle ??= last.rankTitle;
  stats.problemsSolved ??= last.problemsSolved;
  stats.easy ??= last.easy;
  stats.medium ??= last.medium;
  stats.hard ??= last.hard;
  if (stats.globalRank === undefined) stats.globalRank = last.globalRank;
}

export async function writePlatformStats(
  tx: Prisma.TransactionClient, linkedAccountId: number, stats: SnapshotStats, observedAt: Date,
  /** Set for verified accounts: the owner, who receives contest.finished events for new contests. */
  announceTo?: number,
) {
  await keepKnownValues(tx, linkedAccountId, stats);
  const summary = {
    rating: stats.rating, problemsSolved: stats.problemsSolved,
    easy: stats.easy ?? null, medium: stats.medium ?? null, hard: stats.hard ?? null,
  };
  const current = {
    ...summary,
    maxRating: stats.maxRating ?? null,
    rankTitle: stats.rankTitle,
    globalRank: stats.globalRank ?? null,
    updatedAt: observedAt,
  };
  await tx.platformStatsCurrent.upsert({
    where: { linkedAccountId },
    create: { linkedAccountId, ...current },
    update: current,
  });

  const date = new Date(observedAt);
  date.setUTCHours(0, 0, 0, 0);
  await tx.dailyStat.upsert({
    where: { linkedAccountId_date: { linkedAccountId, date } },
    create: { linkedAccountId, date, observedAt, ...summary },
    update: { observedAt, ...summary },
  });

  if (stats.contests?.length) {
    const contests = [...new Map(stats.contests.map((contest) => [contest.contestId, contest])).values()];
    const values = contests.map((c) => Prisma.sql`(${linkedAccountId}, ${c.platform}, ${c.contestId},
      ${c.contestName}, ${c.date}, ${c.rank}, ${c.oldRating}, ${c.newRating})`);
    // xmax = 0 marks rows this statement inserted, as opposed to rows it only updated.
    const written = await tx.$queryRaw<Array<{ contestId: string; contestName: string; date: Date; rank: number | null; oldRating: number | null; newRating: number | null; platform: string; inserted: boolean }>>`
      INSERT INTO "ContestResult" ("linkedAccountId", platform, "contestId", "contestName", date, rank, "oldRating", "newRating")
      VALUES ${Prisma.join(values)}
      ON CONFLICT ("linkedAccountId", "contestId") DO UPDATE
      SET "contestName" = EXCLUDED."contestName", date = EXCLUDED.date,
        rank = COALESCE(EXCLUDED.rank, "ContestResult".rank), "oldRating" = COALESCE(EXCLUDED."oldRating", "ContestResult"."oldRating"),
        "newRating" = COALESCE(EXCLUDED."newRating", "ContestResult"."newRating")
      RETURNING "contestId", "contestName", date, rank, "oldRating", "newRating", platform, (xmax = 0) AS inserted
    `;
    if (announceTo !== undefined && backboneEnabled()) {
      for (const row of written.filter((entry) => entry.inserted)) {
        await emitEvent(tx, "contest.finished", announceTo, {
          accountId: linkedAccountId, platform: row.platform, contestId: row.contestId, contestName: row.contestName,
          date: row.date.toISOString(), rank: row.rank, oldRating: row.oldRating, newRating: row.newRating,
        });
      }
    }
  }

  if (stats.tags && Object.keys(stats.tags).length) {
    await tx.tagStat.deleteMany({ where: { linkedAccountId } });
    await tx.tagStat.createMany({
      data: Object.entries(stats.tags).map(([tag, solvedCount]) => ({ linkedAccountId, tag, solvedCount })),
    });
  }

  const payloadHash = createHash("sha256").update(JSON.stringify(stats.rawData)).digest("hex");
  const previous = await tx.platformSnapshot.findFirst({
    where: { linkedAccountId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { payloadHash: true, problemsSolved: true },
  });
  if (previous?.payloadHash !== payloadHash) {
    await tx.rawPlatformArchive.create({
      data: { linkedAccountId, capturedAt: observedAt, payloadHash, payload: stats.rawData },
    });
  }

  if (previous?.payloadHash === payloadHash && previous.problemsSolved === stats.problemsSolved) return null;
  return tx.platformSnapshot.create({
    data: {
      linkedAccountId, createdAt: observedAt, payloadHash,
      rating: stats.rating, rankTitle: stats.rankTitle, problemsSolved: stats.problemsSolved,
      rawData: { maxRating: current.maxRating, globalRank: current.globalRank, easy: summary.easy, medium: summary.medium, hard: summary.hard },
    },
  });
}
