import logger from "../utils/logger.js";
import { allConsumers } from "./consumers.js";
import { ensureTopics, KafkaTransport, kafkaConfigured } from "./kafka.js";
import { backboneEnabled } from "./outbox.js";
import { pruneOutbox, sampleOutbox, startRelay } from "./relay.js";
import { InlineTransport, type EventTransport } from "./transport.js";
import "./registry.js";

/**
 * Start the outbox relay in the worker. With Kafka configured the relay only publishes and
 * the consumers run in their own process (dist/consumer.js). Without it the relay delivers
 * to the same consumers in process.
 */
export async function startEventBackbone() {
  if (!backboneEnabled()) return async () => undefined;
  const kafka = kafkaConfigured();
  if (kafka) await ensureTopics();
  const transport: EventTransport = kafka ? new KafkaTransport() : new InlineTransport(allConsumers);
  logger.info("Event backbone started", { transport: kafka ? "kafka" : "inline" });
  const stopRelay = startRelay(transport);
  const sample = setInterval(() => { void sampleOutbox().catch((error) => logger.warn("Outbox sampling failed", { error })); }, 10_000);
  const prune = setInterval(() => { void pruneOutbox().catch((error) => logger.warn("Outbox prune failed", { error })); }, 6 * 3_600_000);
  return async () => { clearInterval(sample); clearInterval(prune); await stopRelay(); await transport.close?.(); };
}
