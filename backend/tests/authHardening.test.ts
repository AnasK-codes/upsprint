import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import { app, createUserWithCookie, ORIGIN, prisma, registerUser, resetDb } from "./helpers.js";
import { verifyGoogleProfile } from "../src/config/passport.js";
import { findOrCreateGoogleUser } from "../src/services/googleUser.service.js";

// One address per test keeps the sign-in limiter out of the way.
let client = 0;
let ip = "";
beforeEach(async () => {
  await resetDb();
  ip = `10.9.0.${++client}`;
});
afterEach(() => vi.restoreAllMocks());

const post = (path: string, body: object) =>
  request(app).post(path).set("Origin", ORIGIN).set("X-Forwarded-For", ip).send(body);

describe("admin access", () => {
  it("is not granted by registering an unverified admin address", async () => {
    const { cookie } = await registerUser("admin@example.test");
    const res = await request(app).get("/admin/jobs/summary").set("Cookie", cookie);
    expect(res.status).toBe(403);
  });

  it("is granted once Google has confirmed the address", async () => {
    const { cookie, userId } = await createUserWithCookie("admin@example.test");
    await prisma.user.update({ where: { id: userId }, data: { googleId: "google-admin" } });
    const res = await request(app).get("/admin/jobs/summary").set("Cookie", cookie);
    expect(res.status).toBe(200);
  });
});

describe("email addresses", () => {
  it("are the same account whatever the letter case", async () => {
    expect((await post("/auth/register", { email: "Mixed@Example.test", password: "password123" })).status).toBe(201);
    expect((await post("/auth/register", { email: "mixed@example.test", password: "password123" })).status).toBe(409);
    const login = await post("/auth/login", { email: " MIXED@example.test ", password: "password123" });
    expect(login.status).toBe(200);
    expect(login.body.user.email).toBe("mixed@example.test");
  });

  it("still sign in an older account the migration could not rename", async () => {
    const password = await bcrypt.hash("password123", 4);
    await prisma.user.create({ data: { email: "Old@example.test", password } });
    await prisma.user.create({ data: { email: "old@example.test", password: await bcrypt.hash("different", 4) } });
    expect((await post("/auth/login", { email: "Old@example.test", password: "password123" })).status).toBe(200);
    expect((await post("/auth/login", { email: "old@example.test", password: "different" })).status).toBe(200);
  });

  it("are lower-cased by the migration, leaving clashing accounts alone", async () => {
    const sql = readFileSync("prisma/migrations/20270101000000_lowercase_emails/migration.sql", "utf8");
    for (const email of ["Alone@example.test", "Twin@example.test", "twin@example.test"]) await prisma.user.create({ data: { email } });
    for (let run = 0; run < 2; run++) {
      await prisma.$executeRawUnsafe(sql);
      const rows = await prisma.user.findMany({ orderBy: { id: "asc" }, select: { email: true } });
      expect(rows.map((row) => row.email)).toEqual(["alone@example.test", "Twin@example.test", "twin@example.test"]);
    }
  });

  it("answer 409, not 500, when two sign-ups race", async () => {
    const body = { email: "race@example.test", password: "password123" };
    const statuses = (await Promise.all([post("/auth/register", body), post("/auth/register", body)])).map((r) => r.status);
    expect(statuses.sort()).toEqual([201, 409]);
  });
});

describe("Google identity", () => {
  const google = (over = {}) => ({ email: "g@example.test", googleId: "google-1", name: "G", avatarUrl: null, ...over });

  it("follows the Google id when the address on the Google account changes", async () => {
    const first = await findOrCreateGoogleUser(google());
    const again = await findOrCreateGoogleUser(google({ email: "renamed@example.test" }));
    expect(again.id).toBe(first.id);
    expect(await prisma.user.count()).toBe(1);
  });

  it("does not hand an account to a different Google id with the same address", async () => {
    await findOrCreateGoogleUser(google());
    await expect(findOrCreateGoogleUser(google({ googleId: "google-2" }))).rejects.toThrow();
  });

  it("matches a password account whatever the letter case", async () => {
    const { userId } = await registerUser("g@example.test");
    expect((await findOrCreateGoogleUser(google({ email: "G@Example.test" }))).id).toBe(userId);
  });

  it("creates one account when two first sign-ins race", async () => {
    const [a, b] = await Promise.all([findOrCreateGoogleUser(google()), findOrCreateGoogleUser(google())]);
    expect(a.id).toBe(b.id);
  });

  it("refuses an address Google has not verified", async () => {
    const done = vi.fn();
    await verifyGoogleProfile("", "", {
      id: "google-1", displayName: "G", emails: [{ value: "g@example.test", verified: false }], _json: { email_verified: false },
    } as never, done);
    expect(done.mock.calls[0][0]).toBeInstanceOf(Error);
    expect(await prisma.user.count()).toBe(0);
  });
});

describe("sessions and input", () => {
  it("answers 503, not 401, when the session cannot be checked", async () => {
    const { cookie } = await createUserWithCookie();
    vi.spyOn(prisma.user, "findUnique").mockRejectedValue(new Error("database is down"));
    const res = await request(app).get("/users/me").set("Cookie", cookie);
    expect(res.status).toBe(503);
  });

  it("marks signed-in responses as private", async () => {
    const { cookie } = await createUserWithCookie();
    for (const path of ["/users/me", "/groups/me", "/users/me/goals"]) {
      const res = await request(app).get(path).set("Cookie", cookie);
      expect(res.headers["cache-control"], path).toBe("private, no-store");
    }
  });

  it("rejects a time zone PostgreSQL does not know", async () => {
    // Node accepts this old alias. Stored, it would fail every query that groups days in the user's zone.
    const { cookie } = await createUserWithCookie();
    const save = (timezone: string) => request(app).put("/users/me").set("Cookie", cookie).set("Origin", ORIGIN).send({ timezone });
    expect((await save("US/Pacific-New")).status).toBe(400);
    expect((await save("Asia/Kolkata")).status).toBe(200);
  });

  it("accepts only https avatar addresses", async () => {
    const { cookie } = await createUserWithCookie();
    const save = (avatarUrl: string) => request(app).put("/users/me").set("Cookie", cookie).set("Origin", ORIGIN).send({ avatarUrl });
    for (const url of ["javascript:alert(1)", "data:text/html,x", "http://tracker.example/pixel.gif"]) {
      expect((await save(url)).status, url).toBe(400);
    }
    expect((await save("https://example.test/me.png")).status).toBe(200);
  });

  it("rejects ids that do not fit the database type", async () => {
    const { cookie } = await createUserWithCookie();
    for (const path of ["/leaderboard/user/99999999999", "/groups/99999999999/members", "/contests/99999999999/calendar.ics", "/notifications?cursor=99999999999"]) {
      expect((await request(app).get(path).set("Cookie", cookie)).status, path).toBe(400);
    }
  });

  it("counts only failed sign-ins towards the limit", async () => {
    await post("/auth/register", { email: "lab@example.test", password: "password123" });
    for (let i = 0; i < 12; i++) expect((await post("/auth/login", { email: "lab@example.test", password: "password123" })).status).toBe(200);
    for (let i = 0; i < 10; i++) expect((await post("/auth/login", { email: "lab@example.test", password: "wrong-password" })).status).toBe(401);
    expect((await post("/auth/login", { email: "lab@example.test", password: "wrong-password" })).status).toBe(429);
  });

  it("does not let a failed contest list be cached", async () => {
    vi.spyOn(prisma.contest, "findMany").mockRejectedValue(new Error("database is down"));
    const res = await request(app).get("/contests");
    expect(res.status).toBe(500);
    expect(res.headers["cache-control"] ?? "").not.toContain("public");
  });

  it("lists only current accounts as recent activity, counted as submissions", async () => {
    const { userId, cookie } = await createUserWithCookie();
    const now = await prisma.linkedAccount.create({ data: { userId, platform: "leetcode", username: "now" } });
    await prisma.linkedAccount.create({ data: { userId, platform: "codeforces", username: "old", archivedAt: new Date() } });
    await prisma.dailyActivity.create({ data: { linkedAccountId: now.id, date: new Date("2026-02-01"), count: 1 } });
    const { body } = await request(app).get("/users/activity").set("Cookie", cookie).expect(200);
    expect(body.map((row: { title: string }) => row.title).sort()).toEqual(["1 submission", "Connected leetcode"]);
  });

  it("sends a failed Google sign-in back to the login page", async () => {
    const res = await request(app).get("/auth/google/callback?state=evil").set("Cookie", "oauth_state=abc");
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe(`${ORIGIN}/login?error=oauth`);
  });
});
