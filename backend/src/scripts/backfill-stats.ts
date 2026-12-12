import "dotenv/config";
import { closeDb } from "../config/db.js";
import { backfillStats } from "../jobs/backfillStats.js";
import logger from "../utils/logger.js";

const value = (key: string, fallback: number) => {
  const raw = process.argv.find((arg) => arg.startsWith(`--${key}=`))?.split("=")[1];
  if (raw === undefined) return fallback;
  const number = Number(raw);
  if (!Number.isSafeInteger(number) || number < (key === "after-id" ? 0 : 1)) {
    throw new Error(`Invalid --${key}: ${raw}`);
  }
  return number;
};

try {
  await backfillStats({
    afterId: value("after-id", 0), batchSize: value("batch-size", 250),
    limit: value("batches", Infinity),
    onBatch: (afterId) => logger.info("Read-model backfill checkpoint", { afterId }),
  });
} finally {
  await closeDb();
}
