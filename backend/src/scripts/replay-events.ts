import "dotenv/config";
import logger from "../utils/logger.js";
import { closeDb } from "../config/db.js";
import { closeRedis } from "../config/redis.js";
import { allConsumers } from "../events/consumers.js";
import { kafkaConfigured } from "../events/kafka.js";
import { clearProcessed, replayFromOutbox, resetKafkaOffsets } from "../events/replay.js";
import "../events/registry.js";

/**
 * npm run events:replay -- --consumer leaderboard-updater [--source outbox|kafka]
 * kafka (the default when KAFKA_BROKERS is set): stop the consumer group first. This resets
 *   its offsets, and the running consumers then replay the log.
 * outbox: re-deliver retained outbox rows from this process and print the elapsed time.
 */
const args = process.argv.slice(2);
const option = (name: string) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const consumer = allConsumers().find((candidate) => candidate.name === option("consumer"));
if (!consumer) {
  logger.error(`Unknown consumer. Choose one of: ${allConsumers().map((c) => c.name).join(", ")}`);
  process.exit(1);
}
const source = option("source") ?? (kafkaConfigured() ? "kafka" : "outbox");

const cleared = await clearProcessed(consumer);
logger.info(`Cleared ${cleared.count} processed-event markers for ${consumer.name}`);
if (source === "kafka") {
  await resetKafkaOffsets(consumer);
  logger.info("Offsets reset to the earliest. Start the consumer group to replay.");
} else {
  const result = await replayFromOutbox(consumer, { onProgress: (done) => { if (done % 5000 === 0) logger.info(`${done} events`); } });
  logger.info(`Replayed ${result.events} events in ${result.seconds.toFixed(1)} s`);
}
await Promise.all([closeDb(), closeRedis()]);
