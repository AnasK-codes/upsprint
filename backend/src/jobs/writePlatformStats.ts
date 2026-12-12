import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import type { SnapshotStats } from "../platforms/types.js";

export async function writePlatformStats(
  tx: Prisma.TransactionClient, linkedAccountId: number, stats: SnapshotStats, observedAt: Date
) {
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
    await tx.$executeRaw`
      INSERT INTO "ContestResult" ("linkedAccountId", platform, "contestId", "contestName", date, rank, "oldRating", "newRating")
      VALUES ${Prisma.join(values)}
      ON CONFLICT ("linkedAccountId", "contestId") DO UPDATE
      SET "contestName" = EXCLUDED."contestName", date = EXCLUDED.date,
        rank = EXCLUDED.rank, "oldRating" = EXCLUDED."oldRating", "newRating" = EXCLUDED."newRating"
    `;
  }

  if (stats.tags !== undefined) {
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
