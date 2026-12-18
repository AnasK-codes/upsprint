import "dotenv/config";
import path from "node:path";
import { ExpressInstrumentation, ExpressLayerType } from "@opentelemetry/instrumentation-express";
import { HttpInstrumentation } from "@opentelemetry/instrumentation-http";
import { IORedisInstrumentation } from "@opentelemetry/instrumentation-ioredis";
import { KafkaJsInstrumentation } from "@opentelemetry/instrumentation-kafkajs";
import { PgInstrumentation } from "@opentelemetry/instrumentation-pg";
import { NodeSDK } from "@opentelemetry/sdk-node";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import logger from "../utils/logger.js";

/**
 * Import this first in every entry point (server, worker, consumer). Tracing is off unless
 * OTEL_EXPORTER_OTLP_ENDPOINT is set, and then the SDK patches http, express, pg (which carries
 * Prisma's queries), ioredis and kafkajs before the app loads them.
 */
const SERVICE_BY_ENTRY: Record<string, string> = { "server.js": "upsprint-api", "worker.js": "upsprint-worker", "consumer.js": "upsprint-consumer" };
const QUIET_ROUTES = new Set(["/metrics", "/healthz", "/readyz"]);

export const tracingRequested = () => Boolean(process.env.OTEL_EXPORTER_OTLP_ENDPOINT) && process.env.OTEL_SDK_DISABLED !== "true";

let sdk: NodeSDK | undefined;
if (tracingRequested()) {
  process.env.OTEL_SERVICE_NAME ??= SERVICE_BY_ENTRY[path.basename(process.argv[1] ?? "")] ?? "upsprint";
  // Keep one trace in ten unless told otherwise; children follow their parent's decision.
  process.env.OTEL_TRACES_SAMPLER ??= "parentbased_traceidratio";
  process.env.OTEL_TRACES_SAMPLER_ARG ??= "0.1";
  sdk = new NodeSDK({
    traceExporter: new OTLPTraceExporter(),
    instrumentations: [
      new HttpInstrumentation({
        ignoreIncomingRequestHook: (req) => QUIET_ROUTES.has((req.url ?? "").split("?")[0]) || (req.url ?? "").startsWith("/leaderboard/stream"),
      }),
      // One span per matched route handler; the dozen middleware layers per request are noise.
      new ExpressInstrumentation({ ignoreLayersType: [ExpressLayerType.MIDDLEWARE, ExpressLayerType.ROUTER] }),
      // Queries outside a request or job (pool keep-alive, startup) are not worth a trace of their own.
      new PgInstrumentation({ requireParentSpan: true }),
      new IORedisInstrumentation(),
      new KafkaJsInstrumentation(),
    ],
  });
  sdk.start();
  logger.info("Tracing enabled", { service: process.env.OTEL_SERVICE_NAME, sampler: process.env.OTEL_TRACES_SAMPLER_ARG });
}

/** Flush buffered spans. Call before exiting so the last requests are not lost. */
export async function shutdownTelemetry() {
  await sdk?.shutdown().catch((error) => logger.warn("Tracing shutdown failed", { error }));
}
