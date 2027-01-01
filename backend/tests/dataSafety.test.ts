import { beforeEach, describe, expect, it, vi } from "vitest";
import axios from "axios";
import { processAccountSnapshot } from "../src/jobs/snapshot.job.js";
import { rebuildLeaderboard } from "../src/jobs/leaderboard.job.js";
import { createUserWithCookie, prisma, resetDb } from "./helpers.js";

// A read that comes back incomplete must never erase what an earlier read stored.
vi.mock("axios");
const mocked = vi.mocked(axios, true);

beforeEach(async () => {
  vi.resetAllMocks();
  await resetDb();
});

async function link(platform: string, username = "coder") {
  const { userId } = await createUserWithCookie(`${platform}@example.test`);
  return prisma.linkedAccount.create({ data: { userId, platform, username, verifiedAt: new Date() } });
}
const current = (linkedAccountId: number) => prisma.platformStatsCurrent.findUniqueOrThrow({ where: { linkedAccountId } });

describe("LeetCode", () => {
  const counts = [["All", 120], ["Easy", 60], ["Medium", 50], ["Hard", 10]].map(([difficulty, count]) => ({ difficulty, count, submissions: count }));
  const reply = (over: object, user: object = {}) => mocked.post.mockResolvedValue({ data: { data: {
    matchedUser: { username: "coder", submissionCalendar: "{}", submitStats: { acSubmissionNum: counts }, profile: { ranking: 5000 },
      tagProblemCounts: { fundamental: [{ tagSlug: "array", problemsSolved: 40 }] }, ...user },
    userContestRanking: { rating: 1650.4, globalRanking: 900 },
    userContestRankingHistory: [{ attended: true, rating: 1650.4, ranking: 300, contest: { title: "Weekly 1", startTime: 1767225600 } }], ...over,
  } } });

  it("keeps rating, rank, topics and contest results when a later answer lacks them", async () => {
    const account = await link("leetcode");
    reply({});
    await processAccountSnapshot(account);
    reply({
      userContestRanking: null,
      userContestRankingHistory: [{ attended: true, rating: null, ranking: null, contest: { title: "Weekly 1", startTime: 1767225600 } }],
    }, { tagProblemCounts: {}, profile: null });
    await processAccountSnapshot(account);

    expect(await current(account.id)).toMatchObject({ rating: 1650, globalRank: 900, problemsSolved: 120 });
    expect(await prisma.contestResult.findFirst()).toMatchObject({ rank: 300, newRating: 1650 });
    expect(await prisma.tagStat.findMany({ select: { tag: true, solvedCount: true } })).toEqual([{ tag: "array", solvedCount: 40 }]);
  });
});

describe("Codeforces", () => {
  const serve = (user: object) => mocked.get.mockImplementation(async (url: string) => ({
    data: { status: "OK", result: url.includes("user.info") ? [{ handle: "coder", ...user }] : [] },
  }));

  it("keeps the rating, highest rating and title when they are missing", async () => {
    const account = await link("codeforces");
    serve({ rating: 1500, maxRating: 1700, rank: "specialist" });
    await processAccountSnapshot(account);
    serve({});
    await processAccountSnapshot(account);
    expect(await current(account.id)).toMatchObject({ rating: 1500, maxRating: 1700, rankTitle: "specialist" });
  });
});

describe("CodeChef", () => {
  const page = (body: string) => mocked.get.mockResolvedValue({ data: `<div class="user-details-container"></div><div class="rating-number">1500</div>${body}` });

  it("still counts as an activity platform when one page comes without the heatmap", async () => {
    const account = await link("codechef");
    page('<script>var userDailySubmissionsStats = [{"date":"2026-3-9","value":2}];</script>');
    await processAccountSnapshot(account);
    page("");
    await processAccountSnapshot(account);
    expect(await prisma.linkedAccount.findUniqueOrThrow({ where: { id: account.id } })).toMatchObject({ activitySupported: true, totalActiveDays: 1 });
  });
});

describe("streaks", () => {
  it("end in the nightly job even when the platform has not synced since", async () => {
    const account = await link("leetcode");
    const day = (ago: number) => new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate() - ago));
    await prisma.dailyActivity.createMany({ data: [4, 5, 6].map((ago) => ({ linkedAccountId: account.id, date: day(ago), count: 1 })) });
    await prisma.linkedAccount.update({ where: { id: account.id }, data: { currentStreak: 3, totalActiveDays: 3, lastActivityDate: day(4), syncStatus: "FAILED" } });
    await prisma.user.update({ where: { id: account.userId }, data: { combinedStreak: 3, combinedActiveDays: 3, combinedLastActivityDate: day(4) } });
    await rebuildLeaderboard();
    expect(await prisma.user.findUniqueOrThrow({ where: { id: account.userId } })).toMatchObject({ combinedStreak: 0, combinedActiveDays: 3 });
    expect((await prisma.linkedAccount.findUniqueOrThrow({ where: { id: account.id } })).currentStreak).toBe(0);
  });
});
