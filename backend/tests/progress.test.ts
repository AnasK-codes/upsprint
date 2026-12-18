import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { closeRedis } from "../src/config/redis.js";
import { invalidateProgress } from "../src/services/progressCache.js";
import { app, createUserWithCookie, prisma, resetDb } from "./helpers.js";
import { flushRedis, redisUrl } from "./queues/helpers.js";

const DAY = 86_400_000;
const now = new Date();
const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
const daysAgo = (n: number) => new Date(today - n * DAY);
const key = (n: number) => daysAgo(n).toISOString().slice(0, 10);

beforeEach(resetDb);
afterEach(async () => {
  await closeRedis();
  vi.unstubAllEnvs();
});

async function account(userId: number, platform: string, opts: { verified?: boolean; activity?: boolean } = {}) {
  return prisma.linkedAccount.create({ data: {
    userId, platform, username: `${platform}-user${userId}`,
    verifiedAt: opts.verified === false ? null : new Date(), activitySupported: opts.activity ?? true,
  } });
}

const activity = (linkedAccountId: number, offsets: number[], count = 2) =>
  prisma.dailyActivity.createMany({ data: offsets.map((n) => ({ linkedAccountId, date: daysAgo(n), count })) });

const stat = (linkedAccountId: number, n: number, values: { rating?: number; solved?: number; easy?: number; medium?: number; hard?: number }) =>
  prisma.dailyStat.create({ data: {
    linkedAccountId, date: daysAgo(n), observedAt: daysAgo(n), rating: values.rating ?? null,
    problemsSolved: values.solved ?? null, easy: values.easy ?? null, medium: values.medium ?? null, hard: values.hard ?? null,
  } });

async function seedRich() {
  const { userId, cookie } = await createUserWithCookie("rich@example.test");
  const lc = await account(userId, "leetcode");
  const cf = await account(userId, "codeforces", { activity: false });
  // Current run of 5 days (today..4 days ago), then a gap, then an older 9-day run.
  await activity(lc.id, [0, 1, 2, 3, 4, 10, 11, 12, 13, 14, 15, 16, 17, 18]);
  await stat(lc.id, 40, { rating: 1400, solved: 80, easy: 40, medium: 30, hard: 10 });
  await stat(lc.id, 8, { rating: 1450, solved: 100, easy: 50, medium: 35, hard: 15 });
  await stat(lc.id, 0, { rating: 1500, solved: 112, easy: 55, medium: 40, hard: 17 });
  await stat(cf.id, 0, { rating: 1200 });
  await prisma.contestResult.createMany({ data: [
    { linkedAccountId: lc.id, platform: "leetcode", contestId: "w1", contestName: "Weekly 1", date: daysAgo(20), rank: 90, oldRating: 1400, newRating: 1450 },
    { linkedAccountId: cf.id, platform: "codeforces", contestId: "r1", contestName: "Round 1", date: daysAgo(3), rank: 400, oldRating: 1100, newRating: 1200 },
  ] });
  await prisma.tagStat.createMany({ data: [
    ...["array", "dp", "graph", "string", "tree", "math", "greedy"].map((tag, i) => ({ linkedAccountId: lc.id, tag, solvedCount: 50 - i * 5 })),
  ] });
  return { userId, cookie, lc, cf };
}

describe("GET /users/:id/progress", () => {
  it("returns heatmap, ratings, solved, topics, streaks and deltas for the owner", async () => {
    const { userId, cookie } = await seedRich();
    const res = await request(app).get(`/users/${userId}/progress?range=90d`).set("Cookie", cookie);

    expect(res.status).toBe(200);
    expect(res.body.isOwner).toBe(true);
    expect(res.body.platforms.map((p: { platform: string }) => p.platform)).toEqual(["leetcode", "codeforces"]);
    expect(res.body.streaks.byPlatform.leetcode).toEqual({ current: 5, longest: 9 });
    expect(res.body.streaks.combined).toEqual({ current: 5, longest: 9 });
    expect(res.body.heatmap.days).toHaveLength(14);
    expect(res.body.heatmap.days.at(-1)).toMatchObject({ date: key(0), total: 2, byPlatform: { leetcode: 2 } });
    // Rating points merge contest history with daily observations, newest value per day.
    expect(res.body.ratings.leetcode.points.map((p: { rating: number }) => p.rating)).toEqual([1400, 1450, 1450, 1500]);
    expect(res.body.ratings.leetcode).toMatchObject({ current: 1500, peak: 1500 });
    expect(res.body.ratings.leetcode.contests).toHaveLength(1);
    expect(res.body.ratings.codeforces.contests[0]).toMatchObject({ name: "Round 1", newRating: 1200 });
    expect(res.body.solved.totals).toMatchObject({ leetcode: 112, codeforces: null, combined: 112 });
    expect(res.body.solved.series.leetcode.at(-1)).toMatchObject({ total: 112, easy: 55, medium: 40, hard: 17 });
    expect(res.body.deltas.week.byPlatform.leetcode).toMatchObject({ solved: 12, rating: 50, activity: { current: 10, previous: 8 } });
    expect(res.body.deltas.month.byPlatform.leetcode.activity).toEqual({ current: 28, previous: 0 });
    expect(res.body.deltas.week.combined.activeDays).toEqual({ current: 5, previous: 4 });
    expect(res.body.topics).toMatchObject({ available: true });
    expect(res.body.topics.strengths.map((t: { tag: string }) => t.tag)).toEqual(["array", "dp", "graph"]);
    expect(res.body.topics.leastPracticed.map((t: { tag: string }) => t.tag)).toEqual(["greedy", "math", "tree"]);
    expect(res.body.rankings.status).toBe("unranked");
  });

  it("separates unavailable data from zero activity", async () => {
    const { userId, cookie } = await seedRich();
    const res = await request(app).get(`/users/${userId}/progress?range=30d`).set("Cookie", cookie);
    const [lc, cf] = res.body.platforms;
    expect(lc.coverage).toMatchObject({ activity: { supported: true, from: key(18) }, difficulty: true, topics: 7 });
    expect(lc.coverage.stats.from).toBe(key(40));
    // Codeforces here reports no activity history and no difficulty split: unknown, never "0 solved".
    expect(cf.coverage).toMatchObject({ activity: { supported: false, from: null }, difficulty: false, topics: 0 });
    expect(res.body.deltas.week.byPlatform.codeforces).toMatchObject({ solved: null, rating: null });
    expect(res.body.solved.series.codeforces).toEqual([]);
    expect(res.body.heatmap.from).toBe(key(29));
  });

  it("limits other viewers to public, verified data and hides private profiles", async () => {
    const { userId } = await seedRich();
    const hiddenUser = await createUserWithCookie("hidden@example.test");
    await prisma.user.update({ where: { id: hiddenUser.userId }, data: { leaderboardVisibility: "GROUPS_ONLY" } });
    await account(userId, "codechef", { verified: false });
    const viewer = await createUserWithCookie("viewer@example.test");

    const asViewer = await request(app).get(`/users/${userId}/progress`).set("Cookie", viewer.cookie);
    expect(asViewer.status).toBe(200);
    expect(asViewer.body.isOwner).toBe(false);
    expect(asViewer.body.platforms.map((p: { platform: string }) => p.platform)).toEqual(["leetcode", "codeforces"]);
    const asOwner = await request(app).get(`/users/${hiddenUser.userId}/progress`).set("Cookie", hiddenUser.cookie);
    expect(asOwner.status).toBe(200);
    expect(asOwner.body.rankings.status).toBe("hidden");

    expect((await request(app).get(`/users/${userId}/progress`)).status).toBe(200);
    expect((await request(app).get(`/users/${hiddenUser.userId}/progress`)).status).toBe(404);
    expect((await request(app).get(`/users/${hiddenUser.userId}/progress`).set("Cookie", viewer.cookie)).status).toBe(404);
    expect((await request(app).get("/users/999999/progress")).status).toBe(404);
    expect((await request(app).get(`/users/${userId}/progress?range=7d`)).status).toBe(400);
  });

  it("shows owners their unverified accounts, flagged", async () => {
    const { userId, cookie } = await seedRich();
    await account(userId, "codechef", { verified: false });
    const res = await request(app).get(`/users/${userId}/progress`).set("Cookie", cookie);
    expect(res.body.platforms.find((p: { platform: string }) => p.platform === "codechef")).toMatchObject({ verified: false });
  });

  it("works with a single linked platform and no history yet", async () => {
    const { userId, cookie } = await createUserWithCookie("fresh@example.test");
    await account(userId, "leetcode");
    const res = await request(app).get(`/users/${userId}/progress?range=all`).set("Cookie", cookie);
    expect(res.status).toBe(200);
    expect(res.body.platforms).toHaveLength(1);
    expect(res.body.heatmap.days).toEqual([]);
    expect(res.body.ratings.leetcode.points).toEqual([]);
    expect(res.body.solved.totals).toEqual({ leetcode: null, combined: null });
    expect(res.body.streaks.combined).toEqual({ current: 0, longest: 0 });
    expect(res.body.topics.available).toBe(false);
    expect(res.body.deltas.month.byPlatform.leetcode).toMatchObject({ solved: null, rating: null });
  });

  it("returns an empty shell when nothing is linked", async () => {
    const { userId, cookie } = await createUserWithCookie("none@example.test");
    const res = await request(app).get(`/users/${userId}/progress`).set("Cookie", cookie);
    expect(res.status).toBe(200);
    expect(res.body.platforms).toEqual([]);
  });

  it("counts a streak that ended yesterday and drops one that ended earlier", async () => {
    const { userId, cookie } = await createUserWithCookie("streak@example.test");
    const lc = await account(userId, "leetcode");
    const cf = await account(userId, "codeforces");
    await activity(lc.id, [1, 2, 3]);
    await activity(cf.id, [2, 3]);
    const res = await request(app).get(`/users/${userId}/progress`).set("Cookie", cookie);
    expect(res.body.streaks.byPlatform).toEqual({ leetcode: { current: 3, longest: 3 }, codeforces: { current: 0, longest: 2 } });
    expect(res.body.streaks.combined).toEqual({ current: 3, longest: 3 });
  });

  it("ranks percentiles among visible users, globally and within a batch", async () => {
    const make = async (email: string, score: number, batch: string, visibility: "GLOBAL_AND_GROUPS" | "GROUPS_ONLY" = "GLOBAL_AND_GROUPS") => {
      const { userId, cookie } = await createUserWithCookie(email);
      await prisma.user.update({ where: { id: userId }, data: { batch, leaderboardVisibility: visibility } });
      await prisma.leaderboard.create({ data: { userId, score, rank: 0 } });
      await account(userId, "leetcode");
      return { userId, cookie };
    };
    await make("top@example.test", 90, "2026");
    const me = await make("mid@example.test", 60, "2026");
    await make("low@example.test", 30, "2025");
    await make("lowest@example.test", 10, "2026");
    await make("secret@example.test", 99, "2026", "GROUPS_ONLY");

    const res = await request(app).get(`/users/${me.userId}/progress`).set("Cookie", me.cookie);
    expect(res.body.rankings.status).toBe("ranked");
    // The private user is outside the ranked population everywhere.
    expect(res.body.rankings.global).toEqual({ rank: 2, of: 4, percentile: 67 });
    expect(res.body.rankings.batch).toEqual({ label: "2026", rank: 2, of: 3, percentile: 50 });
  });

  it("serves from the cache until the user's data changes", async () => {
    vi.stubEnv("REDIS_URL", redisUrl());
    await flushRedis();
    const { userId, cookie, lc } = await seedRich();
    const read = async () => (await request(app).get(`/users/${userId}/progress`).set("Cookie", cookie)).body.heatmap.days.length;
    expect(await read()).toBe(14);
    await activity(lc.id, [5]);
    expect(await read()).toBe(14);
    await invalidateProgress(userId);
    expect(await read()).toBe(15);
  });

  it("stays within a loose response-time budget for a heavy user", async () => {
    const { userId, cookie } = await createUserWithCookie("heavy@example.test");
    const accounts = await Promise.all(["leetcode", "codeforces", "codechef"].map((platform) => account(userId, platform)));
    const offsets = Array.from({ length: 730 }, (_, i) => i);
    for (const a of accounts) {
      await activity(a.id, offsets.filter((n) => n % 3 !== 0));
      await prisma.dailyStat.createMany({ data: offsets.map((n) => ({
        linkedAccountId: a.id, date: daysAgo(n), observedAt: daysAgo(n), rating: 1000 + (730 - n), problemsSolved: 500 - Math.floor(n / 2),
        easy: 200, medium: 200, hard: 100,
      })) });
      await prisma.contestResult.createMany({ data: Array.from({ length: 150 }, (_, i) => ({
        linkedAccountId: a.id, platform: a.platform, contestId: `c${i}`, contestName: `Contest ${i}`, date: daysAgo(i * 4),
        rank: i + 1, oldRating: 1000 + i, newRating: 1005 + i,
      })) });
      await prisma.tagStat.createMany({ data: Array.from({ length: 40 }, (_, i) => ({ linkedAccountId: a.id, tag: `tag-${i}`, solvedCount: i + 1 })) });
    }
    await request(app).get(`/users/${userId}/progress?range=all`).set("Cookie", cookie); // warm the connection pool
    const started = performance.now();
    const res = await request(app).get(`/users/${userId}/progress?range=all`).set("Cookie", cookie);
    const elapsed = performance.now() - started;
    expect(res.status).toBe(200);
    expect(res.body.solved.series.leetcode.length).toBeLessThanOrEqual(366);
    // A regression guard against accidental N+1 or full-table work, not a benchmark (see BENCHMARKS.md, M16).
    expect(elapsed).toBeLessThan(1500);
  });
});
