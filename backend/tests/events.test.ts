import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { closeRedis, getConnectedRedis } from "../src/config/redis.js";
import { deliver, type EventConsumer } from "../src/events/consumers.js";
import { backboneEnabled, emitEvent } from "../src/events/outbox.js";
import { clearProcessed, replayFromOutbox } from "../src/events/replay.js";
import { drainOutbox, pruneOutbox, relayOnce } from "../src/events/relay.js";
import { EVENT_VERSIONS, parseEvent, type EventEnvelope } from "../src/events/schemas.js";
import { InlineTransport, type EventTransport } from "../src/events/transport.js";
import { leaderboardUpdater } from "../src/events/registry.js";
import { rebuildLeaderboard } from "../src/jobs/leaderboard.job.js";
import { memberKey } from "../src/leaderboard/boards.js";
import { versionKey } from "../src/leaderboard/redisStore.js";
import { closeLeaderboardStreams } from "../src/leaderboard/stream.js";
import { queueLeaderboardProjection } from "../src/queues/accountTasks.js";
import { closeQueues } from "../src/queues/index.js";
import { prisma, resetDb, seedRankedUser } from "./helpers.js";
import { flushRedis, redisUrl } from "./queues/helpers.js";

beforeEach(async () => { await resetDb(); vi.stubEnv("EVENT_BACKBONE", "on"); });
afterEach(() => { vi.unstubAllEnvs(); });

it("starts the worker side without waiting for an unreachable Kafka broker", async () => {
  vi.stubEnv("KAFKA_BROKERS", "127.0.0.1:1");
  const { startEventBackbone } = await import("../src/events/runtime.js");
  const user = await prisma.user.create({ data: { email: "kafka-down@example.test" } });
  await emitSeveral([user.id]);
  const stop = await startEventBackbone();
  await stop();
  // Nothing is lost: the event is still waiting.
  expect(await prisma.outboxEvent.count({ where: { publishedAt: null } })).toBe(1);
}, 60_000);

const emitSeveral = async (userIds: number[]) => {
  for (const userId of userIds) await prisma.$transaction((tx) => emitEvent(tx, "user.activity", userId, { currentStreak: userId, activeDays: 1 }));
};
const recorder = () => {
  const seen: EventEnvelope[] = [];
  const transport: EventTransport = { publish: async (events) => { seen.push(...events); } };
  return { seen, transport };
};

describe("event schemas", () => {
  const base = { eventId: "6f1c7a0e-3c2d-4c1a-9a6e-0d3a1c2b4e5f", occurredAt: new Date().toISOString(), userId: 1 };
  it("accepts a valid event and rejects bad payloads, unknown types and unknown versions", () => {
    const valid = { ...base, type: "user.activity", version: EVENT_VERSIONS["user.activity"], payload: { currentStreak: 3, activeDays: 9 } };
    expect(parseEvent(valid)).toMatchObject({ type: "user.activity", payload: { currentStreak: 3 } });
    expect(parseEvent({ ...valid, payload: { currentStreak: -1, activeDays: 9 } })).toBeNull();
    expect(parseEvent({ ...valid, version: 2 })).toBeNull();
    expect(parseEvent({ ...valid, type: "made.up" })).toBeNull();
    expect(parseEvent({ ...valid, eventId: "nope" })).toBeNull();
  });

  it("refuses to write an invalid event, so the producing transaction fails", async () => {
    await expect(prisma.$transaction((tx) => emitEvent(tx, "user.activity", 1, { currentStreak: -5, activeDays: 1 }))).rejects.toThrow();
    expect(await prisma.outboxEvent.count()).toBe(0);
  });
});

describe("outbox", () => {
  it("is written in the caller's transaction, so a rollback discards the event", async () => {
    await expect(prisma.$transaction(async (tx) => {
      await emitEvent(tx, "user.activity", 1, { currentStreak: 1, activeDays: 1 });
      throw new Error("domain write failed");
    })).rejects.toThrow("domain write failed");
    expect(await prisma.outboxEvent.count()).toBe(0);
  });

  it("publishes in order and marks rows sent", async () => {
    await emitSeveral([3, 1, 2, 1]);
    const { seen, transport } = recorder();
    expect(await drainOutbox(transport, 2)).toBe(4);
    expect(seen.map((event) => event.userId)).toEqual([3, 1, 2, 1]);
    expect(await prisma.outboxEvent.count({ where: { publishedAt: null } })).toBe(0);
    expect(await relayOnce(transport)).toBe(0);
  });

  it("keeps a failed batch unpublished and retries it: at least once", async () => {
    await emitSeveral([1, 2]);
    let fail = true;
    const delivered: number[] = [];
    const flaky: EventTransport = { publish: async (events) => {
      if (fail) throw new Error("broker down");
      delivered.push(...events.map((event) => event.userId));
    } };
    await expect(relayOnce(flaky)).rejects.toThrow("broker down");
    const rows = await prisma.outboxEvent.findMany({ orderBy: { seq: "asc" } });
    expect(rows.map((row) => row.publishedAt)).toEqual([null, null]);
    expect(rows.every((row) => row.attempts === 1 && row.lastError?.includes("broker down"))).toBe(true);
    fail = false;
    await drainOutbox(flaky);
    expect(delivered).toEqual([1, 2]);
  });

  it("lets only one relay publish at a time", async () => {
    await emitSeveral([1, 2, 3, 4, 5]);
    const published: number[] = [];
    const slow: EventTransport = { publish: async (events) => {
      await new Promise((resolve) => setTimeout(resolve, 150));
      published.push(...events.map((event) => event.userId));
    } };
    const counts = await Promise.all([relayOnce(slow), relayOnce(slow), relayOnce(slow)]);
    expect(counts.filter((count) => count > 0)).toEqual([5]);
    expect(published).toEqual([1, 2, 3, 4, 5]);
  });

  it("skips malformed rows without blocking the ones behind them", async () => {
    await emitSeveral([1]);
    await prisma.outboxEvent.create({ data: { type: "user.activity", userId: 2, payload: { nonsense: true } } });
    await emitSeveral([3]);
    const { seen, transport } = recorder();
    await drainOutbox(transport);
    expect(seen.map((event) => event.userId)).toEqual([1, 3]);
    expect(await prisma.outboxEvent.count({ where: { publishedAt: null } })).toBe(0);
  });

  it("prunes only old published rows", async () => {
    await emitSeveral([1, 2]);
    await drainOutbox(recorder().transport);
    await prisma.$executeRaw`UPDATE "OutboxEvent" SET "publishedAt" = now() - interval '30 days' WHERE "userId" = 1`;
    await emitSeveral([3]);
    expect(await pruneOutbox(7)).toBe(1);
    expect((await prisma.outboxEvent.findMany({ select: { userId: true }, orderBy: { userId: "asc" } })).map((row) => row.userId)).toEqual([2, 3]);
  });
});

describe("idempotent consumers", () => {
  const event = (n = 1): EventEnvelope => ({
    eventId: `00000000-0000-4000-8000-00000000000${n}`, type: "user.activity", version: 1,
    occurredAt: new Date().toISOString(), userId: 1, payload: { currentStreak: 1, activeDays: 1 },
  });

  it("runs a handler once however often the event arrives", async () => {
    const handle = vi.fn(async () => undefined);
    const consumer: EventConsumer = { name: "once", types: ["user.activity"], handle };
    expect(await deliver(consumer, event())).toBe("handled");
    expect(await deliver(consumer, event())).toBe("duplicate");
    expect(handle).toHaveBeenCalledTimes(1);
  });

  it("does not mark a failed event done, so it is retried", async () => {
    let fail = true;
    const consumer: EventConsumer = { name: "retry", types: ["user.activity"], handle: async () => { if (fail) throw new Error("boom"); } };
    await expect(deliver(consumer, event())).rejects.toThrow("boom");
    fail = false;
    expect(await deliver(consumer, event())).toBe("handled");
  });

  it("tracks consumers independently and ignores types it did not subscribe to", async () => {
    const a = vi.fn(async () => undefined);
    const b = vi.fn(async () => undefined);
    const ca: EventConsumer = { name: "a", types: ["user.activity"], handle: a };
    const cb: EventConsumer = { name: "b", types: ["user.activity"], handle: b };
    const other: EventConsumer = { name: "c", types: ["stats.changed"], handle: vi.fn(async () => undefined) };
    await deliver(ca, event()); await deliver(cb, event());
    expect(await deliver(other, event())).toBe("ignored");
    expect([a.mock.calls.length, b.mock.calls.length]).toEqual([1, 1]);
  });

  it("replays retained history after the consumer's markers are cleared", async () => {
    await emitSeveral([1, 2, 3]);
    const handled: number[] = [];
    const consumer: EventConsumer = { name: "replayable", types: ["user.activity"], handle: async (e) => { handled.push(e.userId); } };
    await drainOutbox(new InlineTransport(() => [consumer]));
    expect(handled).toEqual([1, 2, 3]);
    // Without clearing, a replay is skipped as duplicate.
    await replayFromOutbox(consumer, { batch: 2 });
    expect(handled).toEqual([1, 2, 3]);
    expect((await clearProcessed(consumer)).count).toBe(3);
    const result = await replayFromOutbox(consumer, { batch: 2 });
    expect(result.events).toBe(3);
    expect(handled).toEqual([1, 2, 3, 1, 2, 3]);
  });
});

describe("domain writes", () => {
  it("emit stats.changed instead of a BullMQ task when the backbone is on", async () => {
    const { user } = await seedRankedUser({ email: "emit@example.test", rating: 1500 });
    expect(backboneEnabled()).toBe(true);
    const task = await prisma.$transaction((tx) => queueLeaderboardProjection(tx, user.id, "profile"));
    expect(task).toBeUndefined();
    expect(await prisma.accountQueueTask.count()).toBe(0);
    expect(await prisma.outboxEvent.findMany({ select: { type: true, userId: true, payload: true } }))
      .toEqual([{ type: "stats.changed", userId: user.id, payload: { reason: "profile" } }]);
  });
});

describe("leaderboard-updater", () => {
  beforeEach(async () => { vi.stubEnv("REDIS_URL", redisUrl()); vi.stubEnv("LEADERBOARD_BACKEND", "redis"); await flushRedis(); });
  afterEach(async () => { closeLeaderboardStreams(); await Promise.all([closeQueues(), closeRedis()]); });

  it("moves a user on the Redis board from an event, and rebuilds the board by replay", async () => {
    const { user, account } = await seedRankedUser({ email: "mover@example.test", rating: 1500 });
    const { reconcile: { version } } = await rebuildLeaderboard();
    const redis = await getConnectedRedis();
    const score = async () => redis.zscore(versionKey(version!, "global"), memberKey(user.id));
    const before = await score();

    await prisma.platformSnapshot.create({ data: { linkedAccountId: account.id, rating: 2300, problemsSolved: 200, rawData: {} } });
    await prisma.platformStatsCurrent.upsert({
      where: { linkedAccountId: account.id }, create: { linkedAccountId: account.id, rating: 2300, problemsSolved: 200, updatedAt: new Date() },
      update: { rating: 2300, problemsSolved: 200 },
    });
    await prisma.$transaction(async (tx) => { await tx.leaderboard.updateMany({ where: { userId: user.id }, data: { score: 9 } }); await queueLeaderboardProjection(tx, user.id, "sync"); });
    await drainOutbox(new InlineTransport(() => [leaderboardUpdater]));
    const after = await score();
    expect(after).not.toBeNull();
    expect(after).not.toBe(before);

    // Wipe the projection entry, then replay the log: the board converges again.
    await redis.zrem(versionKey(version!, "global"), memberKey(user.id));
    expect(await score()).toBeNull();
    await clearProcessed(leaderboardUpdater);
    await replayFromOutbox(leaderboardUpdater);
    expect(await score()).toBe(after);
  });
});
