import { beforeEach, expect, it } from "vitest";
import { prisma, resetDb, seedRankedUser } from "./helpers.js";
import { backfillStats } from "../src/jobs/backfillStats.js";
import { writePlatformStats } from "../src/jobs/writePlatformStats.js";
import { getPlatformLeaderboard } from "../src/services/leaderboard.service.js";

beforeEach(resetDb);

it("backfills legacy current and daily stats without overwriting newer data", async () => {
  const { account } = await seedRankedUser({ email: "history@example.test", rating: 1400 });
  const history = new Date("2026-01-15T13:30:00Z");
  await prisma.platformSnapshot.updateMany({
    where: { linkedAccountId: account.id },
    data: {
      createdAt: history,
      rawData: { matchedUser: { submitStats: { acSubmissionNum: [{ difficulty: "Easy", count: 44 }] } } },
    },
  });
  expect(await getPlatformLeaderboard("leetcode")).toHaveLength(1);
  expect(await backfillStats({ batchSize: 1, limit: 1 })).toBe(account.id);
  expect(await prisma.platformStatsCurrent.findUniqueOrThrow({ where: { linkedAccountId: account.id } }))
    .toMatchObject({ easy: 44, rating: 1400 });
  await prisma.platformStatsCurrent.update({ where: { linkedAccountId: account.id }, data: { rating: 2000 } });
  await backfillStats({ afterId: account.id });
  await backfillStats();
  expect((await getPlatformLeaderboard("leetcode"))[0].score).toBe(2000);
  expect(await prisma.dailyStat.count()).toBe(1);
});

it("keeps a compact snapshot, one daily row and one normalized history record per key", async () => {
  const { account } = await seedRankedUser({ email: "compact@example.test", rating: 1450 });
  await prisma.platformSnapshot.updateMany({
    where: { linkedAccountId: account.id }, data: { createdAt: new Date("2026-02-01") },
  });
  const contest = {
    platform: "leetcode" as const, contestId: "one", contestName: "A contest",
    date: new Date("2026-02-06"), rank: 50, oldRating: 1450, newRating: 1550,
  };
  const rawData = { fullProfile: "archive only" };
  const first = { rating: 1550, problemsSolved: 200, rankTitle: null, easy: 50, rawData, contests: [contest], tags: { array: 100 } };
  await prisma.$transaction((tx) => writePlatformStats(tx, account.id, first, new Date("2026-02-16T07:00Z")));
  await prisma.$transaction((tx) => writePlatformStats(tx, account.id, first, new Date("2026-02-16T08:00Z")));

  expect(await prisma.dailyStat.count()).toBe(1);
  expect(await prisma.contestResult.count()).toBe(1);
  expect(await prisma.tagStat.findFirst()).toMatchObject({ tag: "array", solvedCount: 100 });
  expect(await prisma.rawPlatformArchive.findFirst()).toMatchObject({ payload: rawData });
  expect(await prisma.rawPlatformArchive.count()).toBe(1);
  const snapshot = await prisma.platformSnapshot.findFirstOrThrow({ where: { payloadHash: { not: null } } });
  expect(snapshot.rawData).not.toHaveProperty("fullProfile");
});
