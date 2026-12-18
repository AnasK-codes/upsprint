import { context, propagation, SpanKind, SpanStatusCode, trace } from "@opentelemetry/api";
import { AsyncLocalStorageContextManager } from "@opentelemetry/context-async-hooks";
import { W3CTraceContextPropagator } from "@opentelemetry/core";
import { InMemorySpanExporter, SimpleSpanProcessor, TracerProvider, type ReadableSpan } from "@opentelemetry/sdk-trace";
import { Worker } from "bullmq";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { deliver, type EventConsumer } from "../src/events/consumers.js";
import { emitEvent } from "../src/events/outbox.js";
import { drainOutbox } from "../src/events/relay.js";
import { parseEvent } from "../src/events/schemas.js";
import { InlineTransport } from "../src/events/transport.js";
import { bullConnection } from "../src/queues/connection.js";
import { closeQueues, getQueue } from "../src/queues/index.js";
import { observedJob } from "../src/queues/workers.js";
import { activeTraceIds, currentTraceparent, withSpan, withTraceData } from "../src/telemetry/trace.js";
import { prisma, resetDb } from "./helpers.js";
import { redisUrl, resetQueues } from "./queues/helpers.js";

const exporter = new InMemorySpanExporter();
const provider = new TracerProvider({ spanProcessors: [new SimpleSpanProcessor({ exporter })] });
const contextManager = new AsyncLocalStorageContextManager().enable();

beforeAll(() => {
  trace.setGlobalTracerProvider(provider);
  context.setGlobalContextManager(contextManager);
  propagation.setGlobalPropagator(new W3CTraceContextPropagator());
});
afterAll(async () => {
  trace.disable(); context.disable(); propagation.disable();
  await provider.shutdown();
});
beforeEach(async () => { exporter.reset(); await resetDb(); vi.stubEnv("EVENT_BACKBONE", "on"); });
afterEach(() => vi.unstubAllEnvs());

const spans = () => exporter.getFinishedSpans();
const named = (prefix: string) => spans().find((span) => span.name.startsWith(prefix));
/** Spans reach the exporter on a later tick; look only after they have been flushed. */
const flushed = async () => { await provider.forceFlush(); };
const parentIdOf = (span: ReadableSpan) => span.parentSpanContext?.spanId;

describe("trace helpers", () => {
  it("add nothing when there is no active span", () => {
    expect(currentTraceparent()).toBeNull();
    expect(withTraceData({ a: 1 })).toEqual({ a: 1 });
    expect(activeTraceIds()).toBeUndefined();
  });

  it("carry the active span as a W3C traceparent and expose its ids for logs", async () => {
    await withSpan("request", {}, async (span) => {
      const { traceId, spanId } = span.spanContext();
      expect(currentTraceparent()).toBe(`00-${traceId}-${spanId}-01`);
      expect(withTraceData({ a: 1 })._trace?.traceparent).toBe(`00-${traceId}-${spanId}-01`);
      expect(activeTraceIds()).toEqual({ traceId, spanId });
    });
  });

  it("record failures on the span and rethrow", async () => {
    await expect(withSpan("boom", {}, () => { throw new Error("nope"); })).rejects.toThrow("nope");
    await flushed();
    const span = named("boom")!;
    expect(span.status).toMatchObject({ code: SpanStatusCode.ERROR, message: "nope" });
    expect(span.events.some((event) => event.name === "exception")).toBe(true);
  });
});

describe("events", () => {
  const consumer = (calls: string[]): EventConsumer => ({
    name: "tracing-test", types: ["user.activity"],
    handle: async () => { calls.push(activeTraceIds()?.traceId ?? "none"); },
  });
  const emit = (userId = 1) => prisma.$transaction((tx) => emitEvent(tx, "user.activity", userId, { currentStreak: 2, activeDays: 3 }));

  it("a consumer's span joins the trace of the request that emitted the event, after the relay", async () => {
    const user = await prisma.user.create({ data: { email: "t@example.test" } });
    let requestTrace = "", requestSpan = "";
    await withSpan("POST /users/:id/accounts", { kind: SpanKind.SERVER }, async (span) => {
      ({ traceId: requestTrace, spanId: requestSpan } = span.spanContext());
      await emit(user.id);
    });
    const row = await prisma.outboxEvent.findFirstOrThrow();
    expect(row.traceparent).toBe(`00-${requestTrace}-${requestSpan}-01`);

    // Later, in a different context entirely: the relay tick.
    const calls: string[] = [];
    await drainOutbox(new InlineTransport(() => [consumer(calls)]));
    await flushed();
    const handled = named("event user.activity -> tracing-test")!;
    expect(handled.kind).toBe(SpanKind.CONSUMER);
    expect(handled.spanContext().traceId).toBe(requestTrace);
    expect(parentIdOf(handled)).toBe(requestSpan);
    expect(handled.attributes).toMatchObject({ "event.type": "user.activity", "event.consumer": "tracing-test" });
    expect(calls).toEqual([requestTrace]);
    const relay = named("outbox.relay")!;
    expect(relay.attributes["events.count"]).toBe(1);
  });

  it("events emitted outside any trace sit under the relay span, and still work", async () => {
    const user = await prisma.user.create({ data: { email: "t@example.test" } });
    await emit(user.id);
    expect((await prisma.outboxEvent.findFirstOrThrow()).traceparent).toBeNull();
    const calls: string[] = [];
    await drainOutbox(new InlineTransport(() => [consumer(calls)]));
    await flushed();
    const handled = named("event user.activity -> tracing-test")!;
    // No origin to join, so it sits under the relay span that delivered it.
    expect(parentIdOf(handled)).toBe(named("outbox.relay")!.spanContext().spanId);
    expect(calls).toHaveLength(1);
  });

  it("survives the wire format: the envelope keeps the traceparent, and ignores a missing or oversized one", () => {
    const base = { eventId: "6f1c7a0e-3c2d-4c1a-9a6e-0d3a1c2b4e5f", type: "user.activity", version: 1, occurredAt: new Date().toISOString(), userId: 1, payload: { currentStreak: 1, activeDays: 1 } };
    const tp = "00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01";
    expect(parseEvent({ ...base, traceparent: tp })?.traceparent).toBe(tp);
    expect(parseEvent({ ...base, traceparent: null })?.traceparent).toBeUndefined();
    expect(parseEvent(base)?.traceparent).toBeUndefined();
    expect(parseEvent({ ...base, traceparent: "x".repeat(500) })).toBeNull();
  });

  it("marks a failing consumer's span as an error", async () => {
    const failing: EventConsumer = { name: "tracing-fail", types: ["user.activity"], handle: async () => { throw new Error("handler broke"); } };
    const event = parseEvent({ eventId: "6f1c7a0e-3c2d-4c1a-9a6e-0d3a1c2b4e5f", type: "user.activity", version: 1, occurredAt: new Date().toISOString(), userId: 1, payload: { currentStreak: 1, activeDays: 1 } })!;
    await expect(deliver(failing, event)).rejects.toThrow("handler broke");
    await flushed();
    expect(named("event user.activity -> tracing-fail")!.status.code).toBe(SpanStatusCode.ERROR);
  });
});

describe("BullMQ jobs", () => {
  beforeEach(async () => { vi.stubEnv("REDIS_URL", redisUrl()); await resetQueues(); });
  afterEach(async () => { await closeQueues(); });

  it("a job span joins the trace of the request that enqueued it", async () => {
    let requestTrace = "", requestSpan = "";
    const queue = getQueue("leaderboard");
    await withSpan("POST /leaderboard/rebuild", { kind: SpanKind.SERVER }, async (span) => {
      ({ traceId: requestTrace, spanId: requestSpan } = span.spanContext());
      await queue.add("rebuild", withTraceData({ requestId: "r1" }), { jobId: "traced-1" });
    });
    exporter.reset();

    const done = new Promise<void>((resolve, reject) => {
      const worker = new Worker("leaderboard", (job) => observedJob(job, "none", async () => { return "ok"; }), { connection: bullConnection() });
      worker.on("completed", () => { void worker.close().then(() => resolve()); });
      worker.on("failed", (_job, error) => { void worker.close().then(() => reject(error)); });
    });
    await done;

    await flushed();
    const job = named("job leaderboard rebuild")!;
    expect(job.kind).toBe(SpanKind.CONSUMER);
    expect(job.spanContext().traceId).toBe(requestTrace);
    expect(parentIdOf(job)).toBe(requestSpan);
    expect(job.attributes).toMatchObject({ "messaging.system": "bullmq", "messaging.destination.name": "leaderboard", "job.attempt": 1 });
  });

  it("a job enqueued outside any trace, such as a scheduler tick, is its own root", async () => {
    await getQueue("leaderboard").add("rebuild", withTraceData({}), { jobId: "untraced-1" });
    const done = new Promise<void>((resolve) => {
      const worker = new Worker("leaderboard", (job) => observedJob(job, "none", async () => "ok"), { connection: bullConnection() });
      worker.on("completed", () => { void worker.close().then(() => resolve()); });
    });
    await done;
    await flushed();
    expect(parentIdOf(named("job leaderboard rebuild")!)).toBeUndefined();
  });

  it("records a failed attempt as an error", async () => {
    await getQueue("leaderboard").add("rebuild", {}, { jobId: "fails-1", attempts: 1 });
    const done = new Promise<void>((resolve) => {
      const worker = new Worker("leaderboard", (job) => observedJob(job, "none", async () => { throw new Error("job broke"); }), { connection: bullConnection() });
      worker.on("failed", () => { void worker.close().then(() => resolve()); });
    });
    await done;
    await flushed();
    expect(named("job leaderboard rebuild")!.status).toMatchObject({ code: SpanStatusCode.ERROR, message: "job broke" });
  });
});
