import { shutdownTelemetry } from "./telemetry/register.js";
import http from "node:http";
import express from "express";
import { closeDb } from "./config/db.js";
import { closeRedis } from "./config/redis.js";
import { allConsumers } from "./events/consumers.js";
import { ensureTopics, kafkaConfigured, runKafkaConsumer, sampleConsumerLag } from "./events/kafka.js";
import "./events/registry.js";
import { requireMetricsToken } from "./middleware/metrics.middleware.js";
import logger from "./utils/logger.js";
import { registry } from "./utils/metrics.js";

/** Runs the Kafka consumer groups. CONSUMERS=name,name limits which ones this process runs. */
if (!kafkaConfigured()) {
  logger.error("KAFKA_BROKERS is required for the consumer process");
  process.exit(1);
}
const wanted = (process.env.CONSUMERS ?? "").split(",").map((name) => name.trim()).filter(Boolean);
const consumers = allConsumers().filter((consumer) => !wanted.length || wanted.includes(consumer.name));
if (!consumers.length) { logger.error("No consumers selected", { wanted }); process.exit(1); }

await ensureTopics();
const stops = await Promise.all(consumers.map(runKafkaConsumer));
logger.info("Event consumers started", { consumers: consumers.map((consumer) => consumer.name) });

const lag = setInterval(() => { void sampleConsumerLag(consumers).catch((error) => logger.warn("Lag sampling failed", { error })); }, 10_000);
const endpoints = express();
endpoints.get("/healthz", (_req, res) => res.json({ status: "ok" }));
endpoints.get("/metrics", requireMetricsToken, async (_req, res) => {
  res.setHeader("Content-Type", registry.contentType);
  res.send(await registry.metrics());
});
const server = http.createServer(endpoints).listen(Number(process.env.CONSUMER_HEALTH_PORT) || 4002);

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`${signal} received, stopping consumers`);
  const force = setTimeout(() => process.exit(1), 30_000);
  force.unref();
  clearInterval(lag);
  server.close();
  await Promise.allSettled(stops.map((stop) => stop()));
  await Promise.all([closeDb(), closeRedis()]);
  await shutdownTelemetry();
  process.exit(0);
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
