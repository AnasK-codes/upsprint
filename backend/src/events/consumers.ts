import { Counter } from "prom-client";
import prisma from "../config/db.js";
import { SpanKind } from "@opentelemetry/api";
import { contextFrom, withSpan } from "../telemetry/trace.js";
import logger from "../utils/logger.js";
import { registry } from "../utils/metrics.js";
import type { EventEnvelope, EventType } from "./schemas.js";

export type EventConsumer = {
  /** Also the Kafka consumer group suffix and the ProcessedEvent key. Never rename one in use. */
  name: string;
  types: EventType[];
  handle(event: EventEnvelope): Promise<void>;
};

const processed = new Counter({
  name: "upsprint_events_processed_total", help: "Events handled by consumers",
  labelNames: ["consumer", "type", "outcome"] as const, registers: [registry],
});

/**
 * Run a consumer on one event exactly once in effect. Redelivery is skipped via
 * ProcessedEvent. The marker is written after the handler, so a crash in between replays
 * the handler: handlers must be idempotent.
 */
export function deliver(consumer: EventConsumer, event: EventEnvelope) {
  if (!consumer.types.includes(event.type)) return Promise.resolve("ignored" as const);
  // The span joins the trace of the request that caused the event, however long ago and whichever process.
  return withSpan(`event ${event.type} -> ${consumer.name}`, {
    kind: SpanKind.CONSUMER, parent: contextFrom({ traceparent: event.traceparent }),
    attributes: { "event.id": event.eventId, "event.type": event.type, "event.consumer": consumer.name },
  }, () => deliverEvent(consumer, event));
}

async function deliverEvent(consumer: EventConsumer, event: EventEnvelope) {
  const done = await prisma.processedEvent.findUnique({
    where: { consumer_eventId: { consumer: consumer.name, eventId: event.eventId } }, select: { eventId: true },
  });
  if (done) { processed.inc({ consumer: consumer.name, type: event.type, outcome: "duplicate" }); return "duplicate" as const; }
  try {
    await consumer.handle(event);
  } catch (error) {
    processed.inc({ consumer: consumer.name, type: event.type, outcome: "failed" });
    logger.warn("Event consumer failed", { consumer: consumer.name, type: event.type, eventId: event.eventId, error });
    throw error;
  }
  await prisma.processedEvent.createMany({ data: [{ consumer: consumer.name, eventId: event.eventId }], skipDuplicates: true });
  processed.inc({ consumer: consumer.name, type: event.type, outcome: "ok" });
  return "handled" as const;
}

const registered = new Map<string, EventConsumer>();
export function registerConsumer(consumer: EventConsumer) { registered.set(consumer.name, consumer); return consumer; }
export const allConsumers = () => [...registered.values()];
