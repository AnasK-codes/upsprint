import net from "node:net";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GenericContainer, Wait, type StartedTestContainer } from "testcontainers";
import { registry } from "../src/utils/metrics.js";
import type { EventConsumer } from "../src/events/consumers.js";
import { clearProcessed, resetKafkaOffsets } from "../src/events/replay.js";
import { emitEvent } from "../src/events/outbox.js";
import { drainOutbox } from "../src/events/relay.js";
import { ensureTopics, getKafka, KafkaTransport, runKafkaConsumer, sampleConsumerLag, topicFor } from "../src/events/kafka.js";
import { prisma, resetDb } from "./helpers.js";

// Runs against a real Redpanda broker started for this file only.
let broker: StartedTestContainer;

async function freePort() {
  return new Promise<number>((resolve) => {
    const server = net.createServer().listen(0, () => {
      const { port } = server.address() as net.AddressInfo;
      server.close(() => resolve(port));
    });
  });
}

beforeAll(async () => {
  const port = await freePort();
  broker = await new GenericContainer("docker.redpanda.com/redpandadata/redpanda:v24.2.7")
    .withExposedPorts({ container: 19092, host: port })
    .withCommand(["redpanda", "start", "--mode", "dev-container", "--smp", "1", "--memory", "512M", "--overprovisioned",
      "--kafka-addr", "0.0.0.0:19092", "--advertise-kafka-addr", `localhost:${port}`])
    .withWaitStrategy(Wait.forLogMessage(/Successfully started Redpanda/))
    .withStartupTimeout(120_000).start();
  vi.stubEnv("KAFKA_BROKERS", `localhost:${port}`);
  vi.stubEnv("EVENT_BACKBONE", "on");
  vi.stubEnv("KAFKA_PARTITIONS", "3");
  await ensureTopics();
}, 180_000);

afterAll(async () => { vi.unstubAllEnvs(); await broker?.stop(); });

const waitFor = async (check: () => boolean | Promise<boolean>, ms = 30_000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await check()) return; await new Promise((resolve) => setTimeout(resolve, 100)); }
  throw new Error("timed out waiting");
};

describe("Kafka transport against Redpanda", () => {
  it("delivers per-user ordered events to a consumer group, dedupes, reports lag and replays", async () => {
    await resetDb();
    const handled: Array<{ user: number; n: number }> = [];
    const consumer: EventConsumer = {
      name: "kafka-test", types: ["user.activity"],
      handle: async (event) => { handled.push({ user: event.userId, n: (event.payload as { currentStreak: number }).currentStreak }); },
    };
    const USERS = 5, PER_USER = 6;
    for (let n = 1; n <= PER_USER; n++) {
      for (let user = 1; user <= USERS; user++) {
        await prisma.$transaction((tx) => emitEvent(tx, "user.activity", user, { currentStreak: n, activeDays: n }));
      }
    }
    const transport = new KafkaTransport();
    expect(await drainOutbox(transport, 7)).toBe(USERS * PER_USER);

    let stop = await runKafkaConsumer(consumer);
    await waitFor(() => handled.length === USERS * PER_USER);
    // Each user's events were handled in the order they were written.
    for (let user = 1; user <= USERS; user++) {
      expect(handled.filter((entry) => entry.user === user).map((entry) => entry.n)).toEqual([1, 2, 3, 4, 5, 6]);
    }

    // Re-publishing the same event (a relay crash after publish) is handled once.
    const [row] = await prisma.outboxEvent.findMany({ take: 1, orderBy: { seq: "asc" } });
    await prisma.outboxEvent.update({ where: { seq: row.seq }, data: { publishedAt: null } });
    await drainOutbox(transport);
    await new Promise((resolve) => setTimeout(resolve, 1500));
    expect(handled).toHaveLength(USERS * PER_USER);

    // Lag is measured per group and topic and drains to zero.
    await waitFor(async () => {
      await sampleConsumerLag([consumer]);
      const metric = (await registry.getSingleMetricAsString("upsprint_kafka_consumer_lag"));
      return metric.includes(`topic="${topicFor("user.activity")}"`) && /\} 0\n?$/m.test(metric);
    });

    // Replay: stop the group, clear markers, reset offsets to earliest, start it again.
    await stop();
    await clearProcessed(consumer);
    await resetKafkaOffsets(consumer);
    handled.length = 0;
    stop = await runKafkaConsumer(consumer);
    await waitFor(() => handled.length >= USERS * PER_USER);
    expect(handled.length).toBe(USERS * PER_USER);
    await stop();
    await transport.close();
  }, 120_000);

  it("carries the origin trace context in a message header and in the envelope", async () => {
    await resetDb();
    const traceparent = "00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01";
    await prisma.$transaction((tx) => emitEvent(tx, "user.activity", 99, { currentStreak: 1, activeDays: 1 }));
    await prisma.outboxEvent.updateMany({ data: { traceparent } });
    const seen: { header?: string; envelope?: string } = {};
    const raw = getKafka().consumer({ groupId: `trace-header-${Date.now()}` });
    await raw.connect();
    await raw.subscribe({ topic: topicFor("user.activity"), fromBeginning: true });
    await raw.run({ eachMessage: async ({ message }) => {
      const value = JSON.parse(message.value!.toString());
      if (value.userId !== 99) return;
      seen.header = message.headers?.["event-traceparent"]?.toString();
      seen.envelope = value.traceparent;
    } });
    const transport = new KafkaTransport();
    await drainOutbox(transport);
    await waitFor(() => seen.header !== undefined);
    expect(seen).toEqual({ header: traceparent, envelope: traceparent });
    await raw.disconnect();
    await transport.close();
  }, 60_000);
});
