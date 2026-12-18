import { z } from "zod";

/** Bump an event's version for a breaking change. Consumers skip versions they don't know. */
export const EVENT_VERSIONS = {
  "stats.changed": 1,
  "contest.finished": 1,
  "rank.changed": 1,
  "account.linked": 1,
  "user.activity": 1,
  "badge.awarded": 1,
} as const;

const platform = z.string().min(1).max(30);

export const payloadSchemas = {
  /** Something that affects this user's boards changed. The consumer re-reads the current state. */
  "stats.changed": z.object({ reason: z.string().min(1).max(40), accountId: z.number().int().optional() }),
  "contest.finished": z.object({
    accountId: z.number().int(), platform, contestId: z.string().max(80), contestName: z.string().max(300),
    date: z.string(), rank: z.number().int().nullable(), oldRating: z.number().int().nullable(), newRating: z.number().int().nullable(),
  }),
  "rank.changed": z.object({ board: z.string().max(120), before: z.number().int().nullable(), after: z.number().int().nullable() }),
  "account.linked": z.object({ accountId: z.number().int(), platform }),
  "user.activity": z.object({ currentStreak: z.number().int().min(0), activeDays: z.number().int().min(0) }),
  "badge.awarded": z.object({ badgeCode: z.string().max(60), badgeName: z.string().max(120) }),
} as const;

export type EventType = keyof typeof payloadSchemas;
export const EVENT_TYPES = Object.keys(payloadSchemas) as EventType[];
export type EventPayloads = { [K in EventType]: z.infer<(typeof payloadSchemas)[K]> };

export type EventEnvelope<T extends EventType = EventType> = {
  [K in T]: { eventId: string; type: K; version: number; occurredAt: string; userId: number; payload: EventPayloads[K]; traceparent?: string };
}[T];

const envelopeShape = z.object({
  eventId: z.uuid(),
  type: z.enum(EVENT_TYPES as [EventType, ...EventType[]]),
  version: z.number().int().min(1),
  occurredAt: z.string(),
  userId: z.number().int(),
  payload: z.unknown(),
  traceparent: z.string().max(128).nullish().transform((value) => value ?? undefined),
});

/** Returns null for malformed events and for versions this build does not understand. */
export function parseEvent(raw: unknown): EventEnvelope | null {
  const head = envelopeShape.safeParse(raw);
  if (!head.success) return null;
  if (head.data.version !== EVENT_VERSIONS[head.data.type]) return null;
  const payload = payloadSchemas[head.data.type].safeParse(head.data.payload);
  return payload.success ? ({ ...head.data, payload: payload.data } as EventEnvelope) : null;
}
