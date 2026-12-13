import { createServer, type Server } from "node:http";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import request from "supertest";
import { app, createUserWithCookie, ORIGIN, prisma, resetDb } from "./helpers.js";
import { closeRedis, getConnectedRedis } from "../src/config/redis.js";
import { refreshUserLeaderboard } from "../src/jobs/refreshLeaderboard.js";
import { rebuildLeaderboard } from "../src/jobs/leaderboard.job.js";
import { ownershipLimiter } from "../src/middleware/rateLimit.middleware.js";
import { versionKey, activeLeaderboardVersion } from "../src/leaderboard/redisStore.js";
import { memberKey } from "../src/leaderboard/boards.js";
import { closeQueues } from "../src/queues/index.js";
import { flushRedis, redisUrl } from "./queues/helpers.js";
import { calendarDay } from "../src/utils/activityDays.js";

const fields = new Map<string, { handle: string; value: string }>();
let server: Server;
let baseUrl: string;

beforeAll(async () => {
  server = createServer(async (req, res) => {
    const url = new URL(req.url!, "http://localhost");
    if (url.pathname === "/graphql") {
      let body = "";
      for await (const chunk of req) body += chunk;
      const { query, variables: { username } } = JSON.parse(body);
      const profile = fields.get(username.toLowerCase());
      const matchedUser = query.includes("OwnershipProfile")
        ? { username: profile?.handle ?? username, profile: { aboutMe: profile?.value ?? "" } }
        : { username, submitStats: { acSubmissionNum: ["All", "Easy", "Medium", "Hard"].map((difficulty) => ({ difficulty, count: 0 })) } };
      res.setHeader("Content-Type", "application/json");
      return res.end(JSON.stringify({ data: { matchedUser } }));
    }
    if (url.pathname === "/api/user.info") {
      if (url.searchParams.get("checkHistoricHandles") !== "false") {
        res.statusCode = 400;
        return res.end();
      }
      const handle = url.searchParams.get("handles")!;
      const profile = fields.get(handle.toLowerCase());
      res.setHeader("Content-Type", "application/json");
      return res.end(JSON.stringify({
        status: "OK", result: [{ handle: profile?.handle ?? handle, firstName: profile?.value }],
      }));
    }
    if (url.pathname.startsWith("/users/")) {
      const handle = url.pathname.split("/").at(-1)!;
      const profile = fields.get(handle.toLowerCase());
      res.setHeader("Content-Type", "text/html");
      return res.end(`<div class="user-details-container plr10">
        <header><img alt="user profile"><h1 class="h2-style">${profile?.value ?? "Example User"}</h1></header>
        <section class="user-details"><span class='m-username--link'>${profile?.handle ?? handle}</span></section>
        </div><div class="rating-number">1800</div>`);
    }
    res.statusCode = 404;
    res.end();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as { port: number };
  baseUrl = `http://127.0.0.1:${address.port}`;
});

beforeEach(async () => {
  fields.clear();
  vi.stubEnv("BENCH_DISABLE_RATE_LIMIT", "true");
  await resetDb();
  for (const id of ["1", "2", "3"]) await ownershipLimiter.resetKey(id);
  for (const platform of ["LEETCODE", "CODEFORCES", "CODECHEF"]) vi.stubEnv(`${platform}_BASE_URL`, baseUrl);
});

afterEach(async () => {
  await Promise.all([closeQueues(), closeRedis()]);
  vi.unstubAllEnvs();
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

const start = (id: number, cookie: string) =>
  request(app).post(`/users/accounts/${id}/verification/challenge`).set("Cookie", cookie).set("Origin", ORIGIN);
const confirm = (id: number, cookie: string) =>
  request(app).post(`/users/accounts/${id}/verification/confirm`).set("Cookie", cookie).set("Origin", ORIGIN);

it.each([
  ["leetcode", "Summary"],
  ["codeforces", "First Name (English)"],
  ["codechef", "Full Name"],
])("verifies a %s link only from its own public profile field", async (platform, field) => {
  const owner = await createUserWithCookie();
  const outsider = await createUserWithCookie("other@example.test");
  const grace = new Date(Date.now() + 30 * 86_400_000);
  const account = await prisma.linkedAccount.create({
    data: { userId: owner.userId, platform, username: "Example", verificationGraceUntil: grace, syncStatus: "OK" },
  });
  const statusUrl = `/users/accounts/${account.id}/status`;
  const before = await request(app).get(statusUrl).set("Cookie", owner.cookie).expect(200);
  expect(before.body).toMatchObject({ verifiedAt: null, syncStatus: "OK", verificationGraceUntil: grace.toISOString() });
  await start(account.id, outsider.cookie).expect(404);
  const { body: challenge } = await start(account.id, owner.cookie).expect(201);
  expect(challenge.field).toBe(field);
  expect(challenge.code).toMatch(/^US[0-9a-f]{20}$/);
  const issued = await prisma.linkedAccount.findUniqueOrThrow({ where: { id: account.id } });
  expect(issued.verificationCodeHash).toHaveLength(64);
  const privateStatus = await request(app).get(statusUrl).set("Cookie", owner.cookie).expect(200);
  expect(privateStatus.body.verificationCodeHash).toBeUndefined();

  fields.set("example", { handle: "wrong-handle", value: challenge.code });
  await confirm(account.id, owner.cookie).expect(422);
  fields.set("example", { handle: "example", value: `prefix ${challenge.code}` });
  await confirm(account.id, owner.cookie).expect(422);
  fields.set("example", { handle: "example", value: challenge.code });
  const verified = await confirm(account.id, owner.cookie).expect(200);
  expect(verified.body).toMatchObject({ verifiedAt: expect.any(String), syncStatus: "OK", verificationGraceUntil: null });
  expect(await prisma.linkedAccount.findUnique({ where: { id: account.id } })).toMatchObject({
    verificationCodeHash: null, verificationExpiresAt: null,
  });
  const retry = await confirm(account.id, owner.cookie).expect(200);
  expect(retry.body.verifiedAt).toBe(verified.body.verifiedAt);
});

it("expires codes, rotates them on retry, and rejects a duplicate verified claim", async () => {
  const owner = await createUserWithCookie();
  const other = await createUserWithCookie("other@example.test");
  const first = await prisma.linkedAccount.create({ data: { userId: owner.userId, platform: "leetcode", username: "EXAMPLE" } });
  const second = await prisma.linkedAccount.create({ data: { userId: other.userId, platform: "leetcode", username: "example" } });

  const expired = (await start(first.id, owner.cookie).expect(201)).body;
  fields.set("example", { handle: "example", value: expired.code });
  await prisma.linkedAccount.update({ where: { id: first.id }, data: { verificationExpiresAt: new Date(0) } });
  await confirm(first.id, owner.cookie).expect(409);
  const fresh = (await start(first.id, owner.cookie).expect(201)).body;
  expect(fresh.code).not.toBe(expired.code);
  await confirm(first.id, owner.cookie).expect(422);
  fields.set("example", { handle: "example", value: fresh.code });
  await confirm(first.id, owner.cookie).expect(200);

  const competing = (await start(second.id, other.cookie).expect(201)).body;
  fields.set("example", { handle: "example", value: competing.code });
  const conflict = await confirm(second.id, other.cookie).expect(409);
  expect(conflict.body.message).toMatch(/already verified/);
  expect(await prisma.linkedAccount.count({ where: { verifiedAt: { not: null } } })).toBe(1);
});

it("limits proof requests per signed-in user", async () => {
  const owner = await createUserWithCookie();
  const account = await prisma.linkedAccount.create({ data: { userId: owner.userId, platform: "leetcode", username: "example" } });
  for (let attempt = 0; attempt < 12; attempt++) await start(account.id, owner.cookie).expect(201);
  await confirm(account.id, owner.cookie).expect(429);
});

it("scores only verified stats in SQL and Redis and removes replaced handles before Redis catches up", async () => {
  vi.stubEnv("REDIS_URL", redisUrl());
  vi.stubEnv("LEADERBOARD_BACKEND", "redis");
  await flushRedis();
  const owner = await createUserWithCookie();
  const other = await createUserWithCookie("other@example.test");
  const lc = await prisma.linkedAccount.create({ data: {
    userId: owner.userId, platform: "leetcode", username: "example", verifiedAt: new Date(), currentStreak: 1, totalActiveDays: 1,
  } });
  const cf = await prisma.linkedAccount.create({ data: {
    userId: owner.userId, platform: "codeforces", username: "example", currentStreak: 8, totalActiveDays: 8,
  } });
  const competitor = await prisma.linkedAccount.create({ data: {
    userId: other.userId, platform: "leetcode", username: "other", verifiedAt: new Date(),
  } });
  await prisma.platformSnapshot.createMany({ data: [
    { linkedAccountId: lc.id, rating: 1500, problemsSolved: 30, rawData: {} },
    { linkedAccountId: cf.id, rating: 4000, problemsSolved: 500, rawData: {} },
    { linkedAccountId: competitor.id, rating: 1200, problemsSolved: 20, rawData: {} },
  ] });
  const today = calendarDay(new Date(), "UTC");
  await prisma.dailyActivity.createMany({ data: [
    { linkedAccountId: lc.id, date: today, count: 3 },
    { linkedAccountId: cf.id, date: today, count: 20 },
    { linkedAccountId: cf.id, date: new Date(today.getTime() - 86_400_000), count: 30 },
  ] });
  const group = await prisma.group.create({ data: { name: "Competition", code: "GROUP5" } });
  await prisma.groupMember.createMany({ data: [
    { userId: owner.userId, groupId: group.id }, { userId: other.userId, groupId: group.id },
  ] });
  await refreshUserLeaderboard(owner.userId);
  await rebuildLeaderboard();
  const groupPath = `/groups/${group.id}/leaderboard`;
  for (const mode of ["sql", "redis"]) {
    vi.stubEnv("LEADERBOARD_BACKEND", mode);
    const { body: global } = await request(app).get("/leaderboard").expect(200);
    expect(global.data[0]).toMatchObject({ score: 400, rank: 1, userId: owner.userId });
    const { body: actual } = await request(app).get("/leaderboard?platform=codeforces").expect(200);
    expect(actual.data).toEqual([]);
    const { body: streak } = await request(app).get("/leaderboard/daily-activity?platform=all").expect(200);
    expect(streak.data[0]).toMatchObject({ currentStreak: 1, totalActiveDays: 1 });
    const { body: activity } = await request(app).get(groupPath).query({ metric: "activity_7d" }).set("Cookie", owner.cookie).expect(200);
    expect(activity.data[0]).toMatchObject({ score: 3 });
    const { body: solved } = await request(app).get(groupPath).query({ metric: "total_solved" }).set("Cookie", owner.cookie).expect(200);
    expect(solved.data[0]).toMatchObject({ score: 30 });
  }

  const { body: sameHandle } = await request(app).patch(`/users/accounts/${lc.id}/handle`)
    .set("Cookie", owner.cookie).set("Origin", ORIGIN).send({ username: "EXAMPLE" }).expect(200);
  expect(sameHandle).toMatchObject({ id: lc.id, verifiedAt: expect.any(String) });
  const change = await request(app).patch(`/users/accounts/${lc.id}/handle`)
    .set("Cookie", owner.cookie).set("Origin", ORIGIN).send({ username: "replacement" }).expect(202);
  expect(change.body).toMatchObject({ username: "replacement", verifiedAt: null, syncStatus: "PENDING_SYNC" });
  expect(change.body.id).not.toBe(lc.id);
  await confirm(lc.id, owner.cookie).expect(404);
  expect(await prisma.platformSnapshot.count({ where: { linkedAccountId: lc.id } })).toBe(1);
  expect(await prisma.dailyActivity.count({ where: { linkedAccountId: lc.id } })).toBe(1);
  expect(await prisma.linkedAccount.findUnique({ where: { id: lc.id } })).toMatchObject({
    archivedAt: expect.any(Date), verifiedAt: null,
  });

  const client = await getConnectedRedis();
  const version = (await activeLeaderboardVersion(client))!;
  expect(await client.zscore(versionKey(version, "global"), memberKey(owner.userId))).not.toBeNull();
  const { body: during } = await request(app).get("/leaderboard").expect(200);
  expect(during.data).toEqual([expect.objectContaining({ rank: 1, userId: other.userId })]);
  const { body: groupDuring } = await request(app).get(groupPath).set("Cookie", owner.cookie).expect(200);
  expect(groupDuring.data).toEqual([expect.objectContaining({ rank: 1, user: expect.objectContaining({ id: other.userId }) })]);
  expect((await request(app).get("/leaderboard/daily-activity?platform=all").expect(200)).body.data).toEqual([]);

  await refreshUserLeaderboard(owner.userId, true);
  expect(await client.zscore(versionKey(version, "global"), memberKey(owner.userId))).toBeNull();
  expect((await request(app).get("/leaderboard").expect(200)).body.data).toEqual(during.data);

  const challenge = (await start(cf.id, owner.cookie).expect(201)).body;
  fields.set("example", { handle: "example", value: challenge.code });
  await confirm(cf.id, owner.cookie).expect(200);
  await refreshUserLeaderboard(owner.userId, true);
  const { body: finallyRanked } = await request(app).get("/leaderboard").expect(200);
  expect(finallyRanked.data[0]).toMatchObject({ rank: 1, score: 600, userId: owner.userId });
});
