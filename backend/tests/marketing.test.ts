import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { app, ORIGIN, prisma, resetDb } from "./helpers.js";
import { refreshPublicStats } from "../src/services/publicStats.js";

beforeEach(resetDb);

describe("public marketing data", () => {
  it("reports eligible verified handles, latest totals, and current streaks from a cached snapshot", async () => {
    const day = new Date();
    const old = new Date(day.getTime() - 4 * 24 * 60 * 60 * 1000);
    const owner = await prisma.user.create({ data: {
      email: "owner@example.test", timezone: "UTC", combinedStreak: 8, combinedLastActivityDate: day,
    } });
    const stale = await prisma.user.create({ data: {
      email: "stale@example.test", timezone: "UTC", combinedStreak: 4, combinedLastActivityDate: old,
    } });
    const hidden = await prisma.user.create({ data: {
      email: "hidden@example.test", timezone: "UTC", leaderboardVisibility: "GROUPS_ONLY", combinedStreak: 2,
      combinedLastActivityDate: day,
    } });
    const handles = await prisma.linkedAccount.createManyAndReturn({ data: [
      { userId: owner.id, platform: "leetcode", username: "owner", verifiedAt: day },
      { userId: owner.id, platform: "codeforces", username: "owner", verifiedAt: day },
      { userId: owner.id, platform: "codechef", username: "unverified" },
      { userId: owner.id, platform: "codechef", username: "archived", verifiedAt: day, archivedAt: day },
      { userId: hidden.id, platform: "leetcode", username: "hidden", verifiedAt: day },
      { userId: stale.id, platform: "leetcode", username: "stale", verifiedAt: day },
    ] });
    await prisma.platformStatsCurrent.createMany({ data: handles.map((handle) => ({
      linkedAccountId: handle.id, updatedAt: day,
      problemsSolved: handle.username === "owner" ? 135 : handle.username === "stale" ? null : 999,
    })) });
    await refreshPublicStats();

    const initial = await request(app).get("/stats/public").expect(200);
    expect(initial.headers["cache-control"]).toMatch(/s-maxage/);
    expect(initial.body).toEqual({ users: 2, linkedAccounts: 3, problemsTracked: 270, activeStreaks: 1 });

    await prisma.linkedAccount.update({ where: { id: handles[0].id }, data: { archivedAt: day } });
    expect((await request(app).get("/stats/public").expect(200)).body).toEqual(initial.body);

    await refreshPublicStats();
    expect((await request(app).get("/stats/public").expect(200)).body).toMatchObject({
      linkedAccounts: 2, problemsTracked: 135,
    });
  });

  it("stores a validated college lead once and rejects invalid email", async () => {
    const body = { name: " Maya Rao ", email: " Maya@Example.test ", college: " Example College ", message: " Coding club " };
    const submit = (email: string) => request(app).post("/college-interest").set("Origin", ORIGIN).send({ ...body, email });
    await submit("not an email").expect(400);
    await submit(body.email).expect(202);
    await submit("maya@example.test").expect(202);
    expect(await prisma.collegeInterest.count()).toBe(1);
    expect(await prisma.collegeInterest.findUnique({ where: { email: "maya@example.test" } }))
      .toMatchObject({ name: "Maya Rao", college: "Example College", message: "Coding club" });
  });
});
