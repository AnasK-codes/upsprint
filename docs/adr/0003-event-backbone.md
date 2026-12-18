# ADR 0003: Event backbone with a transactional outbox

**Status** Accepted for Phase 7 (written in place of an interactive plan review, because the owner was away)

## Context

Phase 2 gave us BullMQ for work that must happen once: sync this account, rebuild this
board. Phase 4 added Redis sorted sets as a projection of PostgreSQL. Phase 6 added a
dashboard. Several more things now need to react to the same fact, "this user's stats
changed": the leaderboard projection, badges, notifications and, later, a weekly digest.

## BullMQ only versus a log

| | BullMQ only | Kafka-compatible log (Redpanda) |
|---|---|---|
| Fan-out to N independent consumers | One queue per consumer and the producer must know them all | Producers publish once, each consumer group reads at its own pace |
| Replay | A job is gone once it completes | Reset a group's offset and re-read history |
| Per-user ordering | Not guaranteed across workers | Partition key `userId` gives ordering per user |
| Back-pressure and lag | Queue depth only | Per-group lag, a standard SLO signal |
| Operational cost | Already running (Redis) | A broker to run, monitor and secure |

BullMQ stays for **commands** (sync this account now, retry with backoff, rate limit per
platform). The log carries **facts** (`stats.changed`, `contest.finished`, `rank.changed`,
`account.linked`, `user.activity`, `badge.awarded`) that several consumers care about and
that we want to replay. Replay is the deciding reason: rebuilding the Redis leaderboard
or re-evaluating badge rules from history is a routine operation, not a disaster
procedure. We did not need this while the leaderboard was the only consumer. The second
consumer (badges) is what justifies the broker.

## Decision

1. **Transactional outbox.** A domain change and its event are written in one PostgreSQL
   transaction (`OutboxEvent`). A relay publishes unpublished rows in `seq` order and marks
   them sent. Delivery is **at least once**: a crash between publish and mark re-publishes.
   A Postgres advisory lock lets exactly one relay run at a time, which preserves ordering.
2. **Idempotent consumers.** Every event has an `eventId`. A consumer records
   `(consumer, eventId)` in `ProcessedEvent` after it succeeds and skips duplicates. Handlers
   are also written to be idempotent in their own right, because the record is written after
   the side effect.
3. **Versioned envelope** validated with zod: `eventId, type, version, occurredAt, userId,
   payload`. A breaking change adds a new `version`; consumers ignore versions they do not know.
4. **Topics** are named after event types. The message key is `userId`.
5. **Transport behind an interface.** Kafka (kafkajs, against Redpanda locally) when
   `KAFKA_BROKERS` is set. Otherwise an inline transport delivers to the same consumers in
   process, so development and tests need no broker.
6. **Opt in.** `EVENT_BACKBONE=on` switches the leaderboard projection from a BullMQ task to
   an outbox event. The default stays `off`, so existing deployments are unchanged until the
   consumers are running.
7. **Leaderboard updater** is the consumer group that handles `stats.changed` by re-projecting
   that user from PostgreSQL. Replaying the log therefore converges Redis to the current
   state of every user in it, not to the historical state of each event.

## Replay

`npm run events:replay -- --consumer <name>` clears that consumer's `ProcessedEvent` rows and
re-delivers history. With Kafka it resets the group's offsets to the earliest instead and the
running consumers do the work. Without Kafka it re-delivers from the retained outbox rows.
Outbox rows are kept for `OUTBOX_RETENTION_DAYS` (default 7); the broker is the long-term log.

## Consequences

- One more system to run. Redpanda is a single binary and is added to docker-compose.
- Consumers can see an event more than once and must tolerate it.
- Events are ordered per user only. Nothing may depend on cross-user ordering.
- Lag is now observable per consumer group (`upsprint_kafka_consumer_lag`), as is the
  outbox backlog (`upsprint_outbox_pending`).

## Not measured yet

The roadmap asks for the time of a full replay at 100k users. That has not been measured.
See `docs/BENCHMARKS.md`, M19, marked `[MEASURE]`.
