import prisma from "../config/db.js";
import { deliver, type EventConsumer } from "./consumers.js";
import { getKafka, groupFor, topicFor } from "./kafka.js";
import { parseEvent } from "./schemas.js";

/** Forget what a consumer has handled, so redelivery is processed instead of skipped. */
export async function clearProcessed(consumer: EventConsumer) {
  return prisma.processedEvent.deleteMany({ where: { consumer: consumer.name } });
}

/**
 * Re-deliver retained outbox history to one consumer in seq order. Rows older than
 * OUTBOX_RETENTION_DAYS have been pruned: use the broker's log for a longer replay.
 */
export async function replayFromOutbox(consumer: EventConsumer, options: { batch?: number; onProgress?: (done: number) => void } = {}) {
  const batch = options.batch ?? 500;
  let after = 0n;
  let done = 0;
  const started = Date.now();
  for (;;) {
    const rows = await prisma.outboxEvent.findMany({
      where: { seq: { gt: after }, publishedAt: { not: null }, type: { in: consumer.types } },
      orderBy: { seq: "asc" }, take: batch,
    });
    if (!rows.length) break;
    for (const row of rows) {
      const event = parseEvent({ ...row, occurredAt: row.occurredAt.toISOString() });
      if (event) await deliver(consumer, event);
      done++;
    }
    after = rows[rows.length - 1].seq;
    options.onProgress?.(done);
  }
  return { events: done, seconds: (Date.now() - started) / 1000 };
}

/** Point the consumer group at the start of each topic. Stop the group's consumers first. */
export async function resetKafkaOffsets(consumer: EventConsumer) {
  const admin = getKafka().admin();
  await admin.connect();
  try {
    for (const type of consumer.types) await admin.resetOffsets({ groupId: groupFor(consumer.name), topic: topicFor(type), earliest: true });
  } finally { await admin.disconnect(); }
}
