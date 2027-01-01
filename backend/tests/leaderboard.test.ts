import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { app, prisma, resetDb } from "./helpers.js";

beforeEach(resetDb);

describe("GET /leaderboard", () => {
  it("returns an empty page when nobody is ranked", async () => {
    const res = await request(app).get("/leaderboard");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ page: 1, limit: 50, data: [], nextCursor: null });
  });

  it("lists ranked users and hides users who opted out", async () => {
    const visible = await prisma.user.create({
      data: { email: "visible@example.test", name: "Visible" },
    });
    const hidden = await prisma.user.create({
      data: { email: "hidden@example.test", name: "Hidden", leaderboardVisibility: "GROUPS_ONLY" },
    });
    await prisma.leaderboard.createMany({
      data: [
        { userId: visible.id, score: 90, rank: 1 },
        { userId: hidden.id, score: 95, rank: 2 },
      ],
    });

    await prisma.linkedAccount.createMany({ data: [
      { userId: visible.id, platform: "leetcode", username: "v", verifiedAt: new Date() },
      { userId: visible.id, platform: "codechef", username: "v" }, // unverified, so not shown
    ] });

    const res = await request(app).get("/leaderboard");

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toMatchObject({ userId: visible.id, rank: 1, score: 90, user: { platforms: ["leetcode"] } });
  });

  it("rejects an invalid batch year with 400", async () => {
    const res = await request(app).get("/leaderboard?batch=abc");
    expect(res.status).toBe(400);
  });
});

describe("GET /leaderboard/search", () => {
  it("finds public ranked names and verified active handles by literal prefix", async () => {
    const user = await prisma.user.create({ data: { email: "maya@example.test", name: "Maya Patel" } });
    const privateUser = await prisma.user.create({ data: {
      email: "hidden-maya@example.test", name: "Maya Private", leaderboardVisibility: "GROUPS_ONLY",
    } });
    const unranked = await prisma.user.create({ data: { email: "unranked-maya@example.test", name: "Maya Unranked" } });
    const verifiedAt = new Date();
    await prisma.leaderboard.createMany({ data: [
      { userId: user.id, score: 100, rank: 1 },
      { userId: privateUser.id, score: 200, rank: 0 },
    ] });
    await prisma.linkedAccount.createMany({ data: [
      { userId: user.id, platform: "leetcode", username: "maya_dev", verifiedAt },
      { userId: user.id, platform: "codeforces", username: "maya_trial" },
      { userId: user.id, platform: "codechef", username: "maya_old", archivedAt: verifiedAt },
      { userId: privateUser.id, platform: "leetcode", username: "maya_private", verifiedAt },
      { userId: unranked.id, platform: "leetcode", username: "maya_unranked", verifiedAt },
    ] });

    const path = "/leaderboard/search";
    const byName = await request(app).get(path).query({ q: "MAYA P" }).expect(200);
    expect(byName.body).toEqual([{ id: user.id, name: "Maya Patel", handle: null, platform: null }]);
    const byHandle = await request(app).get(path).query({ q: "@MAYA_" }).expect(200);
    expect(byHandle.body).toEqual([{ id: user.id, name: "Maya Patel", handle: "maya_dev", platform: "leetcode" }]);
    const archive = await request(app).get(path).query({ q: "@maya_o" }).expect(200);
    expect(archive.body).toEqual([]);
    const wildcard = await request(app).get(path).query({ q: "%%" }).expect(200);
    expect(wildcard.body).toEqual([]);
    await request(app).get(path).query({ q: "m" }).expect(400);
  });
});
