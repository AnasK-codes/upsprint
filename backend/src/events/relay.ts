import { Gauge } from "prom-client";
import prisma from "../config/db.js";
import logger from "../utils/logger.js";
import { registry } from "../utils/metrics.js";
import { withSpan } from "../telemetry/trace.js";
import { parseEvent, type EventEnvelope } from "./schemas.js";
import type { EventTransport } from "./transport.js";

const RELAY_LOCK = 7_101_001;
type Row = { seq: bigint; eventId: string; type: string; version: number; userId: number; payload: unknown; occurredAt: Date; traceparent: string | null };

/**
 * Publish unpublished outbox rows in seq order. One relay runs at a time (advisory lock),
 * which keeps per-user ordering. If publishing fails nothing in the batch is marked, so
 * the whole batch is retried: at-least-once.
 */
export async function relayOnce(transport: EventTransport, batchSize = 200) {
  return prisma.$transaction(async (tx) => {
    const [{ locked }] = await tx.$queryRaw<[{ locked: boolean }]>`SELECT pg_try_advisory_xact_lock(${RELAY_LOCK}) AS locked`;
    if (!locked) return 0;
    const rows = await tx.$queryRaw<Row[]>`
      SELECT seq, "eventId"::text AS "eventId", type, version, "userId", payload, "occurredAt", traceparent
      FROM "OutboxEvent" WHERE "publishedAt" IS NULL ORDER BY seq LIMIT ${batchSize}`;
    if (!rows.length) return 0;

    const events: EventEnvelope[] = [];
    const bad: bigint[] = [];
    for (const row of rows) {
      const event = parseEvent({ ...row, occurredAt: row.occurredAt.toISOString() });
      if (event) events.push(event); else bad.push(row.seq);
    }
    try {
      await withSpan("outbox.relay", { attributes: { "events.count": events.length } }, () => transport.publish(events));
    } catch (error) {
      await prisma.$executeRaw`
        UPDATE "OutboxEvent" SET attempts = attempts + 1, "lastError" = ${String(error).slice(0, 500)}
        WHERE seq = ANY(${rows.map((row) => row.seq)}::bigint[])`;
      throw error;
    }
    // Rows that fail validation are marked sent so they cannot block the log. They are counted and logged.
    if (bad.length) logger.error("Skipping invalid outbox events", { seqs: bad.map(String) });
    await tx.$executeRaw`UPDATE "OutboxEvent" SET "publishedAt" = now() WHERE seq = ANY(${rows.map((row) => row.seq)}::bigint[])`;
    return events.length;
  }, { timeout: 60_000, maxWait: 5_000 });
}

/** Publish until the outbox is empty. */
export async function drainOutbox(transport: EventTransport, batchSize = 200) {
  let total = 0;
  for (;;) {
    const sent = await relayOnce(transport, batchSize);
    if (!sent) return total;
    total += sent;
  }
}

export function startRelay(transport: EventTransport, intervalMs = Number(process.env.OUTBOX_POLL_MS) || 500) {
  let stopped = false;
  let running: Promise<void> | undefined;
  const tick = () => {
    if (running || stopped) return;
    running = drainOutbox(transport).then(() => undefined)
      .catch((error) => { logger.warn("Outbox relay failed", { error }); })
      .finally(() => { running = undefined; });
  };
  const timer = setInterval(tick, intervalMs);
  tick();
  return async () => { stopped = true; clearInterval(timer); await running; };
}

const pending = new Gauge({ name: "upsprint_outbox_pending", help: "Outbox events not yet published", registers: [registry] });
const oldest = new Gauge({ name: "upsprint_outbox_oldest_age_seconds", help: "Age of the oldest unpublished outbox event", registers: [registry] });

export async function sampleOutbox() {
  const [row] = await prisma.$queryRaw<[{ pending: bigint; age: number | null }]>`
    SELECT count(*) AS pending, EXTRACT(EPOCH FROM now() - min("occurredAt"))::float AS age
    FROM "OutboxEvent" WHERE "publishedAt" IS NULL`;
  pending.set(Number(row.pending));
  oldest.set(row.age ?? 0);
}

/** Drop published rows older than the retention window. The broker is the long-term log. */
export async function pruneOutbox(days = Number(process.env.OUTBOX_RETENTION_DAYS) || 7) {
  return prisma.$executeRaw`DELETE FROM "OutboxEvent" WHERE "publishedAt" < now() - make_interval(days => ${days})`;
}
