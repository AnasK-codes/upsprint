import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { applyStreakFreeze, listGoals } from "../src/services/goals.js";
import { app, createUserWithCookie, ORIGIN, prisma, resetDb } from "./helpers.js";

const DAY = 86_400_000;
const label = (value: string) => new Date(`${value}T00:00:00Z`);

beforeEach(resetDb);

async function userWith(timezone = "UTC", email = "goals@example.test") {
  const made = await createUserWithCookie(email);
  await prisma.user.update({ where: { id: made.userId }, data: { timezone } });
  return made;
}

const account = (userId: number, platform: string, activitySupported = true) =>
  prisma.linkedAccount.create({ data: { userId, platform, username: `${platform}${userId}`, verifiedAt: new Date(), activitySupported } });
const activity = (linkedAccountId: number, entries: Record<string, number>) =>
  prisma.dailyActivity.createMany({ data: Object.entries(entries).map(([date, count]) => ({ linkedAccountId, date: label(date), count })) });
const goal = (userId: number, data: { period: "DAILY" | "WEEKLY"; target: number; platform?: string; difficulty?: "EASY" | "MEDIUM" | "HARD" }) =>
  prisma.goal.create({ data: { userId, ...data } });

describe("goal progress and timezones", () => {
  // 20:00 UTC on Sunday 1 March 2026 is already Monday 2 March in India.
  const instant = new Date("2026-03-01T20:00:00Z");

  it("counts the day and week in the user's own timezone", async () => {
    const { userId } = await userWith("Asia/Kolkata");
    const lc = await account(userId, "leetcode");
    await activity(lc.id, { "2026-02-27": 4, "2026-03-01": 5, "2026-03-02": 2 });
    await goal(userId, { period: "DAILY", target: 3 });
    await goal(userId, { period: "WEEKLY", target: 10 });

    const result = await listGoals(userId, instant);
    expect(result.today).toBe("2026-03-02");
    const [daily, weekly] = result.goals;
    expect(daily.progress).toMatchObject({ current: 2, done: false, start: "2026-03-02", end: "2026-03-02" });
    // The new local week began on Monday 2 March: Sunday's 5 and Friday's 4 belong to the previous week.
    expect(weekly.progress).toMatchObject({ current: 2, start: "2026-03-02", end: "2026-03-08" });
  });

  it("counts the same instant as still Sunday for a user in UTC", async () => {
    const { userId } = await userWith("UTC");
    const lc = await account(userId, "leetcode");
    await activity(lc.id, { "2026-02-27": 4, "2026-03-01": 5, "2026-03-02": 2 });
    await goal(userId, { period: "DAILY", target: 3 });
    await goal(userId, { period: "WEEKLY", target: 9 });
    const [daily, weekly] = (await listGoals(userId, instant)).goals;
    expect(daily.progress).toMatchObject({ current: 5, done: true });
    expect(weekly.progress).toMatchObject({ current: 9, done: true, start: "2026-02-23", end: "2026-03-01" }); // 4 + 5, not Monday's 2
  });

  it("scopes goals to a platform and flags platforms without daily activity", async () => {
    const { userId } = await userWith("UTC");
    const lc = await account(userId, "leetcode");
    const cf = await account(userId, "codeforces");
    await account(userId, "codechef", false);
    await activity(lc.id, { "2026-03-01": 3 });
    await activity(cf.id, { "2026-03-01": 4 });
    await goal(userId, { period: "DAILY", target: 5, platform: "codeforces" });
    await goal(userId, { period: "DAILY", target: 5 });
    await goal(userId, { period: "DAILY", target: 5, platform: "codechef" });
    await goal(userId, { period: "WEEKLY", target: 5, platform: "leetcode" });
    const [forCf, any, forCc, weeklyLc] = (await listGoals(userId, instant)).goals.map((item) => item.progress);
    expect(forCf.current).toBe(4);
    expect(any.current).toBe(7);
    expect(forCc).toMatchObject({ status: "unavailable", current: null });
    expect(weeklyLc.current).toBe(3);
  });

  it("measures difficulty goals against the last snapshot before the local period began", async () => {
    const { userId } = await userWith("Asia/Kolkata");
    const lc = await account(userId, "leetcode");
    await prisma.platformStatsCurrent.create({ data: { linkedAccountId: lc.id, easy: 55, medium: 40, hard: 9, updatedAt: instant } });
    const snapshot = (createdAt: string, easy: number) => prisma.platformSnapshot.create({
      data: { linkedAccountId: lc.id, createdAt: new Date(createdAt), rawData: { easy, medium: 38, hard: 9 } },
    });
    // Local midnight on 2 March in India is 18:30 UTC on 1 March: 18:00 is before it, 19:00 is after it.
    await snapshot("2026-03-01T18:00:00Z", 50);
    await snapshot("2026-03-01T19:00:00Z", 53);
    await goal(userId, { period: "DAILY", target: 5, difficulty: "EASY", platform: "leetcode" });
    await goal(userId, { period: "DAILY", target: 2, difficulty: "MEDIUM", platform: "leetcode" });
    // The weekly baseline would need a snapshot before Monday 2 March 18:30 UTC the previous day. That exists, so it matches the daily one.
    await goal(userId, { period: "WEEKLY", target: 10, difficulty: "EASY", platform: "leetcode" });
    const [easy, medium, weekly] = (await listGoals(userId, instant)).goals.map((item) => item.progress);
    expect(easy).toMatchObject({ status: "ok", current: 5, done: true });
    expect(medium).toMatchObject({ current: 2, done: true });
    expect(weekly).toMatchObject({ current: 5, done: false });
  });

  it("does not guess when there is no history from before the period", async () => {
    const { userId } = await userWith("UTC");
    const lc = await account(userId, "leetcode");
    await prisma.platformStatsCurrent.create({ data: { linkedAccountId: lc.id, easy: 55, medium: 40, hard: 9, updatedAt: instant } });
    await prisma.platformSnapshot.create({ data: { linkedAccountId: lc.id, createdAt: new Date("2026-02-28T22:00:00Z"), rawData: { easy: 50, medium: 38, hard: 9 } } });
    await goal(userId, { period: "DAILY", target: 3, difficulty: "EASY", platform: "leetcode" });
    await goal(userId, { period: "WEEKLY", target: 3, difficulty: "EASY", platform: "leetcode" });
    const [daily, weekly] = (await listGoals(userId, instant)).goals.map((item) => item.progress);
    expect(daily).toMatchObject({ status: "ok", current: 5 });
    // The week began before the only snapshot, so a weekly baseline is unknown, not zero.
    expect(weekly).toMatchObject({ status: "unavailable", current: null, done: false });
  });
});

describe("goal endpoints", () => {
  it("requires sign-in", async () => {
    expect((await request(app).get("/users/me/goals")).status).toBe(401);
    expect((await request(app).post("/users/me/streak-freeze").set("Origin", ORIGIN)).status).toBe(401);
  });

  it("creates, edits and archives goals, and validates input", async () => {
    const { userId, cookie } = await userWith();
    await account(userId, "leetcode");
    const post = (body: unknown) => request(app).post("/users/me/goals").set("Cookie", cookie).set("Origin", ORIGIN).send(body as object);

    const created = await post({ period: "DAILY", target: 3 });
    expect(created.status).toBe(201);
    expect(created.body.goals).toHaveLength(1);
    expect((await post({ period: "DAILY", target: 4 })).status).toBe(409); // same shape
    expect((await post({ period: "DAILY", target: 0 })).status).toBe(400);
    expect((await post({ period: "DAILY", target: 501 })).status).toBe(400);
    expect((await post({ period: "MONTHLY", target: 5 })).status).toBe(400);
    expect((await post({ period: "DAILY", target: 2, platform: "hackerrank" })).status).toBe(400);
    expect((await post({ period: "DAILY", target: 2, platform: "codeforces", difficulty: "HARD" })).status).toBe(400);
    const hard = await post({ period: "WEEKLY", target: 2, difficulty: "HARD" });
    expect(hard.status).toBe(201);
    expect(hard.body.goals.at(-1)).toMatchObject({ platform: "leetcode", difficulty: "HARD" });

    const id = created.body.goals[0].id;
    const edited = await request(app).patch(`/users/me/goals/${id}`).set("Cookie", cookie).set("Origin", ORIGIN).send({ target: 8 });
    expect(edited.body.goals[0].target).toBe(8);
    const removed = await request(app).delete(`/users/me/goals/${id}`).set("Cookie", cookie).set("Origin", ORIGIN);
    expect(removed.body.goals.map((item: { id: number }) => item.id)).not.toContain(id);
    expect(await prisma.goal.count({ where: { id, archivedAt: { not: null } } })).toBe(1);
  });

  it("creates one goal when the same request arrives several times at once", async () => {
    const { userId, cookie } = await userWith();
    const add = () => request(app).post("/users/me/goals").set("Cookie", cookie).set("Origin", ORIGIN).send({ period: "DAILY", target: 2 });
    const statuses = (await Promise.all([add(), add(), add(), add()])).map((res) => res.status).sort();
    expect(statuses.filter((status) => status === 409)).toHaveLength(3);
    expect(await prisma.goal.count({ where: { userId } })).toBe(1);
  });

  it("limits active goals and keeps other people's goals out of reach", async () => {
    const { userId, cookie } = await userWith();
    const other = await userWith("UTC", "other@example.test");
    for (let target = 1; target <= 10; target++) await goal(userId, { period: target % 2 ? "DAILY" : "WEEKLY", target, platform: target <= 4 ? ["leetcode", "codeforces"][target % 2] : undefined });
    const otherGoal = await goal(other.userId, { period: "DAILY", target: 2 });
    await prisma.goal.deleteMany({ where: { userId, platform: null } }); // keep the shape unique below
    const count = await prisma.goal.count({ where: { userId } });
    await prisma.goal.createMany({ data: Array.from({ length: 10 - count }, (_, i) => ({ userId, period: "WEEKLY" as const, target: i + 1, platform: ["leetcode", "codeforces", "codechef"][i % 3], difficulty: i < 3 ? null : "EASY" as const })) });
    const res = await request(app).post("/users/me/goals").set("Cookie", cookie).set("Origin", ORIGIN).send({ period: "DAILY", target: 9, platform: "codechef" });
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/up to 10/);
    const patch = await request(app).patch(`/users/me/goals/${otherGoal.id}`).set("Cookie", cookie).set("Origin", ORIGIN).send({ target: 99 });
    expect(patch.status).toBe(404);
    expect((await request(app).delete(`/users/me/goals/${otherGoal.id}`).set("Cookie", cookie).set("Origin", ORIGIN)).status).toBe(404);
    expect((await prisma.goal.findUniqueOrThrow({ where: { id: otherGoal.id } })).target).toBe(2);
  });
});

describe("streak freeze", () => {
  async function runWithGap() {
    const { userId, cookie } = await userWith("UTC", "freeze@example.test");
    const lc = await account(userId, "leetcode");
    const today = Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate());
    // Active three and two days ago, nothing yesterday.
    await prisma.dailyActivity.createMany({ data: [3, 2].map((n) => ({ linkedAccountId: lc.id, date: new Date(today - n * DAY), count: 2 })) });
    return { userId, cookie, lc, today };
  }

  it("spends the weekly freeze to keep the combined streak alive", async () => {
    const { userId, cookie, today } = await runWithGap();
    const before = await request(app).get("/users/me/goals").set("Cookie", cookie);
    expect(before.body.freeze).toMatchObject({ usedThisWeek: 0, eligibleDate: new Date(today - DAY).toISOString().slice(0, 10) });

    const res = await request(app).post("/users/me/streak-freeze").set("Cookie", cookie).set("Origin", ORIGIN).send({});
    expect(res.status).toBe(201);
    expect(res.body.freeze.frozenDays).toContain(new Date(today - DAY).toISOString().slice(0, 10));
    expect(res.body.freeze.eligibleDate).toBeNull();
    // Two active days; the frozen day keeps the run alive without being counted.
    expect(await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { combinedStreak: true, combinedActiveDays: true } }))
      .toEqual({ combinedStreak: 2, combinedActiveDays: 2 });
    expect((await request(app).post("/users/me/streak-freeze").set("Cookie", cookie).set("Origin", ORIGIN).send({})).status).toBe(409);
  });

  it("shows the bridged streak on the progress dashboard", async () => {
    const { userId, cookie, lc, today } = await runWithGap();
    await prisma.dailyActivity.create({ data: { linkedAccountId: lc.id, date: new Date(today), count: 1 } });
    const progress = async () => (await request(app).get(`/users/${userId}/progress`).set("Cookie", cookie)).body.streaks.combined;
    expect(await progress()).toEqual({ current: 1, longest: 2 });
    await request(app).post("/users/me/streak-freeze").set("Cookie", cookie).set("Origin", ORIGIN).send({});
    expect(await progress()).toEqual({ current: 3, longest: 3 });
  });

  it("lets only one of two simultaneous requests through", async () => {
    const { userId } = await runWithGap();
    const results = await Promise.allSettled([applyStreakFreeze(userId, undefined), applyStreakFreeze(userId, undefined)]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(await prisma.streakFreeze.count({ where: { userId } })).toBe(1);
  });

  it("applies the weekly quota to the week of the frozen day", async () => {
    const { userId, lc } = await userWith("UTC", "week@example.test").then(async (made) => ({ ...made, lc: await account(made.userId, "leetcode") }));
    await activity(lc.id, { "2026-03-01": 2, "2026-03-02": 2, "2026-03-06": 2, "2026-03-07": 2 });
    // Wednesday 4 March: Tuesday is missed and protected.
    await applyStreakFreeze(userId, undefined, new Date("2026-03-04T12:00:00Z"));
    expect((await prisma.user.findUniqueOrThrow({ where: { id: userId } })).combinedStreak).toBe(2);
    // Monday 9 March: Sunday 8 March is missed, but it belongs to the week whose freeze is spent.
    await expect(applyStreakFreeze(userId, undefined, new Date("2026-03-09T12:00:00Z"))).rejects.toMatchObject({ status: 409, message: /already used/ });
    // Asking for a date outside the window or a day that was active is rejected with a clear message.
    await expect(applyStreakFreeze(userId, "2026-03-05", new Date("2026-03-09T12:00:00Z"))).rejects.toMatchObject({ status: 400 });
    await expect(applyStreakFreeze(userId, "2026-03-06", new Date("2026-03-08T12:00:00Z"))).rejects.toMatchObject({ status: 409, message: /active/ });
  });

  it("uses the user's timezone to decide which day is yesterday", async () => {
    const { userId } = await userWith("Asia/Kolkata", "ist@example.test");
    const lc = await account(userId, "leetcode");
    await activity(lc.id, { "2026-03-01": 2 });
    // At 20:00 UTC on 2 March it is already 3 March in India, so the missed day to protect is 2 March, not 1 March.
    const { date } = await applyStreakFreeze(userId, undefined, new Date("2026-03-02T20:00:00Z"));
    expect(date).toBe("2026-03-02");
    // For a UTC user at the same instant it is still 2 March, and the missed day is 1 March (which was active), so nothing to protect.
    const utc = await userWith("UTC", "utc@example.test");
    const utcAccount = await account(utc.userId, "leetcode");
    await activity(utcAccount.id, { "2026-03-01": 2 });
    await expect(applyStreakFreeze(utc.userId, undefined, new Date("2026-03-02T20:00:00Z"))).rejects.toMatchObject({ status: 409 });
  });
});
