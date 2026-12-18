import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { awardBadges, syncBadgeCatalog } from "../src/badges/engine.js";
import { backfillBadges } from "../src/badges/backfill.js";
import { computeMetrics } from "../src/badges/metrics.js";
import { BADGE_RULES, satisfied, type Metrics } from "../src/badges/rules.js";
import { emitEvent } from "../src/events/outbox.js";
import { drainOutbox } from "../src/events/relay.js";
import { badgeEngine } from "../src/events/registry.js";
import { InlineTransport } from "../src/events/transport.js";
import { app, createUserWithCookie, ORIGIN, prisma, resetDb, seedRankedUser } from "./helpers.js";

beforeEach(async () => { await resetDb(); await syncBadgeCatalog(); vi.stubEnv("EVENT_BACKBONE", "on"); });

const DAY = 86_400_000;
const codes = async (userId: number) => (await prisma.userBadge.findMany({ where: { userId }, include: { badge: true } })).map((row) => row.badge.code).sort();
const account = (userId: number, platform: string, extra: object = {}) =>
  prisma.linkedAccount.create({ data: { userId, platform, username: `${platform}${userId}`, verifiedAt: new Date(), ...extra } });
const stats = (linkedAccountId: number, problemsSolved: number) =>
  prisma.platformStatsCurrent.create({ data: { linkedAccountId, rating: 1500, problemsSolved, updatedAt: new Date() } });

describe("rules", () => {
  const none: Metrics = { streak: 0, solved: 0, contests: 0, ratingGain30d: 0, platformsInOneDay: 0, batchRank: null };
  it("compares against the threshold and never awards on an unknown metric", () => {
    const rule = (code: string) => BADGE_RULES.find((r) => r.code === code)!;
    expect(satisfied(rule("streak-7"), { ...none, streak: 6 })).toBe(false);
    expect(satisfied(rule("streak-7"), { ...none, streak: 7 })).toBe(true);
    expect(satisfied(rule("batch-top-10"), { ...none, batchRank: 10 })).toBe(true);
    expect(satisfied(rule("batch-top-10"), { ...none, batchRank: 11 })).toBe(false);
    expect(satisfied(rule("batch-top-10"), none)).toBe(false);
  });
  it("has unique codes and a synced catalog", async () => {
    expect(new Set(BADGE_RULES.map((r) => r.code)).size).toBe(BADGE_RULES.length);
    expect(await prisma.badge.count()).toBe(BADGE_RULES.length);
    await syncBadgeCatalog();
    expect(await prisma.badge.count()).toBe(BADGE_RULES.length);
  });
});

describe("awarding", () => {
  it("awards the 7, 30 and 100 day streak badges at the right thresholds", async () => {
    const { user } = await seedRankedUser({ email: "streak@example.test", rating: 1000 });
    const set = (combinedStreak: number) => prisma.user.update({ where: { id: user.id }, data: { combinedStreak } });
    await set(6); expect(await awardBadges(user.id)).toEqual([]);
    await set(7); expect(await awardBadges(user.id)).toEqual(["streak-7"]);
    await set(30); expect(await awardBadges(user.id)).toEqual(["streak-30"]);
    await set(120); expect(await awardBadges(user.id)).toEqual(["streak-100"]);
    // A broken streak does not take badges back.
    await set(0); await awardBadges(user.id);
    expect(await codes(user.id)).toEqual(["streak-100", "streak-30", "streak-7"]);
  });

  it("counts problems solved on verified accounts only", async () => {
    const { user } = await seedRankedUser({ email: "solved@example.test", rating: 1000 });
    const verified = await account(user.id, "codeforces"); await stats(verified.id, 80);
    const unverified = await account(user.id, "codechef", { verifiedAt: null }); await stats(unverified.id, 900);
    expect(await awardBadges(user.id)).toEqual([]);
    await prisma.platformStatsCurrent.update({ where: { linkedAccountId: verified.id }, data: { problemsSolved: 520 } });
    expect((await awardBadges(user.id)).sort()).toEqual(["solved-100", "solved-500"]);
  });

  it("awards first contest, and a rating gain only from contests in the last 30 days", async () => {
    const { user } = await seedRankedUser({ email: "contest@example.test", rating: 1000 });
    const cf = await account(user.id, "codeforces");
    const contest = (contestId: string, daysAgo: number, oldRating: number, newRating: number) => prisma.contestResult.create({
      data: { linkedAccountId: cf.id, platform: "codeforces", contestId, contestName: contestId, date: new Date(Date.now() - daysAgo * DAY), rank: 10, oldRating, newRating },
    });
    await contest("old", 90, 1000, 1300);
    expect(await awardBadges(user.id)).toEqual(["first-contest"]);
    await contest("recent-a", 10, 1300, 1360);
    expect(await awardBadges(user.id)).toEqual([]);
    await contest("recent-b", 3, 1360, 1410);
    expect(await awardBadges(user.id)).toEqual(["rating-plus-100"]);
  });

  it("awards the three-platform day only when all three are on the same date", async () => {
    const { user } = await seedRankedUser({ email: "hat@example.test", rating: 1000 });
    const accounts = await Promise.all(["leetcode", "codeforces", "codechef"].map((p) => account(user.id, p, p === "leetcode" ? {} : {})));
    const day = (n: number) => new Date(Date.UTC(2026, 2, n));
    await prisma.dailyActivity.createMany({ data: [
      { linkedAccountId: accounts[0].id, date: day(1), count: 1 }, { linkedAccountId: accounts[1].id, date: day(2), count: 1 }, { linkedAccountId: accounts[2].id, date: day(3), count: 1 },
    ] });
    // seedRankedUser already linked a leetcode account, which has no activity: still no hat trick.
    expect(await awardBadges(user.id)).toEqual([]);
    await prisma.dailyActivity.createMany({ data: [{ linkedAccountId: accounts[1].id, date: day(1), count: 2 }, { linkedAccountId: accounts[2].id, date: day(1), count: 2 }] });
    expect(await awardBadges(user.id)).toEqual(["three-platforms-one-day"]);
  });

  it("ranks within the batch, ignores hidden users, and needs a batch of at least 10", async () => {
    const users: Array<{ id: number }> = [];
    for (let i = 0; i < 12; i++) users.push((await seedRankedUser({ email: `b${i}@example.test`, rating: 1000 + i * 10, batch: "2026" })).user);
    const scores = users.map((user, i) => prisma.leaderboard.create({ data: { userId: user.id, score: i + 1, rank: 0 } }));
    await Promise.all(scores);
    const rankOf = async (index: number) => (await computeMetrics(prisma, users[index].id)).batchRank;
    expect(await rankOf(11)).toBe(1);
    expect(await rankOf(2)).toBe(10);
    expect(await rankOf(1)).toBe(11);
    expect(await awardBadges(users[2].id)).toContain("batch-top-10");
    expect(await awardBadges(users[1].id)).not.toContain("batch-top-10");
    // Hiding the leaders from the public board moves everyone else up.
    await prisma.user.update({ where: { id: users[11].id }, data: { leaderboardVisibility: "GROUPS_ONLY" } });
    expect(await rankOf(1)).toBe(10);
    expect(await rankOf(11)).toBeNull();

    const small = await seedRankedUser({ email: "small@example.test", rating: 2000, batch: "2030" });
    await prisma.leaderboard.create({ data: { userId: small.user.id, score: 99, rank: 0 } });
    expect((await computeMetrics(prisma, small.user.id)).batchRank).toBeNull();
  });

  it("is idempotent and announces each award once", async () => {
    const { user } = await seedRankedUser({ email: "once@example.test", rating: 1000 });
    await prisma.user.update({ where: { id: user.id }, data: { combinedStreak: 8 } });
    expect(await awardBadges(user.id)).toEqual(["streak-7"]);
    expect(await awardBadges(user.id)).toEqual([]);
    const outbox = await prisma.outboxEvent.findMany({ where: { type: "badge.awarded" } });
    expect(outbox).toHaveLength(1);
    expect(outbox[0].payload).toEqual({ badgeCode: "streak-7", badgeName: "One week" });
    expect(await awardBadges(user.id)).toEqual([]);
    expect(await prisma.userBadge.count()).toBe(1);
  });

  it("awards in parallel without duplicates", async () => {
    const { user } = await seedRankedUser({ email: "race@example.test", rating: 1000 });
    await prisma.user.update({ where: { id: user.id }, data: { combinedStreak: 8 } });
    const results = await Promise.all([awardBadges(user.id), awardBadges(user.id), awardBadges(user.id)]);
    expect(results.flat()).toEqual(["streak-7"]);
    expect(await prisma.outboxEvent.count({ where: { type: "badge.awarded" } })).toBe(1);
  });
});

describe("consumer", () => {
  it("awards from an event and emits badge.awarded, even when the event is delivered twice", async () => {
    const { user } = await seedRankedUser({ email: "evt@example.test", rating: 1000 });
    await prisma.user.update({ where: { id: user.id }, data: { combinedStreak: 9 } });
    await prisma.$transaction((tx) => emitEvent(tx, "user.activity", user.id, { currentStreak: 9, activeDays: 9 }));
    const transport = new InlineTransport(() => [badgeEngine]);
    await drainOutbox(transport);
    expect(await codes(user.id)).toEqual(["streak-7"]);
    await prisma.outboxEvent.updateMany({ where: { type: "user.activity" }, data: { publishedAt: null } });
    await drainOutbox(transport);
    expect(await prisma.outboxEvent.count({ where: { type: "badge.awarded" } })).toBe(1);
  });
});

describe("backfill", () => {
  it("awards existing qualifiers silently by default and resumes safely", async () => {
    const a = await seedRankedUser({ email: "a@example.test", rating: 1000 });
    const b = await seedRankedUser({ email: "b@example.test", rating: 1000 });
    await prisma.user.updateMany({ data: { combinedStreak: 31 } });
    await prisma.user.create({ data: { email: "no-accounts@example.test", combinedStreak: 99 } });
    const first = await backfillBadges({ batch: 1 });
    expect(first).toEqual({ users: 2, awarded: 4 });
    expect(await codes(a.user.id)).toEqual(["streak-30", "streak-7"]);
    expect(await prisma.outboxEvent.count({ where: { type: "badge.awarded" } })).toBe(0);
    expect(await backfillBadges({ announce: true })).toEqual({ users: 2, awarded: 0 });
    await prisma.userBadge.deleteMany({ where: { userId: b.user.id } });
    expect(await backfillBadges({ announce: true })).toEqual({ users: 2, awarded: 2 });
    expect(await prisma.outboxEvent.count({ where: { type: "badge.awarded" } })).toBe(2);
  });
});

describe("GET /users/:id/badges", () => {
  it("shows locked badges to the owner only, and hides users who are hidden from public boards", async () => {
    const { user } = await seedRankedUser({ email: "api@example.test", rating: 1000 });
    await prisma.user.update({ where: { id: user.id }, data: { combinedStreak: 8 } });
    await awardBadges(user.id);
    const { generateToken } = await import("../src/controllers/auth.controller.js");
    const cookie = `token=${generateToken(user.id)}`;

    const owner = await request(app).get(`/users/${user.id}/badges`).set("Cookie", cookie).expect(200);
    expect(owner.body.earned.map((b: { code: string }) => b.code)).toEqual(["streak-7"]);
    expect(owner.body.locked.length).toBe(BADGE_RULES.length - 1);

    const publicView = await request(app).get(`/users/${user.id}/badges`).expect(200);
    expect(publicView.body.earned).toHaveLength(1);
    expect(publicView.body.locked).toEqual([]);

    await prisma.user.update({ where: { id: user.id }, data: { leaderboardVisibility: "GROUPS_ONLY" } });
    await request(app).get(`/users/${user.id}/badges`).expect(404);
    await request(app).get(`/users/${user.id}/badges`).set("Cookie", cookie).expect(200);
    await request(app).get("/users/999999/badges").expect(404);
    const { cookie: other } = await createUserWithCookie("other@example.test");
    await request(app).get(`/users/${user.id}/badges`).set("Cookie", other).set("Origin", ORIGIN).expect(404);
  });
});
