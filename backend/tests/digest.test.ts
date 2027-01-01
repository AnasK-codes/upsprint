import axios from "axios";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildDigest, compareRanks, type RankSnapshot } from "../src/digest/build.js";
import { digestSections, renderDigest } from "../src/digest/render.js";
import { enqueueDigests, processDigestJob, quietDelayMs, weekStartOf } from "../src/digest/service.js";
import { closeRedis } from "../src/config/redis.js";
import { closeQueues, getQueue } from "../src/queues/index.js";
import { DIGEST_QUEUE } from "../src/queues/config.js";
import { app, createAdminWithCookie, createUserWithCookie, prisma, resetDb } from "./helpers.js";
import { redisUrl, resetQueues } from "./queues/helpers.js";

const DAY = 86_400_000;
const now = new Date();
const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
const daysAgo = (n: number) => new Date(today - n * DAY);
const WEEK = weekStartOf(now);

beforeEach(resetDb);
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

const stat = (linkedAccountId: number, n: number, solved: number) =>
  prisma.dailyStat.create({ data: { linkedAccountId, date: daysAgo(n), observedAt: daysAgo(n), problemsSolved: solved } });

async function makeUser(email: string, options: { digest?: boolean; score?: number; batch?: string } = {}) {
  const user = await prisma.user.create({ data: { email, name: "Sam", batch: options.batch ?? null } });
  const account = await prisma.linkedAccount.create({ data: { userId: user.id, platform: "leetcode", username: `lc${user.id}`, verifiedAt: new Date() } });
  if (options.digest !== false) await prisma.notificationPreference.create({ data: { userId: user.id, weeklyDigest: true } });
  if (options.score !== undefined) await prisma.leaderboard.create({ data: { userId: user.id, score: options.score, rank: 0 } });
  return { user, account };
}

describe("week arithmetic", () => {
  it("finds the Monday of any day, including Sundays and month boundaries", () => {
    expect(weekStartOf(new Date("2026-03-02T04:00:00Z"))).toBe("2026-03-02"); // Monday
    expect(weekStartOf(new Date("2026-03-08T23:59:00Z"))).toBe("2026-03-02"); // Sunday
    expect(weekStartOf(new Date("2026-03-01T10:00:00Z"))).toBe("2026-02-23"); // Sunday before
    expect(weekStartOf(new Date("2027-01-01T00:00:00Z"))).toBe("2026-12-28"); // across the year
  });

  it("waits out quiet hours, and not at all outside them", () => {
    const at = new Date("2026-03-02T04:00:00Z");
    expect(quietDelayMs(at, "UTC", null, null)).toBe(0);
    expect(quietDelayMs(at, "UTC", 22 * 60, 7 * 60)).toBe(3 * 3_600_000);
    expect(quietDelayMs(at, "UTC", 9 * 60, 17 * 60)).toBe(0);
  });
});

describe("buildDigest", () => {
  it("compares this week's solved count with last week's, per boundary and per account", async () => {
    const { user, account } = await makeUser("a@example.test");
    await stat(account.id, 20, 100); await stat(account.id, 14, 110); await stat(account.id, 7, 125); await stat(account.id, 0, 133);
    const data = (await buildDigest(user.id, WEEK))!;
    expect(data.solved).toEqual({ thisWeek: 8, lastWeek: 15 });
  });

  it("reports unknown, not zero, when there is not enough history", async () => {
    const { user, account } = await makeUser("a@example.test");
    await stat(account.id, 0, 50);
    expect((await buildDigest(user.id, WEEK))!.solved).toEqual({ thisWeek: null, lastWeek: null });
    await stat(account.id, 7, 40);
    expect((await buildDigest(user.id, WEEK))!.solved).toEqual({ thisWeek: 10, lastWeek: null });
  });

  it("returns nothing for a user with no linked accounts or who does not exist", async () => {
    const bare = await prisma.user.create({ data: { email: "bare@example.test" } });
    expect(await buildDigest(bare.id, WEEK)).toBeNull();
    expect(await buildDigest(999999, WEEK)).toBeNull();
  });

  it("includes only this week's rating changes, contests on followed or linked platforms, and the least practised topic", async () => {
    const { user, account } = await makeUser("a@example.test");
    await prisma.contestResult.createMany({ data: [
      { linkedAccountId: account.id, platform: "leetcode", contestId: "w1", contestName: "Weekly 1", date: daysAgo(2), rank: 5, oldRating: 1400, newRating: 1450 },
      { linkedAccountId: account.id, platform: "leetcode", contestId: "w0", contestName: "Weekly 0", date: daysAgo(15), rank: 5, oldRating: 1300, newRating: 1400 },
      { linkedAccountId: account.id, platform: "leetcode", contestId: "w2", contestName: "Unrated", date: daysAgo(1), rank: 5, oldRating: 1450, newRating: 1450 },
    ] });
    await prisma.tagStat.createMany({ data: ["array", "dp", "graph", "string", "tree", "math", "greedy"].map((tag, i) => ({ linkedAccountId: account.id, tag, solvedCount: 50 - i * 5 })) });
    const soon = (hours: number) => new Date(Date.now() + hours * 3_600_000);
    await prisma.contest.createMany({ data: [
      { platform: "leetcode", externalId: "a", name: "LC soon", startsAt: soon(24), durationSeconds: 5400, url: "https://e.test/a" },
      { platform: "codeforces", externalId: "b", name: "CF not followed", startsAt: soon(24), durationSeconds: 7200, url: "https://e.test/b" },
      { platform: "leetcode", externalId: "c", name: "LC too far", startsAt: soon(24 * 9), durationSeconds: 5400, url: "https://e.test/c" },
      { platform: "leetcode", externalId: "d", name: "LC cancelled", startsAt: soon(30), durationSeconds: 5400, url: "https://e.test/d", status: "CANCELLED" },
    ] });
    const data = (await buildDigest(user.id, WEEK))!;
    expect(data.ratingChanges).toEqual([{ platform: "leetcode", contest: "Weekly 1", oldRating: 1400, newRating: 1450 }]);
    expect(data.contests.map((c) => c.name)).toEqual(["LC soon"]);
    expect(data.focusTopic).toEqual({ tag: expect.any(String), solved: 20 });
    await prisma.notificationPreference.update({ where: { userId: user.id }, data: { followedPlatforms: ["codeforces"] } });
    expect((await buildDigest(user.id, WEEK))!.contests.map((c) => c.name)).toEqual(["LC soon", "CF not followed"]);
  });

  it("measures rank movement against the previous digest, never against nothing", async () => {
    const { user } = await makeUser("me@example.test", { score: 50, batch: "2026" });
    const rival = await makeUser("rival@example.test", { score: 80, batch: "2026", digest: false });
    expect(rival.user.id).toBeGreaterThan(0);
    const group = await prisma.group.create({ data: { name: "Study group", code: "STUDY1" } });
    await prisma.groupMember.createMany({ data: [{ userId: user.id, groupId: group.id }, { userId: rival.user.id, groupId: group.id }] });

    const first = (await buildDigest(user.id, WEEK))!;
    expect(first.rankMoves).toBeNull();
    expect(first.ranks.global).toBe(2);
    expect(first.ranks.groups[String(group.id)]).toMatchObject({ name: "Study group", rank: 2 });

    const lastWeek = new Date(`${WEEK}T00:00:00Z`); lastWeek.setUTCDate(lastWeek.getUTCDate() - 7);
    await prisma.weeklyDigest.create({ data: { userId: user.id, weekStart: lastWeek, status: "SENT", payload: { ranks: { global: 5, batch: 2, groups: { [String(group.id)]: { name: "Study group", rank: 2 } } } } } });
    const second = (await buildDigest(user.id, WEEK))!;
    expect(second.rankMoves).toEqual([{ board: "Global", before: 5, after: 2 }, { board: "Your batch", before: 2, after: 2 }].filter((m) => m.before !== m.after));
    // A digest that never went out is not a baseline.
    await prisma.weeklyDigest.update({ where: { userId_weekStart: { userId: user.id, weekStart: lastWeek } }, data: { status: "FAILED" } });
    expect((await buildDigest(user.id, WEEK))!.rankMoves).toBeNull();
  });

  it("compares snapshots, ignoring boards that are new or unranked", () => {
    const before: RankSnapshot = { global: 10, batch: null, groups: { "1": { name: "A", rank: 3 } } };
    const after: RankSnapshot = { global: 7, batch: 4, groups: { "1": { name: "A", rank: 3 }, "2": { name: "B", rank: 1 } } };
    expect(compareRanks(before, after)).toEqual([{ board: "Global", before: 10, after: 7 }]);
  });
});

describe("rendering", () => {
  const data = (over: Partial<Parameters<typeof renderDigest>[0]> = {}) => ({
    user: { id: 1, name: "Sam <script>", timezone: "Asia/Kolkata" }, weekStart: WEEK, asOf: WEEK,
    solved: { thisWeek: 8, lastWeek: 15 }, streak: { current: 4, longest: 9 },
    ranks: { global: 2, batch: null, groups: {} }, rankMoves: [{ board: "Global", before: 5, after: 2 }],
    ratingChanges: [{ platform: "codeforces", contest: "Round <1>", oldRating: 1100, newRating: 1200 }],
    contests: [{ platform: "leetcode", name: "Weekly 500", startsAt: "2026-03-07T14:30:00Z", url: "https://e.test/w" }],
    focusTopic: { tag: "graphs", solved: 3 }, ...over,
  });

  it("says the same thing in HTML and text, and escapes everything user-controlled", () => {
    const mail = renderDigest(data());
    expect(mail.subject).toBe("You solved 8 problems this week");
    expect(mail.html).not.toContain("<script>");
    expect(mail.html).toContain("Sam &lt;script&gt;");
    expect(mail.html).toContain("Round &lt;1&gt;");
    for (const needle of ["7 problems fewer than last week (15)", "Current streak: 4 days (longest 9)", "Global: #5 to #2 (up 3)", "Codeforces, Round <1>: 1100 to 1200 (+100)", "20:00 GMT+5:30", "graphs is the topic you have practised least"]) {
      expect(mail.text).toContain(needle);
    }
  });

  it("is honest when there is little to say", () => {
    const sections = digestSections(data({ solved: { thisWeek: null, lastWeek: null }, streak: { current: 0, longest: 0 }, rankMoves: null, ratingChanges: [], contests: [], focusTopic: null, ranks: { global: null, batch: null, groups: {} } }));
    expect(sections.map((s) => s.heading)).toEqual(["Your week", "Rank movement"]);
    const text = sections.flatMap((s) => s.lines).join(" ");
    expect(text).toContain("enough history");
    expect(text).toContain("No active streak");
    expect(text).toContain("not on the leaderboard");
    expect(digestSections(data({ rankMoves: [] })).flatMap((s) => s.lines)).toContain("No change in your ranks this week.");
    expect(renderDigest(data({ solved: { thisWeek: 1, lastWeek: 1 } })).subject).toBe("You solved 1 problem this week");
  });
});

describe("processDigestJob", () => {
  const configureEmail = () => { vi.stubEnv("RESEND_API_KEY", "test-key"); vi.stubEnv("EMAIL_FROM", "UpSprint <no-reply@example.test>"); };

  it("sends once, stores the rank snapshot, adds an in-app note, and does nothing the second time", async () => {
    configureEmail();
    const post = vi.spyOn(axios, "post").mockResolvedValue({ data: {} });
    const { user, account } = await makeUser("a@example.test", { score: 10 });
    await stat(account.id, 7, 10); await stat(account.id, 0, 14);
    expect(await processDigestJob({ userId: user.id, weekStart: WEEK })).toBe("sent");
    expect(await processDigestJob({ userId: user.id, weekStart: WEEK })).toBe("duplicate");
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][1]).toMatchObject({ to: ["a@example.test"], subject: "You solved 4 problems this week" });
    const row = await prisma.weeklyDigest.findFirstOrThrow({ where: { userId: user.id } });
    expect(row).toMatchObject({ status: "SENT", attempts: 1 });
    expect(row.emailedAt).not.toBeNull();
    expect((row.payload as { ranks: { global: number } }).ranks.global).toBe(1);
    const notes = await prisma.notification.findMany({ where: { userId: user.id } });
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({ type: "digest", emailPending: false });
  });

  it("sends only to people who opted in", async () => {
    configureEmail();
    const post = vi.spyOn(axios, "post").mockResolvedValue({ data: {} });
    const { user } = await makeUser("a@example.test", { digest: false });
    expect(await processDigestJob({ userId: user.id, weekStart: WEEK })).toBe("skipped");
    await prisma.notificationPreference.create({ data: { userId: user.id, weeklyDigest: false } });
    expect(await processDigestJob({ userId: user.id, weekStart: WEEK })).toBe("skipped");
    expect(post).not.toHaveBeenCalled();
    expect(await prisma.weeklyDigest.count()).toBe(0);
  });

  it("falls back to in-app only when email is not configured, and records why", async () => {
    const post = vi.spyOn(axios, "post").mockResolvedValue({ data: {} });
    const { user } = await makeUser("a@example.test");
    expect(await processDigestJob({ userId: user.id, weekStart: WEEK })).toBe("sent");
    expect(post).not.toHaveBeenCalled();
    expect(await prisma.weeklyDigest.findFirstOrThrow()).toMatchObject({ emailedAt: null, reason: "email not configured; in-app only" });
    expect(await prisma.notification.count({ where: { type: "digest" } })).toBe(1);
  });

  it("skips a user with nothing linked", async () => {
    const user = await prisma.user.create({ data: { email: "bare@example.test" } });
    await prisma.notificationPreference.create({ data: { userId: user.id, weeklyDigest: true } });
    expect(await processDigestJob({ userId: user.id, weekStart: WEEK })).toBe("skipped");
    expect(await prisma.weeklyDigest.findFirstOrThrow()).toMatchObject({ status: "SKIPPED", reason: "nothing linked" });
  });

  it("retries after a provider failure without a second notification, and not while another worker holds it", async () => {
    configureEmail();
    const post = vi.spyOn(axios, "post").mockRejectedValueOnce(new Error("provider down")).mockResolvedValue({ data: {} });
    const { user } = await makeUser("a@example.test");
    await expect(processDigestJob({ userId: user.id, weekStart: WEEK })).rejects.toThrow("provider down");
    expect(await prisma.weeklyDigest.findFirstOrThrow()).toMatchObject({ status: "FAILED", reason: "provider down" });
    expect(await processDigestJob({ userId: user.id, weekStart: WEEK })).toBe("sent");
    expect(post).toHaveBeenCalledTimes(2);
    expect(await prisma.weeklyDigest.findFirstOrThrow()).toMatchObject({ status: "SENT", attempts: 2 });
    expect(await prisma.notification.count({ where: { type: "digest" } })).toBe(1);

    const other = await makeUser("b@example.test");
    await prisma.weeklyDigest.create({ data: { userId: other.user.id, weekStart: new Date(`${WEEK}T00:00:00Z`), status: "PENDING" } });
    expect(await processDigestJob({ userId: other.user.id, weekStart: WEEK })).toBe("duplicate");
    expect(await processDigestJob({ userId: other.user.id, weekStart: WEEK }, new Date(Date.now() + 20 * 60_000))).toBe("sent");
  });

  it("lets two workers race for the same user and week and sends one email", async () => {
    configureEmail();
    const post = vi.spyOn(axios, "post").mockResolvedValue({ data: {} });
    const { user } = await makeUser("a@example.test");
    const results = await Promise.all([processDigestJob({ userId: user.id, weekStart: WEEK }), processDigestJob({ userId: user.id, weekStart: WEEK })]);
    expect(results.sort()).toEqual(["duplicate", "sent"]);
    expect(post).toHaveBeenCalledTimes(1);
  });
});

describe("enqueueDigests", () => {
  beforeEach(async () => { vi.stubEnv("REDIS_URL", redisUrl()); await resetQueues(); });
  afterEach(async () => { await closeQueues(); await closeRedis(); });

  it("queues one job per opted-in user, once per week, delayed past quiet hours", async () => {
    const a = await makeUser("a@example.test");
    const b = await makeUser("b@example.test");
    await makeUser("c@example.test", { digest: false });
    await prisma.notificationPreference.update({ where: { userId: b.user.id }, data: { quietStart: 22 * 60, quietEnd: 7 * 60 } });
    const at = new Date("2026-03-02T04:00:00Z");
    expect(await enqueueDigests(at, 1)).toEqual({ weekStart: "2026-03-02", users: 2 });
    await enqueueDigests(at, 1); // second scheduler replica
    const queue = getQueue(DIGEST_QUEUE);
    const jobs = await queue.getJobs(["waiting", "delayed"]);
    expect(jobs.map((j) => j.id).sort()).toEqual([`digest-${a.user.id}-2026-03-02`, `digest-${b.user.id}-2026-03-02`].sort());
    const delayed = jobs.find((j) => j.data.userId === b.user.id)!;
    expect(delayed.opts.delay).toBe(3 * 3_600_000);
    expect(jobs.find((j) => j.data.userId === a.user.id)!.opts.delay).toBe(0);
  });
});

describe("GET /admin/digest/preview", () => {
  it("is admin only, validates input, and does not send or store anything", async () => {
    const post = vi.spyOn(axios, "post").mockResolvedValue({ data: {} });
    const { user } = await makeUser("a@example.test", { score: 10 });
    const member = await createUserWithCookie("member@example.test");
    const admin = await createAdminWithCookie();

    await request(app).get(`/admin/digest/preview?userId=${user.id}`).expect(401);
    await request(app).get(`/admin/digest/preview?userId=${user.id}`).set("Cookie", member.cookie).expect(403);
    await request(app).get("/admin/digest/preview").set("Cookie", admin.cookie).expect(400);
    await request(app).get("/admin/digest/preview?userId=999999").set("Cookie", admin.cookie).expect(404);

    const json = await request(app).get(`/admin/digest/preview?userId=${user.id}`).set("Cookie", admin.cookie).expect(200);
    expect(json.body.data.user.id).toBe(user.id);
    expect(json.body.subject).toBeTruthy();
    const html = await request(app).get(`/admin/digest/preview?userId=${user.id}&format=html`).set("Cookie", admin.cookie).expect(200);
    expect(html.headers["content-type"]).toContain("text/html");
    expect(html.text).toContain("Open your dashboard");
    expect(post).not.toHaveBeenCalled();
    expect(await prisma.weeklyDigest.count()).toBe(0);
  });
});
