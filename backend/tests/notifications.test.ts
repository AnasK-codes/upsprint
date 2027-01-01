import { type AddressInfo } from "node:net";
import axios from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { generateToken } from "../src/controllers/auth.controller.js";
import { deliver } from "../src/events/consumers.js";
import { notificationService } from "../src/events/registry.js";
import type { EventEnvelope } from "../src/events/schemas.js";
import { rankMessage } from "../src/notifications/consumer.js";
import { renderEmail } from "../src/notifications/email.js";
import { inQuietHours } from "../src/notifications/preferences.js";
import { cancelRemindersForCancelledContests, dispatchReminders, generateReminders, syncUserReminders } from "../src/notifications/reminders.js";
import { closeNotificationStreams } from "../src/notifications/stream.js";
import { closeRedis } from "../src/config/redis.js";
import { dispatchEmails, HOURLY_LIMIT, notify } from "../src/notifications/service.js";
import { runNotifyTick } from "../src/notifications/tick.js";
import { app, ORIGIN, prisma, resetDb } from "./helpers.js";

beforeEach(resetDb);
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

const NOW = new Date("2026-03-01T12:00:00Z");
const hours = (n: number) => new Date(NOW.getTime() + n * 3_600_000);
let counter = 0;
async function makeUser(options: { timezone?: string; platforms?: string[] } = {}) {
  counter++;
  const user = await prisma.user.create({ data: { email: `n${counter}@example.test`, timezone: options.timezone ?? "UTC" } });
  for (const platform of options.platforms ?? ["codeforces"]) {
    await prisma.linkedAccount.create({ data: { userId: user.id, platform, username: `${platform}${user.id}`, verifiedAt: new Date() } });
  }
  return user;
}
const contest = (externalId: string, startsAt: Date, platform = "codeforces") =>
  prisma.contest.create({ data: { platform, externalId, name: `Contest ${externalId}`, startsAt, durationSeconds: 7200, url: `https://e.test/${externalId}` } });
const reminders = (userId: number) => prisma.contestReminder.findMany({ where: { userId }, orderBy: { id: "asc" } });
const prefs = (userId: number, data: object = {}) => prisma.notificationPreference.upsert({ where: { userId }, create: { userId, ...data }, update: data });

describe("reminders", () => {
  it("reminds users of platforms they verified, and of ones they follow, but not others", async () => {
    const cf = await makeUser({ platforms: ["codeforces"] });
    const lc = await makeUser({ platforms: ["leetcode"] });
    const follower = await makeUser({ platforms: ["leetcode"] });
    await prefs(follower.id, { followedPlatforms: ["codeforces"] });
    await contest("c1", hours(48));
    await generateReminders({ now: NOW });
    expect((await reminders(cf.id)).map((r) => r.minutes)).toEqual([60]);
    expect(await reminders(lc.id)).toHaveLength(0);
    expect(await reminders(follower.id)).toHaveLength(1);
    expect((await reminders(cf.id))[0].remindAt).toEqual(hours(47));
  });

  it("never duplicates, and moves the pending reminder when the contest is rescheduled", async () => {
    const user = await makeUser();
    const c = await contest("c1", hours(48));
    await generateReminders({ now: NOW });
    await generateReminders({ now: NOW });
    expect(await reminders(user.id)).toHaveLength(1);
    await prisma.contest.update({ where: { id: c.id }, data: { startsAt: hours(72) } });
    await generateReminders({ now: NOW });
    const rows = await reminders(user.id);
    expect(rows).toHaveLength(1);
    expect(rows[0].remindAt).toEqual(hours(71));
  });

  it("does not move a reminder that was already sent", async () => {
    const user = await makeUser();
    const c = await contest("c1", hours(2));
    await generateReminders({ now: NOW });
    const later = hours(1.5);
    expect(await dispatchReminders(later)).toBe(1);
    await prisma.contest.update({ where: { id: c.id }, data: { startsAt: hours(30) } });
    await generateReminders({ now: later });
    const [row] = await reminders(user.id);
    expect(row.sentAt).not.toBeNull();
    expect(row.remindAt).toEqual(hours(1));
  });

  it("cancels pending reminders for a cancelled contest", async () => {
    const user = await makeUser();
    const c = await contest("c1", hours(48));
    await generateReminders({ now: NOW });
    await prisma.contest.update({ where: { id: c.id }, data: { status: "CANCELLED" } });
    await cancelRemindersForCancelledContests(NOW);
    expect((await reminders(user.id))[0].cancelledAt).not.toBeNull();
    expect(await dispatchReminders(hours(48))).toBe(0);
    expect(await prisma.notification.count()).toBe(0);
  });

  it("honors chosen lead times, and rebuilds them when preferences change", async () => {
    const user = await makeUser();
    await contest("c1", hours(48));
    await prefs(user.id, { reminderMinutes: [30, 1440] });
    await generateReminders({ now: NOW });
    expect((await reminders(user.id)).map((r) => r.minutes)).toEqual([30, 1440]);
    await prefs(user.id, { reminderMinutes: [10] });
    await syncUserReminders(user.id, NOW);
    const rows = await reminders(user.id);
    expect(rows.filter((r) => !r.cancelledAt).map((r) => r.minutes)).toEqual([10]);
    expect(rows.filter((r) => r.cancelledAt).map((r) => r.minutes)).toEqual([30, 1440]);
    await prefs(user.id, { reminderMinutes: [30] });
    await syncUserReminders(user.id, NOW);
    expect((await reminders(user.id)).filter((r) => !r.cancelledAt).map((r) => r.minutes)).toEqual([30]);
  });

  it("skips users who turned reminders off, and lead times already in the past", async () => {
    const off = await makeUser();
    await prefs(off.id, { types: { "contest.reminder": false } });
    const soon = await makeUser();
    await prefs(soon.id, { reminderMinutes: [60, 1440] });
    await contest("c1", hours(5));
    await generateReminders({ now: NOW });
    expect(await reminders(off.id)).toHaveLength(0);
    expect((await reminders(soon.id)).map((r) => r.minutes)).toEqual([60]);
  });

  it("sends each due reminder once, in the user's timezone, and drops it if the contest already began", async () => {
    const ist = await makeUser({ timezone: "Asia/Kolkata" });
    const utc = await makeUser({ timezone: "UTC" });
    await contest("c1", new Date("2026-03-01T14:00:00Z"));
    await generateReminders({ now: NOW });
    expect(await dispatchReminders(new Date("2026-03-01T12:30:00Z"))).toBe(0);
    expect(await dispatchReminders(new Date("2026-03-01T13:05:00Z"))).toBe(2);
    expect(await dispatchReminders(new Date("2026-03-01T13:06:00Z"))).toBe(0);
    const [a, b] = await Promise.all([ist, utc].map((u) => prisma.notification.findFirstOrThrow({ where: { userId: u.id } })));
    expect(a.title).toBe("Contest c1 starts in 1 hour");
    expect(a.body).toContain("19:30");
    expect(b.body).toContain("14:00");

    const late = await makeUser();
    await contest("c2", hours(3));
    await generateReminders({ userId: late.id, now: NOW });
    expect(await dispatchReminders(hours(4))).toBe(0);
    expect((await reminders(late.id)).every((r) => r.cancelledAt !== null)).toBe(true);
  });

  it("claims reminders so two workers never send the same one", async () => {
    await makeUser(); await makeUser();
    await contest("c1", hours(2));
    await generateReminders({ now: NOW });
    const results = await Promise.all([dispatchReminders(hours(1.5)), dispatchReminders(hours(1.5))]);
    expect(results.reduce((a, b) => a + b, 0)).toBe(2);
    expect(await prisma.notification.count()).toBe(2);
  });
});

describe("notify", () => {
  const send = (userId: number, n: number, type: "badge.awarded" | "rank.changed" = "badge.awarded", now = NOW) =>
    notify(userId, { type, title: `t${n}`, body: "b", dedupeKey: `k${n}` }, now);

  it("creates once per dedupe key", async () => {
    const user = await makeUser();
    expect(await send(user.id, 1)).toBe("created");
    expect(await send(user.id, 1)).toBe("duplicate");
    expect(await prisma.notification.count()).toBe(1);
  });

  it("respects per-type switches and the in-app and email channels", async () => {
    const user = await makeUser();
    await prefs(user.id, { types: { "badge.awarded": false } });
    expect(await send(user.id, 1)).toBe("disabled");
    expect(await send(user.id, 2, "rank.changed")).toBe("created");
    await prefs(user.id, { inApp: false, email: false });
    expect(await send(user.id, 3, "rank.changed")).toBe("disabled");
    await prefs(user.id, { inApp: false, email: true });
    expect(await send(user.id, 4, "rank.changed")).toBe("created");
    const emailOnly = await prisma.notification.findFirstOrThrow({ where: { dedupeKey: "k4" } });
    expect(emailOnly.readAt).not.toBeNull();
    expect(emailOnly.emailPending).toBe(true);
  });

  it("rolls bursts up into one notification and never rolls up reminders", async () => {
    const user = await makeUser();
    for (let i = 1; i <= HOURLY_LIMIT; i++) expect(await send(user.id, i)).toBe("created");
    expect(await send(user.id, 100)).toBe("rolled-up");
    expect(await send(user.id, 101)).toBe("rolled-up");
    const rollup = await prisma.notification.findFirstOrThrow({ where: { dedupeKey: { startsWith: "rollup:" } } });
    expect(rollup.body).toBe("2 more updates this hour");
    expect(await prisma.notification.count()).toBe(HOURLY_LIMIT + 1);
    expect(await notify(user.id, { type: "contest.reminder", title: "r", body: "b", dedupeKey: "r1" }, NOW)).toBe("created");
    // An hour later the limit resets.
    expect(await send(user.id, 200, "badge.awarded", hours(2))).toBe("created");
  });
});

describe("quiet hours", () => {
  it("handles windows inside a day, across midnight, and in other timezones", () => {
    const at = (iso: string) => new Date(iso);
    expect(inQuietHours(at("2026-03-01T03:00:00Z"), "UTC", null, null)).toBe(false);
    expect(inQuietHours(at("2026-03-01T13:00:00Z"), "UTC", 12 * 60, 14 * 60)).toBe(true);
    expect(inQuietHours(at("2026-03-01T14:00:00Z"), "UTC", 12 * 60, 14 * 60)).toBe(false);
    expect(inQuietHours(at("2026-03-01T23:30:00Z"), "UTC", 22 * 60, 7 * 60)).toBe(true);
    expect(inQuietHours(at("2026-03-02T06:59:00Z"), "UTC", 22 * 60, 7 * 60)).toBe(true);
    expect(inQuietHours(at("2026-03-02T07:00:00Z"), "UTC", 22 * 60, 7 * 60)).toBe(false);
    // 17:30 UTC is 23:00 in Kolkata, inside 22:00 to 07:00 there but outside it in UTC.
    expect(inQuietHours(at("2026-03-01T17:30:00Z"), "Asia/Kolkata", 22 * 60, 7 * 60)).toBe(true);
    expect(inQuietHours(at("2026-03-01T17:30:00Z"), "UTC", 22 * 60, 7 * 60)).toBe(false);
  });
});

describe("email", () => {
  it("escapes content and links back to settings", () => {
    vi.stubEnv("FRONTEND_URL", "https://app.example.test");
    const mail = renderEmail({ title: "<b>Hi</b>", body: "a & b", url: "/profile" });
    expect(mail.html).not.toContain("<b>Hi</b>");
    expect(mail.html).toContain("&lt;b&gt;Hi&lt;/b&gt;");
    expect(mail.html).toContain("https://app.example.test/profile");
    expect(mail.text).toContain("https://app.example.test/notifications");
  });

  it("sends pending emails outside quiet hours, holds them inside, and retries failures", async () => {
    vi.stubEnv("RESEND_API_KEY", "test-key"); vi.stubEnv("EMAIL_FROM", "UpSprint <no-reply@example.test>");
    const post = vi.spyOn(axios, "post").mockResolvedValue({ data: {} });
    const user = await makeUser({ timezone: "UTC" });
    await prefs(user.id, { email: true, quietStart: 22 * 60, quietEnd: 7 * 60 });
    await notify(user.id, { type: "badge.awarded", title: "Badge", body: "b", dedupeKey: "e1" }, NOW);
    expect(await dispatchEmails(new Date("2026-03-01T23:00:00Z"))).toEqual({ sent: 0, held: 1, failed: 0 });
    expect(post).not.toHaveBeenCalled();
    post.mockRejectedValueOnce(new Error("provider down"));
    expect(await dispatchEmails(new Date("2026-03-02T08:00:00Z"))).toEqual({ sent: 0, held: 0, failed: 1 });
    expect((await prisma.notification.findFirstOrThrow()).emailPending).toBe(true);
    expect(await dispatchEmails(new Date("2026-03-02T08:01:00Z"))).toEqual({ sent: 1, held: 0, failed: 0 });
    expect(post).toHaveBeenLastCalledWith("https://api.resend.com/emails", expect.objectContaining({ to: [user.email], subject: "Badge" }), expect.anything());
    expect(await dispatchEmails(new Date("2026-03-02T08:02:00Z"))).toEqual({ sent: 0, held: 0, failed: 0 });
  });

  it("sends nothing when the provider is not configured, and stops once email is switched off", async () => {
    const post = vi.spyOn(axios, "post").mockResolvedValue({ data: {} });
    const user = await makeUser();
    await prefs(user.id, { email: true });
    await notify(user.id, { type: "badge.awarded", title: "B", body: "b", dedupeKey: "e1" }, NOW);
    expect(await dispatchEmails(hours(1))).toEqual({ sent: 0, held: 0, failed: 0 });
    vi.stubEnv("RESEND_API_KEY", "k"); vi.stubEnv("EMAIL_FROM", "a@example.test");
    await prefs(user.id, { email: false });
    await dispatchEmails(hours(1));
    expect(post).not.toHaveBeenCalled();
    expect((await prisma.notification.findFirstOrThrow()).emailPending).toBe(false);
  });

  it("runs reminders and emails together on the tick", async () => {
    const user = await makeUser();
    await contest("c1", hours(2));
    await generateReminders({ now: NOW });
    expect(await runNotifyTick(hours(1.5))).toMatchObject({ reminders: 1 });
    expect(await prisma.notification.count({ where: { userId: user.id } })).toBe(1);
  });
});

describe("when something fails or backs up", () => {
  const email = () => { vi.stubEnv("RESEND_API_KEY", "test-key"); vi.stubEnv("EMAIL_FROM", "UpSprint <hi@example.test>"); };

  it("still sends the other reminders and the emails when one reminder fails", async () => {
    email();
    const post = vi.spyOn(axios, "post").mockResolvedValue({ data: {} });
    const users = [await makeUser(), await makeUser(), await makeUser()];
    for (const user of users) await prefs(user.id, { email: true, quietStart: null, quietEnd: null });
    await contest("c1", hours(2));
    await generateReminders({ now: NOW });
    const find = prisma.notificationPreference.findUnique.bind(prisma.notificationPreference);
    const spy = vi.spyOn(prisma.notificationPreference, "findUnique").mockImplementation(((args: { where: { userId: number } }) =>
      args.where.userId === users[0].id ? Promise.reject(new Error("blip")) : find(args as never)) as never);
    await runNotifyTick(hours(1));
    expect(post).toHaveBeenCalledTimes(2);
    spy.mockRestore();
    await runNotifyTick(new Date(hours(1).getTime() + 60_000));
    expect(post).toHaveBeenCalledTimes(3);
  });

  it("is not blocked by a queue of emails held for quiet hours", async () => {
    email();
    vi.spyOn(axios, "post").mockResolvedValue({ data: {} });
    const asleep = await makeUser(), awake = await makeUser();
    await prefs(asleep.id, { email: true, quietStart: 0, quietEnd: 1380 });
    await prefs(awake.id, { email: true, quietStart: null, quietEnd: null });
    const row = (userId: number, key: string) => ({ userId, type: "badge.awarded", title: key, body: key, dedupeKey: key, emailPending: true, createdAt: NOW });
    await prisma.notification.createMany({ data: [...Array.from({ length: 5 }, (_, i) => row(asleep.id, `held${i}`)), row(awake.id, "ready")] });
    expect(await dispatchEmails(NOW, 3)).toMatchObject({ sent: 1, held: 5 });
  });

  it("gives each email an idempotency key, so a retry cannot send it twice", async () => {
    email();
    const post = vi.spyOn(axios, "post").mockResolvedValue({ data: {} });
    const user = await makeUser();
    await prefs(user.id, { email: true, quietStart: null, quietEnd: null });
    await notify(user.id, { type: "badge.awarded", title: "t", body: "b", dedupeKey: "k" }, NOW);
    await dispatchEmails(NOW);
    const { id } = await prisma.notification.findFirstOrThrow();
    expect(post.mock.calls[0][2]?.headers).toMatchObject({ "Idempotency-Key": `notification-${id}` });
  });

  it("keeps roll-ups out of the inbox count when in-app notifications are off", async () => {
    const user = await makeUser();
    await prisma.notificationPreference.create({ data: { userId: user.id, inApp: false, email: true } });
    for (let i = 0; i < 9; i++) await notify(user.id, { type: "badge.awarded", title: "t", body: "b", dedupeKey: `quiet${i}` });
    expect(await prisma.notification.count({ where: { userId: user.id, dedupeKey: { startsWith: "rollup:" } } })).toBe(1);
    expect(await prisma.notification.count({ where: { userId: user.id, readAt: null } })).toBe(0);
  });

  it("does not count a repeated event towards the hourly roll-up", async () => {
    const user = await makeUser();
    for (let i = 0; i < HOURLY_LIMIT; i++) await notify(user.id, { type: "badge.awarded", title: "t", body: "b", dedupeKey: `k${i}` }, NOW);
    expect(await notify(user.id, { type: "badge.awarded", title: "t", body: "b", dedupeKey: "k0" }, NOW)).toBe("duplicate");
  });
});

describe("rank messages", () => {
  it("announces entering the global top 10 and falling behind in a group, and nothing else", () => {
    expect(rankMessage({ board: "global", before: 25, after: 8 })?.title).toContain("top 10");
    expect(rankMessage({ board: "global", before: null, after: 3 })).not.toBeNull();
    expect(rankMessage({ board: "global", before: 9, after: 4 })).toBeNull();
    expect(rankMessage({ board: "global", before: 8, after: 30 })).toBeNull();
    expect(rankMessage({ board: "global", before: 500, after: 400 })).toBeNull();
    expect(rankMessage({ board: "group:3:score", before: 2, after: 3 }, "Study group")?.title).toBe("You were overtaken in Study group");
    expect(rankMessage({ board: "group:3:score", before: 3, after: 2 })).toBeNull();
    expect(rankMessage({ board: "group:3:score", before: null, after: 2 })).toBeNull();
    expect(rankMessage({ board: "global:batch:2026", before: 30, after: 2 })).toBeNull();
  });
});

describe("notification-service consumer", () => {
  const event = <T extends EventEnvelope["type"]>(type: T, userId: number, payload: unknown, n = 1): EventEnvelope =>
    ({ eventId: `00000000-0000-4000-8000-00000000${String(n).padStart(4, "0")}`, type, version: 1, occurredAt: NOW.toISOString(), userId, payload }) as EventEnvelope;

  it("notifies for a badge once even if the event is delivered twice", async () => {
    const user = await makeUser();
    const e = event("badge.awarded", user.id, { badgeCode: "streak-7", badgeName: "One week" });
    await deliver(notificationService, e);
    await deliver(notificationService, e);
    const rows = await prisma.notification.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ type: "badge.awarded", title: "You earned One week" });
  });

  it("announces rating changes of recent contests only", async () => {
    const user = await makeUser();
    const base = { accountId: 1, platform: "codeforces", contestId: "9", contestName: "Round 9", rank: 5 };
    await deliver(notificationService, event("contest.finished", user.id, { ...base, date: new Date().toISOString(), oldRating: 1500, newRating: 1562 }, 1));
    await deliver(notificationService, event("contest.finished", user.id, { ...base, date: "2020-01-01T00:00:00Z", oldRating: 1500, newRating: 1562 }, 2));
    await deliver(notificationService, event("contest.finished", user.id, { ...base, date: new Date().toISOString(), oldRating: null, newRating: 1562 }, 3));
    const rows = await prisma.notification.findMany();
    expect(rows.map((r) => r.title)).toEqual(["+62 rating on codeforces"]);
  });

  it("names the group when someone overtakes you, and ignores small changes", async () => {
    const user = await makeUser();
    const group = await prisma.group.create({ data: { code: "GRP001", name: "Study group" } });
    await deliver(notificationService, event("rank.changed", user.id, { board: `group:${group.id}:score`, before: 1, after: 2 }, 1));
    await deliver(notificationService, event("rank.changed", user.id, { board: "global", before: 50, after: 49 }, 2));
    expect((await prisma.notification.findMany()).map((r) => r.title)).toEqual(["You were overtaken in Study group"]);
  });

  it("schedules reminders when a platform is linked", async () => {
    const user = await makeUser({ platforms: [] });
    await contest("c1", new Date(Date.now() + 5 * 86_400_000));
    await prisma.linkedAccount.create({ data: { userId: user.id, platform: "codeforces", username: "cf", verifiedAt: new Date() } });
    await deliver(notificationService, event("account.linked", user.id, { accountId: 1, platform: "codeforces" }));
    expect(await reminders(user.id)).toHaveLength(1);
  });
});

describe("notification API", () => {
  const as = (userId: number) => `token=${generateToken(userId)}`;
  const seed = async (userId: number, count: number) => {
    for (let i = 1; i <= count; i++) await prisma.notification.create({ data: { userId, type: "badge.awarded", title: `n${i}`, body: "b", dedupeKey: `d${i}`, readAt: i <= 2 ? new Date() : null } });
  };

  it("requires sign-in", async () => {
    await request(app).get("/notifications").expect(401);
    await request(app).get("/notifications/stream").expect(401);
    await request(app).put("/notifications/preferences").set("Origin", ORIGIN).send({}).expect(401);
  });

  it("pages newest first, filters unread, and marks read only for the owner", async () => {
    const a = await makeUser(); const b = await makeUser();
    await seed(a.id, 5); await seed(b.id, 3);
    const first = await request(app).get("/notifications?limit=2").set("Cookie", as(a.id)).expect(200);
    expect(first.body.notifications.map((n: { title: string }) => n.title)).toEqual(["n5", "n4"]);
    expect(first.body.unread).toBe(3);
    const second = await request(app).get(`/notifications?limit=2&cursor=${first.body.nextCursor}`).set("Cookie", as(a.id)).expect(200);
    expect(second.body.notifications.map((n: { title: string }) => n.title)).toEqual(["n3", "n2"]);
    expect((await request(app).get("/notifications?unread=true").set("Cookie", as(a.id))).body.notifications).toHaveLength(3);

    const others = (await prisma.notification.findMany({ where: { userId: b.id } })).map((n) => n.id);
    await request(app).post("/notifications/read").set("Cookie", as(a.id)).set("Origin", ORIGIN).send({ ids: others }).expect(200);
    expect(await prisma.notification.count({ where: { userId: b.id, readAt: null } })).toBe(1); // b's own unread count is untouched by a's request
    const all = await request(app).post("/notifications/read").set("Cookie", as(a.id)).set("Origin", ORIGIN).send({ all: true }).expect(200);
    expect(all.body.unread).toBe(0);
    await request(app).post("/notifications/read").set("Cookie", as(a.id)).set("Origin", ORIGIN).send({ ids: [] }).expect(400);
  });

  it("validates and saves preferences, and rebuilds reminders from them", async () => {
    const user = await makeUser();
    await contest("c1", new Date(Date.now() + 5 * 86_400_000));
    const get = () => request(app).get("/notifications/preferences").set("Cookie", as(user.id)).expect(200);
    expect((await get()).body).toMatchObject({ inApp: true, email: false, reminderMinutes: [60] });
    const put = (body: object) => request(app).put("/notifications/preferences").set("Cookie", as(user.id)).set("Origin", ORIGIN).send(body);
    const good = { inApp: true, email: true, quietStart: 1320, quietEnd: 420, followedPlatforms: ["leetcode"], reminderMinutes: [30, 1440], types: { "badge.awarded": false }, weeklyDigest: false };
    expect((await put(good)).status).toBe(200);
    expect((await get()).body).toMatchObject({ email: true, followedPlatforms: ["leetcode"], reminderMinutes: [30, 1440], types: { "badge.awarded": false } });
    expect((await reminders(user.id)).filter((r) => !r.cancelledAt).map((r) => r.minutes)).toEqual([30, 1440]);
    expect((await put({ ...good, reminderMinutes: [] })).status).toBe(400);
    expect((await put({ ...good, reminderMinutes: [45] })).status).toBe(400);
    expect((await put({ ...good, quietEnd: null })).status).toBe(400);
    expect((await put({ ...good, quietStart: 2000 })).status).toBe(400);
    expect((await put({ ...good, followedPlatforms: ["hackerrank"] })).status).toBe(400);
    expect((await put({ ...good, types: { nonsense: true } })).status).toBe(400);
  });

  it("pushes a new notification to an open stream, and ends the stream on shutdown", async () => {
    vi.stubEnv("REDIS_URL", process.env.TEST_REDIS_URL!);
    const user = await makeUser();
    const server = app.listen(0);
    try {
      const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/notifications/stream`, { headers: { Cookie: as(user.id) } });
      const reader = res.body!.getReader();
      const next = async () => new TextDecoder().decode((await reader.read()).value);
      expect(await next()).toContain('"unread":0');
      // The subscription is set up in the background, so repeat until it is live.
      let seen = "";
      const read = (async () => { seen = await next(); })();
      for (let i = 0; i < 40 && !seen; i++) {
        await notify(user.id, { type: "contest.reminder", title: "t", body: "b", dedupeKey: `live${i}` });
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      await read;
      expect(seen).toMatch(/event: unread\ndata: {"unread":[1-9]/);
      // Reading them elsewhere clears the count on this stream too.
      await request(app).post("/notifications/read").set("Cookie", as(user.id)).set("Origin", ORIGIN).send({ all: true }).expect(200);
      let text = "";
      while (!text.includes('"unread":0')) text = await next();
      closeNotificationStreams();
      for (;;) if ((await reader.read()).done) break;
    } finally {
      closeNotificationStreams();
      server.close();
      await closeRedis();
    }
  });

  it("streams the unread count over server-sent events", async () => {
    const user = await makeUser();
    await seed(user.id, 4);
    const server = app.listen(0);
    try {
      const { port } = server.address() as AddressInfo;
      const controller = new AbortController();
      const res = await fetch(`http://127.0.0.1:${port}/notifications/stream`, { headers: { Cookie: as(user.id) }, signal: controller.signal });
      expect(res.headers.get("content-type")).toContain("text/event-stream");
      const reader = res.body!.getReader();
      const chunk = new TextDecoder().decode((await reader.read()).value);
      expect(chunk).toContain("event: unread");
      expect(chunk).toContain('"unread":2');
      controller.abort();
    } finally { server.close(); }
  });
});
