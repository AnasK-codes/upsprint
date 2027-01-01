import { writeFile } from "node:fs/promises";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { closeRedis, getConnectedRedis } from "../src/config/redis.js";
import { generateToken } from "../src/controllers/auth.controller.js";
import { syncAccountStats } from "../src/jobs/snapshot.job.js";
import { rebuildLeaderboard } from "../src/jobs/leaderboard.job.js";
import { projectLeaderboardUser, reconcileRedisLeaderboard } from "../src/leaderboard/projection.js";
import { memberKey } from "../src/leaderboard/boards.js";
import { ACTIVE_LEADERBOARD_VERSION, versionKey } from "../src/leaderboard/redisStore.js";
import { closeLeaderboardStreams } from "../src/leaderboard/stream.js";
import { EVENT_STREAM, publishBoardEvent } from "../src/leaderboard/events.js";
import { closeQueues } from "../src/queues/index.js";
import { startWorkers } from "../src/queues/workers.js";
import { queueLeaderboardProjection, publishAccountTask } from "../src/queues/accountTasks.js";
import { processLeaderboardJob } from "../src/queues/processors.js";
import type { Job } from "bullmq";
import { app, ORIGIN, prisma, resetDb, seedRankedUser } from "./helpers.js";
import { flushRedis, redisUrl, waitFor } from "./queues/helpers.js";

beforeEach(async () => {
  await resetDb();
  vi.stubEnv("REDIS_URL", redisUrl());
  vi.stubEnv("LEADERBOARD_BACKEND", "redis");
  await flushRedis();
});

afterEach(async () => {
  closeLeaderboardStreams();
  await Promise.all([closeQueues(), closeRedis()]);
  vi.unstubAllEnvs();
});

if (process.env.MEASURE_LOCAL_SSE === "1") {
  it("measures normal reads with persistent SSE connections on the test instance", async () => {
    vi.stubEnv("BENCH_DISABLE_RATE_LIMIT", "true");
    await prisma.$executeRaw`
      INSERT INTO "User" (email, name)
      SELECT 'capacity-' || i || '@example.test', 'Sample user ' || i
      FROM generate_series(1, 1000) i
    `;
    await prisma.$executeRaw`
      INSERT INTO "Leaderboard" ("userId", score, rank, "updatedAt")
      SELECT id, 2000 - id, id, CURRENT_TIMESTAMP FROM "User"
    `;
    const started = performance.now();
    await reconcileRedisLeaderboard();
    const reconcileMs = performance.now() - started;
    const server = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address() as { port: number };
    try {
      const script = new URL("../../benchmarks/scripts/sse-capacity.mjs", import.meta.url);
      const { measureSse } = await import(script.href);
      const result = await measureSse({
        baseUrl: `http://127.0.0.1:${address.port}`,
        levels: [0, 100, 250, 500], requestConcurrency: 4, holdMs: 20_000, p95BudgetMs: 100,
      });
      const projectionScript = new URL("../../benchmarks/scripts/phase4-projection.mjs", import.meta.url);
      const { measureProjection } = await import(projectionScript.href);
      const worker = startWorkers();
      try {
        const projection = await measureProjection(prisma, projectLeaderboardUser,
          queueLeaderboardProjection, publishAccountTask, `http://127.0.0.1:${address.port}`);
        const evidence = { users: 1000, reconcileMs, projection, sse: result };
        console.log("Phase 4 local measurements", JSON.stringify(evidence));
        if (process.env.PHASE4_LOCAL_RESULT_FILE) {
          await writeFile(process.env.PHASE4_LOCAL_RESULT_FILE, JSON.stringify(evidence, null, 2) + "\n");
        }
      } finally {
        await worker.close();
      }
      expect(result.stages.every((stage: { withinBudget: boolean }) => stage.withinBudget)).toBe(true);
    } finally {
      closeLeaderboardStreams();
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  }, 120_000);
}

describe("Phase 4 leaderboard projection", () => {
  it("matches SQL on tied scores and supports rank, around, and cursors", async () => {
    const one = await seedRankedUser({ email: "one@example.test", rating: 1800, batch: "2026" });
    const two = await seedRankedUser({ email: "two@example.test", rating: 1800, batch: "2026" });
    const three = await seedRankedUser({ email: "three@example.test", rating: 1400, batch: "2026" });
    const result = await rebuildLeaderboard();
    expect(result.reconcile).toMatchObject({ users: 3, driftedUsers: 0, driftedBoards: 0 });
    const path = "/leaderboard?batch=2026&limit=1";
    const first = await request(app).get(path).expect(200);
    expect(first.body.data[0]).toMatchObject({ rank: 1, position: 1, user: { id: one.user.id } });
    const second = await request(app).get(path).query({ cursor: first.body.nextCursor }).expect(200);
    expect(second.body.data[0]).toMatchObject({ rank: 2, position: 2, user: { id: two.user.id } });
    const last = await request(app).get(path).query({ page: 3 }).expect(200);
    expect(last.body.data[0]).toMatchObject({ rank: 3, position: 3, user: { id: three.user.id } });
    await request(app).get("/leaderboard").query({ cursor: first.body.nextCursor }).expect(409);

    const rank = await request(app).get(`/leaderboard/user/${two.user.id}?batch=2026&around=1`).expect(200);
    expect(rank.headers["cache-control"]).toBe("private, no-store");
    expect(rank.body.around.map((row: { rank: number }) => row.rank)).toEqual([1, 2, 3]);
    vi.stubEnv("LEADERBOARD_BACKEND", "sql");
    const sql = await request(app).get("/leaderboard?batch=2026").expect(200);
    expect(sql.body.data.map((row: { rank: number }) => row.rank)).toEqual([1, 2, 3]);

    vi.stubEnv("LEADERBOARD_BACKEND", "redis");
    const client = await getConnectedRedis();
    await client.del(versionKey(result.reconcile.version!, "profiles"));
    const fallback = await request(app).get("/leaderboard?batch=2026").expect(200);
    expect(fallback.body.data).toEqual(sql.body.data);
    await client.del(ACTIVE_LEADERBOARD_VERSION);
    const onReset = await request(app).get("/leaderboard?batch=2026").expect(200);
    expect(onReset.body.data).toEqual(sql.body.data);
  });

  it("updates filters and group membership, and safeguards privacy before a projection catches up", async () => {
    const { user, account } = await seedRankedUser({ email: "member@example.test", rating: 1700, batch: "2026" });
    const admin = await seedRankedUser({ email: "admin@example.test", rating: 1000 });
    await prisma.user.update({ where: { id: admin.user.id }, data: { googleId: "google-admin" } });
    await prisma.user.update({ where: { id: user.id }, data: { branch: "CSE" } });
    const cookie = `token=${generateToken(user.id)}`;
    const adminCookie = `token=${generateToken(admin.user.id)}`;
    const group = await prisma.group.create({ data: { code: "GROUP4", name: "Group" } });
    await prisma.groupMember.create({ data: { userId: admin.user.id, groupId: group.id, role: "ADMIN" } });
    const { reconcile: { version } } = await rebuildLeaderboard();

    const publicPath = "/leaderboard?batch=2026&branch=CSE&platform=leetcode";
    const initial = await request(app).get(publicPath).expect(200);
    await request(app).get(publicPath).set("If-None-Match", initial.headers.etag).expect(304);
    const profile = await request(app).put("/users/me").set("Origin", ORIGIN).set("Cookie", cookie)
      .send({ batch: "2027", branch: "IT" }).expect(200);
    expect(profile.body.branch).toBe("IT");
    await processLeaderboardJob({ name: "refresh-user", data: { userId: user.id, projectionOnly: true } } as Job);
    const client = await getConnectedRedis();
    expect(await client.zscore(versionKey(version!, "global:batch:2026:branch:CSE"), memberKey(user.id))).toBeNull();
    expect(await client.zscore(versionKey(version!, "global:batch:2027:branch:IT"), memberKey(user.id))).not.toBeNull();

    await request(app).post("/groups/join").set("Origin", ORIGIN).set("Cookie", cookie)
      .send({ code: group.code }).expect(200);
    await projectLeaderboardUser(user.id);
    const base = `/groups/${group.id}/leaderboard`;
    const groupPage = await request(app).get(base).set("Cookie", adminCookie).expect(200);
    expect(groupPage.headers["cache-control"]).toBe("private, no-store");
    expect(groupPage.body.data[0].user.id).toBe(user.id);

    await request(app).get("/leaderboard").expect(200); // prime the public cache
    await request(app).patch("/users/leaderboard-visibility").set("Origin", ORIGIN).set("Cookie", cookie)
      .send({ visibility: "GROUPS_ONLY" }).expect(200);
    const publicPage = await request(app).get("/leaderboard").expect(200);
    expect(publicPage.body.data.map((row: { user: { id: number } }) => row.user.id)).toEqual([admin.user.id]);
    await projectLeaderboardUser(user.id);
    expect(await client.zscore(versionKey(version!, "global"), memberKey(user.id))).toBeNull();
    expect((await request(app).get(base).set("Cookie", adminCookie).expect(200)).body.data[0].user.id).toBe(user.id);

    await prisma.dailyActivity.create({ data: {
      linkedAccountId: account.id, date: new Date(new Date().toISOString().slice(0, 10)), count: 12,
    } });
    const activity = await request(app).get(base).query({ metric: "activity_7d" }).set("Cookie", cookie).expect(200);
    expect(activity.body.data[0]).toMatchObject({ score: 12, user: { id: user.id } });

    await request(app).post(`/groups/${group.id}/leave`).set("Origin", ORIGIN).set("Cookie", cookie).expect(200);
    await request(app).get(base).set("Cookie", cookie).expect(403);
    const afterLeave = await request(app).get(base).set("Cookie", adminCookie).expect(200);
    expect(afterLeave.body.data.map((row: { user: { id: number } }) => row.user.id)).toEqual([admin.user.id]);
    await projectLeaderboardUser(user.id);
    expect(await client.zscore(versionKey(version!, `group:${group.id}:score`), memberKey(user.id))).toBeNull();
  });

  it("projects a changed platform sync and skips a redundant projection", async () => {
    const { account, user } = await seedRankedUser({ email: "sync@example.test", rating: 1500 });
    const { reconcile: { version } } = await rebuildLeaderboard();
    const client = await getConnectedRedis();
    const worker = startWorkers();
    const stats = { rating: 2000, problemsSolved: 321, rankTitle: null, rawData: { rating: 2000 } };
    try {
      await syncAccountStats(account, stats, true, new Date());
      const path = "/leaderboard?platform=leetcode";
      await waitFor(async () => {
        const result = await request(app).get(path);
        return result.body.data?.[0]?.score === 2000 ? result : false;
      }, 5000, "the updated platform leaderboard");
      const actual = await request(app).get(`/leaderboard/user/${user.id}`).expect(200);
      expect(actual.body.score).toBeCloseTo(533.33, 2);
      expect(await client.get(ACTIVE_LEADERBOARD_VERSION)).toBe(version);
      const revision = await client.get("lb:revision");
      await syncAccountStats(account, stats, true, new Date());
      expect(await client.get("lb:revision")).toBe(revision);
      expect(await prisma.accountQueueTask.count()).toBe(0);
    } finally {
      await worker.close();
    }
  });

  it("detects drift, preserves durable IDs, and retires previous versions after promotion", async () => {
    const { user } = await seedRankedUser({ email: "one@example.test", rating: 1500 });
    const first = await rebuildLeaderboard();
    const durable = await prisma.leaderboard.findUniqueOrThrow({ where: { userId: user.id } });
    const old = versionKey(first.reconcile.version!, "global");
    const client = await getConnectedRedis();
    await client.zrem(old, memberKey(user.id));
    const next = await reconcileRedisLeaderboard();
    expect(next).toMatchObject({ driftedBoards: 1, users: 1 });
    expect(await client.get(ACTIVE_LEADERBOARD_VERSION)).toBe(next.version);
    expect(await client.ttl(versionKey(first.reconcile.version!, "profiles"))).toBeGreaterThan(0);
    expect(await client.zcard(versionKey(next.version!, "global"))).toBe(1);
    await rebuildLeaderboard();
    expect(await prisma.leaderboard.findUnique({ where: { userId: user.id } })).toEqual(durable);
  });
});

it("replays authorized SSE events across reconnects and isolates account updates", async () => {
  const owner = await prisma.user.create({ data: { email: "owner@example.test" } });
  const send = (accountId: number, userId: number) => publishBoardEvent(client, {
    type: "account", family: `user:${userId}`, accountId, status: "OK",
  });
  const client = await getConnectedRedis();
  await send(1, owner.id);
  const [entry] = await client.xrange(EVENT_STREAM, "-", "+");
  await send(2, owner.id + 1);
  await send(3, owner.id);
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address() as { port: number };
  const url = `http://127.0.0.1:${address.port}/leaderboard/stream?accounts=1`;
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), 4_000);
  try {
    expect((await fetch(url)).status).toBe(401);
    const response = await fetch(url, {
      signal: abort.signal,
      headers: { Cookie: `token=${generateToken(owner.id)}`, "Last-Event-ID": entry[0] },
    });
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    const reader = response.body!.getReader();
    let received = "";
    const readThrough = async (expected: string) => {
      while (!received.includes(expected)) {
        const { done, value } = await reader.read();
        if (done) throw new Error("SSE closed before the expected update");
        received += Buffer.from(value).toString();
      }
    };
    await readThrough('"accountId":3');
    await send(4, owner.id);
    await readThrough('"accountId":4');
    expect(received).not.toContain('"accountId":2');
    expect(received).not.toContain('"accountId":1');
    expect(await client.pubsub("NUMPAT")).toBe(1);
  } finally {
    clearTimeout(timeout);
    abort.abort();
    closeLeaderboardStreams();
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
