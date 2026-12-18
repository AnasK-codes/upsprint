import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { app, prisma, createUserWithCookie, registerUser, resetDb, ORIGIN } from "./helpers.js";
import { getQueue, closeQueues } from "../src/queues/index.js";
import { publishAccountTask } from "../src/queues/accountTasks.js";
import { startWorkers } from "../src/queues/workers.js";
import { redisUrl, resetQueues, waitFor } from "./queues/helpers.js";
import { fetchLeetCodeProfile } from "../src/services/leetcode.service.js";

// Platform services are mocked: tests never reach LeetCode, Codeforces or CodeChef.
vi.mock("../src/services/leetcode.service.js", () => ({ fetchLeetCodeProfile: vi.fn() }));
vi.mock("../src/services/codeforces.service.js", () => ({ fetchCodeforcesUser: vi.fn() }));
vi.mock("../src/services/codechef.service.js", () => ({ fetchCodeChefProfile: vi.fn() }));

const mockedLeetCode = vi.mocked(fetchLeetCodeProfile);

beforeEach(async () => {
  await resetDb();
  mockedLeetCode.mockReset();
});

afterEach(async () => {
  await closeQueues();
  vi.unstubAllEnvs();
});

describe("POST /users/accounts/connect", () => {
  it("requires authentication", async () => {
    const res = await request(app)
      .post("/users/accounts/connect")
      .send({ platform: "leetcode", username: "alice" });
    expect(res.status).toBe(401);
  });

  it("connects and syncs privately before ownership verification", async () => {
    mockedLeetCode.mockResolvedValue({
      username: "alice",
      totalSolved: 120,
      easySolved: 60,
      mediumSolved: 50,
      hardSolved: 10,
      rating: 1600,
      globalRanking: 5000,
      // Activity today, so the snapshot job sees a change and writes a snapshot.
      submissionCalendar: { [String(Math.floor(Date.now() / 1000))]: 3 },
      raw: { mocked: true },
    });
    const { cookie, userId } = await registerUser();

    const res = await request(app)
      .post("/users/accounts/connect")
      .set("Cookie", cookie)
      .set("Origin", ORIGIN)
      .send({ platform: "leetcode", username: "alice" });

    expect(res.status).toBe(202);
    expect(res.body.syncStatus).toBe("PENDING_SYNC");
    expect(res.headers.location).toBe(res.body.statusUrl);
    expect(mockedLeetCode).toHaveBeenCalledExactlyOnceWith("alice");
    expect(await prisma.platformSnapshot.count()).toBe(0);
    expect(await prisma.leaderboard.count()).toBe(0);

    const other = await createUserWithCookie("other@example.test");
    expect((await request(app).get(res.body.statusUrl).set("Cookie", other.cookie)).status).toBe(404);
    const pending = await request(app).get(res.body.statusUrl).set("Cookie", cookie);
    expect(pending.body.syncStatus).toBe("PENDING_SYNC");

    // Connecting never schedules a sync: the account is unverified.
    expect(await prisma.accountQueueTask.count()).toBe(0);

    // Verification (simulated here) is what schedules the first sync.
    await prisma.linkedAccount.update({ where: { id: res.body.id }, data: { verifiedAt: new Date() } });
    await prisma.accountQueueTask.create({
      data: { userId, accountId: res.body.id, platform: "leetcode", requestId: res.headers["x-request-id"] },
    });
    vi.stubEnv("REDIS_URL", redisUrl());
    await resetQueues();
    const task = await prisma.accountQueueTask.findFirstOrThrow();
    expect(task.requestId).toBe(res.headers["x-request-id"]);
    await publishAccountTask(task);
    const queued = await getQueue("sync-leetcode").getJob(`account-change-${task.id}`);
    expect(queued?.opts.priority).toBe(1);
    expect(queued?.data.requestId).toBe(task.requestId);

    const workers = startWorkers();
    try {
      await waitFor(async () => {
        const status = await request(app).get(res.body.statusUrl).set("Cookie", cookie);
        return status.body.syncStatus === "OK" && status.body.lastSyncedAt;
      });
      expect(await prisma.platformSnapshot.count()).toBe(1);
      const status = await request(app).get(res.body.statusUrl).set("Cookie", cookie);
      expect(status.body.verifiedAt).not.toBeNull();
      expect(await prisma.leaderboard.findUnique({ where: { userId } })).not.toBeNull();
      expect((await request(app).get("/users/activity").set("Cookie", cookie)).body)
        .toEqual(expect.arrayContaining([expect.objectContaining({ type: "solve" })]));

      const removed = await request(app).delete(`/users/accounts/${res.body.id}`)
        .set("Cookie", cookie).set("Origin", ORIGIN);
      expect(removed.status).toBe(200);
      expect(await prisma.platformSnapshot.count()).toBe(0);
      expect(await prisma.dailyActivity.count()).toBe(0);
      await waitFor(async () => (await prisma.leaderboard.count()) === 0);
    } finally {
      await workers.close();
    }
  });

  it("rolls the account back with 400 when the platform fetch fails", async () => {
    mockedLeetCode.mockRejectedValue(new Error("User not found"));
    const { cookie } = await registerUser();

    const res = await request(app)
      .post("/users/accounts/connect")
      .set("Cookie", cookie)
      .set("Origin", ORIGIN)
      .send({ platform: "leetcode", username: "ghost" });

    expect(res.status).toBe(400);
    expect(await prisma.linkedAccount.count()).toBe(0);
  });

  it("rejects connecting the same platform twice", async () => {
    mockedLeetCode.mockResolvedValue({
      username: "alice", totalSolved: 1, easySolved: 1, mediumSolved: 0, hardSolved: 0,
      rating: null, globalRanking: null, submissionCalendar: {}, raw: {},
    });
    const { cookie } = await registerUser();
    const body = { platform: "leetcode", username: "alice" };

    const results = await Promise.all(Array.from({ length: 2 }, () =>
      request(app).post("/users/accounts/connect").set("Cookie", cookie).set("Origin", ORIGIN).send(body)
    ));
    expect(results.map((res) => res.status).sort()).toEqual([202, 400]);
    expect(await prisma.linkedAccount.count()).toBe(1);
  });
});

it("exposes a terminal worker failure without removing the accepted account", async () => {
  mockedLeetCode.mockResolvedValueOnce({
    username: "alice", totalSolved: 0, easySolved: 0, mediumSolved: 0, hardSolved: 0,
    rating: null, globalRanking: null, submissionCalendar: {}, raw: {},
  }).mockRejectedValue(new Error("User not found"));
  const { cookie } = await createUserWithCookie();
  const response = await request(app).post("/users/accounts/connect").set("Cookie", cookie)
    .set("Origin", ORIGIN).send({ platform: "leetcode", username: "alice" });
  expect(response.status).toBe(202);
  expect(await prisma.accountQueueTask.count()).toBe(0);
  await prisma.linkedAccount.update({ where: { id: response.body.id }, data: { verifiedAt: new Date() } });
  await prisma.accountQueueTask.create({
    data: { userId: (await prisma.linkedAccount.findUniqueOrThrow({ where: { id: response.body.id } })).userId, accountId: response.body.id, platform: "leetcode" },
  });
  vi.stubEnv("REDIS_URL", redisUrl());
  await resetQueues();
  await publishAccountTask(await prisma.accountQueueTask.findFirstOrThrow());
  const workers = startWorkers();
  try {
    const failed = await waitFor(async () => {
      const status = await request(app).get(response.body.statusUrl).set("Cookie", cookie);
      return status.body.syncStatus === "FAILED" && status.body;
    });
    expect(failed.lastError).toMatch(/not found/);
    expect(await prisma.platformSnapshot.count()).toBe(0);
  } finally {
    await workers.close();
  }
});
