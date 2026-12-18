import type { Prisma } from "@prisma/client";
import { currentTraceparent } from "../telemetry/trace.js";
import { EVENT_VERSIONS, payloadSchemas, type EventPayloads, type EventType } from "./schemas.js";

/** True when domain changes should publish events instead of enqueueing BullMQ projection tasks. */
export const backboneEnabled = () => process.env.EVENT_BACKBONE === "on";

/**
 * Record an event in the caller's transaction. The payload is validated here so a bad
 * event fails the write that produced it, not a consumer an hour later.
 */
export async function emitEvent<T extends EventType>(
  tx: Prisma.TransactionClient, type: T, userId: number, payload: EventPayloads[T],
) {
  const valid = payloadSchemas[type].parse(payload);
  await tx.outboxEvent.create({ data: { type, version: EVENT_VERSIONS[type], userId, payload: valid, traceparent: currentTraceparent() } });
}
