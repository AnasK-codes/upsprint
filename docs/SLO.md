# Service level objectives and tracing (Step 8.2)

These are **targets**, chosen as engineering objectives. They are not measurements. Nothing here
claims the system meets them today; the alerts below tell you when it stops doing so. Numbers
that come from benchmark runs live in `docs/BENCHMARKS.md`, never in this file.

## Objectives

| SLO | SLI (what is counted) | Target | Error budget (30 days) | Status |
|---|---|---|---|---|
| API availability | Requests that did not return 5xx, over all routes except `/metrics`, `/healthz`, `/readyz`, `/leaderboard/stream` (long-lived SSE) and unmatched paths | 99.5% | 0.5% of requests | Target, `[MEASURE]` |
| Leaderboard read latency | `GET /leaderboard…` (not `/stream`, `/ping`) that were answered in under 250 ms, among non-5xx | 95% | 5% of requests | Target, `[MEASURE]` |
| Dashboard read latency | `GET /users/:id/progress` answered in under 500 ms, among non-5xx | 95% | 5% of requests | Provisional until M16 is measured (`docs/BENCHMARKS.md`) |
| Data freshness | Accounts that have synced at least once and were last synced within the freshness target | 95% | 5% of accounts | Target, `[MEASURE]` |

Thresholds of 250 ms and 500 ms are histogram bucket boundaries of `http_request_duration_seconds`,
so the SLI is exact rather than interpolated. Changing a threshold means choosing another bucket
(or adding one) and editing `ops/prometheus/rules/slo.yml`.

### Freshness: where this differs from the roadmap

The roadmap's example was "95% of accounts synced within 1 hour". With the default
`SYNC_INTERVAL_HOURS=6` an account is, by design, up to 6 hours old between syncs, so a 1 hour
target can never be met. The freshness target therefore defaults to **twice the sync interval**
(12 hours by default) and can be set with `FRESHNESS_TARGET_HOURS`. If you want the 1 hour
objective, shorten the sync interval first, and check what the platforms' rate limits allow.
This is a decision for the owner; the code makes either choice a one line change.

Accounts that have never synced are left out of the denominator, so new sign-ups do not count
as stale. Accounts whose last sync failed do count, because their data is old.

## Alerting: burn rate

Alerts follow the multi-window, multi-burn-rate method from the Google SRE workbook. An alert fires
only when the error ratio is above `burn rate x budget` over both a long and a short window.
The long window proves it is sustained, the short one proves it is still happening, so a spike
that already ended does not page.

| Severity | Burn rate | Long window | Short window | Meaning |
|---|---:|---|---|---|
| page | 14.4 | 1 h | 5 m | 2% of a 30 day budget gone in an hour |
| page | 6 | 6 h | 30 m | 5% gone in six hours |
| ticket | 3 | 1 d | 2 h | 10% gone in a day |
| ticket | 1 | 3 d | 6 h | Budget on track to run out |

Rules are in `ops/prometheus/rules/slo.yml` (SLI recording rules for each window, then one alert per
SLO and tier, named `SLOBurn<Slo><Severity><window>`). Freshness uses simple thresholds on
`upsprint_accounts_fresh_ratio`: below 95% for 30 minutes opens a ticket, below 50% for 15 minutes
pages, and no data for an hour (the worker is not reporting) opens a ticket.

Test the rules with `promtool`, which exercises healthy traffic, a sustained outage, a spike that
already ended, slow reads (ignoring health checks and streams), and missing data:

```bash
docker run --rm --entrypoint promtool -v "$PWD/ops/prometheus:/p:ro" prom/prometheus:v3.5.0 test rules /p/tests/slo.test.yml
```

Grafana shows the same ratios in the "SLO" panels of the UpSprint dashboard.

What is **not** covered yet: nothing routes these alerts anywhere (no Alertmanager is configured),
so today they are visible in Prometheus and Grafana only.

## Tracing

OpenTelemetry traces are **off** unless `OTEL_EXPORTER_OTLP_ENDPOINT` is set. With it set, the API,
worker and consumer processes export spans over OTLP/HTTP (Jaeger, Tempo or any collector).

Locally:

```bash
# in .env: OTEL_EXPORTER_OTLP_ENDPOINT=http://jaeger:4318
docker compose --profile tracing up --build
# UI: http://localhost:16686
```

What is instrumented: incoming and outgoing HTTP, Express route handlers, PostgreSQL queries
(Prisma 7 runs on the `pg` driver, so its queries appear as `pg.query` spans), ioredis, and
kafkajs. Health, metrics and the SSE stream are not traced. Express middleware layers are hidden
to keep traces readable. Database queries are only recorded inside a request or job, so
background pool noise does not create traces of its own.

Sampling keeps 10% of new traces by default (`OTEL_TRACES_SAMPLER_ARG`); a span follows its
parent's decision, so a sampled request is kept end to end. Logs carry `traceId` and `spanId`
for the active span, so a log line can be matched to its trace.

### How context crosses process boundaries

| Hop | How the trace follows |
|---|---|
| Browser to API | The `traceparent` header, if sent, is honoured |
| API to BullMQ job | Job data carries `_trace` (W3C `traceparent`). The job span is a child of the request span |
| API to event consumers | `emitEvent` stores the request's `traceparent` in the outbox row. The relay puts it in the event envelope and an `event-traceparent` Kafka header. The consumer's span is a child of the original request, hours later or in another process |
| Outbox relay | One `outbox.relay` span per publish batch. Events with no origin trace nest under it |
| Kafka | kafkajs instrumentation adds its own producer and consumer spans for the broker hop |

### Known gaps

- Jobs created by the scheduler (the 6 hourly sync fan-out, the digest fan-out) are deliberately
  new root traces, not children of the tick: one tick enqueues thousands of jobs and would make a
  single unreadable trace.
- If a web request commits an `AccountQueueTask` but dies before publishing it, the worker's
  recovery dispatcher publishes it later with no trace context. `requestId` in the logs still links it.
- There are no metric exemplars, so you cannot jump from a latency graph to a trace yet.
- Only HTTP, Express, pg, ioredis, kafkajs and our own job and event spans exist. Calls to LeetCode,
  Codeforces and CodeChef show as HTTP client spans of the worker, with no per-platform attributes.
- Verified against a local Jaeger: request, route and database spans. The job and event links are
  covered by tests (`tests/tracing.test.ts`, `tests/eventsKafka.test.ts`) using an in-memory
  exporter, not by a full compose run with all three processes.
