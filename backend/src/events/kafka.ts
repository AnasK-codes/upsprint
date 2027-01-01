import { Kafka, logLevel, type Consumer, type Producer } from "kafkajs";
import { Gauge } from "prom-client";
import logger from "../utils/logger.js";
import { registry } from "../utils/metrics.js";
import { deliver, type EventConsumer } from "./consumers.js";
import { EVENT_TYPES, parseEvent, type EventEnvelope } from "./schemas.js";
import type { EventTransport } from "./transport.js";

export const kafkaConfigured = () => Boolean(process.env.KAFKA_BROKERS);
export const topicFor = (type: string) => `upsprint.${type}`;
export const groupFor = (consumer: string) => `upsprint.${consumer}`;
const PARTITIONS = Number(process.env.KAFKA_PARTITIONS) || 6;

let kafka: Kafka | undefined;
export function getKafka() {
  kafka ??= new Kafka({
    clientId: process.env.KAFKA_CLIENT_ID || "upsprint",
    brokers: (process.env.KAFKA_BROKERS ?? "").split(",").map((broker) => broker.trim()).filter(Boolean),
    connectionTimeout: 5_000, requestTimeout: 15_000, retry: { retries: 5 },
    logLevel: logLevel.NOTHING,
  });
  return kafka;
}

export async function ensureTopics() {
  const admin = getKafka().admin();
  await admin.connect();
  try {
    await admin.createTopics({
      waitForLeaders: true,
      topics: EVENT_TYPES.map((type) => ({ topic: topicFor(type), numPartitions: PARTITIONS, replicationFactor: Number(process.env.KAFKA_REPLICATION) || 1 })),
    });
  } finally { await admin.disconnect(); }
}

export class KafkaTransport implements EventTransport {
  private producer: Producer | undefined;

  private async connect() {
    if (!this.producer) {
      // Here and not at worker start: with the broker down, events wait in the outbox and everything else runs.
      await ensureTopics();
      // Idempotent producer: broker-side dedupe of retried sends within a session.
      const producer = getKafka().producer({ idempotent: true, maxInFlightRequests: 1 });
      await producer.connect();
      this.producer = producer;
    }
    return this.producer;
  }

  async publish(events: EventEnvelope[]) {
    if (!events.length) return;
    const producer = await this.connect();
    // The key is the user, so one user's events land on one partition, in order.
    const byType = new Map<string, EventEnvelope[]>();
    for (const event of events) byType.set(event.type, [...(byType.get(event.type) ?? []), event]);
    await producer.sendBatch({
      acks: -1,
      topicMessages: [...byType].map(([type, group]) => ({
        topic: topicFor(type),
        messages: group.map((event) => ({ key: String(event.userId), value: JSON.stringify(event), headers: { "event-id": event.eventId, ...(event.traceparent ? { "event-traceparent": event.traceparent } : {}) } })),
      })),
    });
  }

  async close() { await this.producer?.disconnect(); this.producer = undefined; }
}

/** One consumer group per consumer. Throwing leaves the offset uncommitted, so it is retried. */
export async function runKafkaConsumer(consumer: EventConsumer): Promise<() => Promise<void>> {
  const runner: Consumer = getKafka().consumer({ groupId: groupFor(consumer.name), sessionTimeout: 30_000 });
  await runner.connect();
  for (const type of consumer.types) await runner.subscribe({ topic: topicFor(type), fromBeginning: true });
  await runner.run({
    autoCommit: true,
    eachMessage: async ({ message, topic }) => {
      if (!message.value) return;
      let raw: unknown;
      try { raw = JSON.parse(message.value.toString()); } catch { raw = null; }
      const event = parseEvent(raw);
      if (!event) { logger.error("Dropping unreadable event", { topic, offset: message.offset }); return; }
      await deliver(consumer, event);
    },
  });
  return async () => { await runner.disconnect(); };
}

const lagGauge = new Gauge({
  name: "upsprint_kafka_consumer_lag", help: "Messages a consumer group has not yet committed",
  labelNames: ["group", "topic"] as const, registers: [registry],
});

/** Lag = newest offset minus the group's committed offset, summed over partitions. */
export async function sampleConsumerLag(consumers: EventConsumer[]) {
  const admin = getKafka().admin();
  await admin.connect();
  try {
    for (const consumer of consumers) {
      for (const topic of consumer.types.map(topicFor)) {
        const high = await admin.fetchTopicOffsets(topic);
        const committed = await admin.fetchOffsets({ groupId: groupFor(consumer.name), topics: [topic] });
        const byPartition = new Map((committed[0]?.partitions ?? []).map((p) => [p.partition, Number(p.offset)]));
        const lag = high.reduce((total, p) => {
          const done = byPartition.get(p.partition) ?? -1;
          return total + Math.max(0, Number(p.high) - (done < 0 ? Number(p.low) : done));
        }, 0);
        lagGauge.set({ group: groupFor(consumer.name), topic }, lag);
      }
    }
  } finally { await admin.disconnect(); }
}
